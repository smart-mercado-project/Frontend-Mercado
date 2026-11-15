import type {
  OutboxOperation,
  OutboxOperationType,
  OutboxStatus,
  OutboxStore,
  SendFailureKind,
} from '@/services/offline/outboxTypes';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';

export const OUTBOX_BACKOFF_BASE_MS = 2000;
export const OUTBOX_BACKOFF_MAX_MS = 60000;

/** How long to wait after the `attempts`-th failed send in a row (1-based). */
export function outboxBackoffDelay(attempts: number): number {
  return Math.min(
    OUTBOX_BACKOFF_BASE_MS * 2 ** (attempts - 1),
    OUTBOX_BACKOFF_MAX_MS,
  );
}

/**
 * Network, timeout, cancellation, 408, 429 and 5xx say nothing about the operation
 * itself, so it waits and the queue stops. So does 401: the API client answers
 * with the original 401 when the token refresh itself fails on the network,
 * which is the weak-signal case this queue exists for, and a signed-out
 * shopper's changes must survive until they sign back in. Any other answer is
 * a refusal that a retry will not change. An error that is not from a request
 * is a bug in the sender: it is treated as definitive so it can never block
 * the queue forever, and the operation is kept as NOT_SYNCED, not lost.
 */
export function classifyOutboxFailure(error: unknown): SendFailureKind {
  const classification = classifyRequestError(error);

  switch (classification.kind) {
    case 'network':
    case 'timeout':
    case 'cancelled':
      return 'temporary';
    case 'http':
      return classification.status === 401 ||
        classification.status === 408 ||
        classification.status === 429 ||
        classification.status >= 500
        ? 'temporary'
        : 'definitive';
    case 'unknown':
      return 'definitive';
  }
}

export type OutboxOptions = {
  store: OutboxStore;
  send: (operation: OutboxOperation) => Promise<unknown>;
  generateId: () => string;
  now?: () => number;
  classifyFailure?: (error: unknown) => SendFailureKind;
  onDelivered?: (
    operation: OutboxOperation,
    result: unknown,
  ) => void | Promise<void>;
};

export type FlushResult = {
  delivered: string[];
  notSynced: string[];
  /** The operation that hit a temporary failure or is inside its backoff. */
  stoppedAt?: string;
};

function describeError(error: unknown): string {
  const code = requestErrorCode(error);

  if (code) return code;
  if (error instanceof Error && error.message) return error.message;

  return String(error);
}

export function createOutbox(options: OutboxOptions) {
  const { store, send, generateId, onDelivered } = options;
  const now = options.now ?? Date.now;
  const classifyFailure = options.classifyFailure ?? classifyOutboxFailure;

  const listeners = new Set<(status: OutboxStatus) => void>();
  let running = false;
  let cycle: Promise<FlushResult> | null = null;
  let again = false;
  let againIgnoresBackoff = false;

  async function getStatus(): Promise<OutboxStatus> {
    const operations = await store.list();

    return {
      pending: operations.filter(({ state }) => state === 'PENDING').length,
      notSynced: operations.filter(({ state }) => state === 'NOT_SYNCED')
        .length,
      syncing: running,
    };
  }

  async function notify(): Promise<void> {
    if (listeners.size === 0) return;

    let status: OutboxStatus;

    try {
      status = await getStatus();
    } catch {
      return;
    }

    for (const listener of [...listeners]) {
      try {
        listener(status);
      } catch {
        // A broken listener must not stop the queue.
      }
    }
  }

  async function pass(ignoreBackoff: boolean): Promise<FlushResult> {
    const result: FlushResult = { delivered: [], notSynced: [] };
    const handled = new Set<string>();

    for (;;) {
      // Each send picks the oldest pending operation from the store as it is
      // now, not from a list read when the pass began: the shopper may have
      // discarded one, retried an earlier one, or signed out and cleared the
      // queue meanwhile, and a retried operation must still go before the
      // ones made after it. A refused one waits for the shopper and does not
      // hold back the rest.
      const operation = (await store.list()).find(
        (item) => item.state === 'PENDING' && !handled.has(item.opId),
      );

      if (!operation) break;

      handled.add(operation.opId);

      if (
        !ignoreBackoff &&
        operation.nextAttemptAt !== undefined &&
        operation.nextAttemptAt > now()
      ) {
        // Later operations must not overtake this one.
        result.stoppedAt = operation.opId;
        break;
      }

      let sent: unknown;

      try {
        sent = await send(operation);
      } catch (error) {
        const attempts = operation.attempts + 1;
        const lastError = describeError(error);

        if (classifyFailure(error) === 'temporary') {
          await store.update(operation.opId, {
            attempts,
            lastError,
            nextAttemptAt: now() + outboxBackoffDelay(attempts),
          });
          await notify();
          result.stoppedAt = operation.opId;
          break;
        }

        await store.update(operation.opId, {
          state: 'NOT_SYNCED',
          attempts,
          lastError,
          nextAttemptAt: undefined,
        });
        result.notSynced.push(operation.opId);
        await notify();
        continue;
      }

      // The caller records the answer before the operation leaves the queue,
      // so a reader always finds the change in one of the two: in the queue,
      // or in the answer. Losing the app in between sends it once more, which
      // the API takes as a replay.
      try {
        await onDelivered?.(operation, sent);
      } catch {
        // The server already has it. Failing here would stall the queue, and
        // a second send is not what the caller wants either.
      }

      await store.remove(operation.opId);
      result.delivered.push(operation.opId);

      await notify();
    }

    return result;
  }

  async function runCycle(ignoreBackoff: boolean): Promise<FlushResult> {
    const total: FlushResult = { delivered: [], notSynced: [] };

    running = true;

    try {
      await notify();

      let ignore = ignoreBackoff;

      for (;;) {
        const result = await pass(ignore);

        total.delivered.push(...result.delivered);
        total.notSynced.push(...result.notSynced);
        total.stoppedAt = result.stoppedAt;

        // Checked with no await before the state is released, so a flush that
        // arrives mid-pass is never lost.
        if (!again) break;

        again = false;
        ignore = againIgnoresBackoff;
        againIgnoresBackoff = false;
      }
    } finally {
      running = false;
      cycle = null;
      // A pass that threw leaves no request behind for the next cycle, which
      // would otherwise skip a backoff nobody asked it to skip.
      again = false;
      againIgnoresBackoff = false;
    }

    await notify();

    return total;
  }

  function flush(
    flushOptions: { ignoreBackoff?: boolean } = {},
  ): Promise<FlushResult> {
    const ignoreBackoff = flushOptions.ignoreBackoff === true;

    // One run at a time: a second caller asks for another pass and waits for
    // the whole cycle, so no operation is sent twice in one pass.
    if (cycle) {
      again = true;
      againIgnoresBackoff = againIgnoresBackoff || ignoreBackoff;

      return cycle;
    }

    cycle = runCycle(ignoreBackoff);

    return cycle;
  }

  async function enqueue(
    type: OutboxOperationType,
    payload: Record<string, unknown>,
  ): Promise<OutboxOperation> {
    const operation: OutboxOperation = {
      opId: generateId(),
      type,
      payload,
      state: 'PENDING',
      attempts: 0,
      createdAt: now(),
    };

    await store.add(operation);
    await notify();

    // Enqueuing is a sync trigger, but the caller does not wait for the
    // network, and the flush's failure must not surface as unhandled.
    flush().catch(() => undefined);

    return operation;
  }

  async function retry(opId: string): Promise<void> {
    const operations = await store.list();
    const operation = operations.find((item) => item.opId === opId);

    if (!operation || operation.state !== 'NOT_SYNCED') return;

    // The update keeps its place in the queue, so it is delivered before
    // anything made after it.
    await store.update(opId, {
      state: 'PENDING',
      attempts: 0,
      lastError: undefined,
      nextAttemptAt: undefined,
    });
    await notify();
    await flush();
  }

  async function discard(opId: string): Promise<void> {
    await store.remove(opId);
    await notify();
  }

  async function clear(): Promise<void> {
    await store.clear();
    await notify();
  }

  function subscribe(listener: (status: OutboxStatus) => void): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  return { enqueue, flush, retry, discard, clear, getStatus, subscribe };
}
