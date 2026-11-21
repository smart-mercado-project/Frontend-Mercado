import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import {
  classifyOutboxFailure,
  createOutbox,
  outboxBackoffDelay,
} from '@/services/offline/outbox';
import { createMemoryOutboxStore } from '@/services/offline/outboxStore';
import type {
  OutboxOperation,
  OutboxStatus,
} from '@/services/offline/outboxTypes';

const START = 1_000_000;

const config = { headers: new AxiosHeaders() };

function httpError(status: number, data: unknown = {}): AxiosError {
  const error = new AxiosError('failed', 'ERR_BAD_RESPONSE', config);

  error.response = {
    status,
    statusText: '',
    data,
    headers: {},
    config,
  } as AxiosError['response'];

  return error;
}

function networkError(): AxiosError {
  return new AxiosError('offline', 'ERR_NETWORK', config);
}

function operation(
  opId: string,
  overrides: Partial<OutboxOperation> = {},
): OutboxOperation {
  return {
    opId,
    type: 'ADD_ITEM',
    payload: { id: `line-${opId}`, name: 'Arroz' },
    state: 'PENDING',
    attempts: 0,
    createdAt: Number(opId.replace(/\D/g, '')) || 0,
    ...overrides,
  };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

function setup(initial: OutboxOperation[] = []) {
  const store = createMemoryOutboxStore(initial);
  const clock = { time: START };
  const send = jest.fn<Promise<unknown>, [OutboxOperation]>();
  const onDelivered = jest.fn();
  let counter = 0;

  send.mockImplementation(async (op) => `result-${op.opId}`);

  const outbox = createOutbox({
    store,
    send,
    onDelivered,
    generateId: () => `new-${++counter}`,
    now: () => clock.time,
  });

  const sentIds = () => send.mock.calls.map(([op]) => op.opId);

  return { store, clock, send, onDelivered, outbox, sentIds };
}

describe('outboxBackoffDelay', () => {
  it.each([
    [1, 2000],
    [2, 4000],
    [3, 8000],
    [4, 16000],
    [5, 32000],
    [6, 60000],
    [7, 60000],
    [20, 60000],
  ])('waits %p attempts for %p ms', (attempts, delay) => {
    expect(outboxBackoffDelay(attempts)).toBe(delay);
  });
});

describe('classifyOutboxFailure', () => {
  it.each([
    ['a network failure', networkError()],
    ['a timeout', new AxiosError('timeout', 'ECONNABORTED', config)],
    ['a cancellation', new CanceledError('aborted')],
    [
      'HTTP 401, from a token refresh that failed on the network',
      httpError(401),
    ],
    ['HTTP 408', httpError(408)],
    ['HTTP 429', httpError(429)],
    ['HTTP 500', httpError(500)],
    ['HTTP 503', httpError(503)],
  ])('treats %s as temporary', (_label, error) => {
    expect(classifyOutboxFailure(error)).toBe('temporary');
  });

  it.each([
    ['HTTP 400', httpError(400)],
    ['HTTP 404', httpError(404)],
    ['HTTP 409', httpError(409)],
    ['an error that is not from a request', new Error('bug in the sender')],
  ])('treats %s as definitive', (_label, error) => {
    expect(classifyOutboxFailure(error)).toBe('definitive');
  });
});

describe('flush', () => {
  it('delivers in creation order and removes each operation after it is sent', async () => {
    const { store, send, onDelivered, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
      operation('op-3'),
    ]);

    const result = await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2', 'op-3']);
    expect(result).toEqual({
      delivered: ['op-1', 'op-2', 'op-3'],
      notSynced: [],
      stoppedAt: undefined,
    });
    expect(await store.list()).toEqual([]);
    expect(onDelivered).toHaveBeenCalledTimes(3);
    expect(onDelivered).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ opId: 'op-1' }),
      'result-op-1',
    );
    expect(send).toHaveBeenCalledTimes(3);
  });

  // A reader must find a delivered change in the queue or in the answer the
  // caller records, never in neither.
  it('keeps an operation queued until the caller has recorded its answer', async () => {
    const { store, onDelivered, outbox } = setup([operation('op-1')]);
    let leftInStore: OutboxOperation[] | undefined;

    onDelivered.mockImplementation(async () => {
      leftInStore = await store.list();
    });

    await outbox.flush();

    expect(leftInStore?.map(({ opId }) => opId)).toEqual(['op-1']);
    expect(await store.list()).toEqual([]);
  });

  it('keeps flushing when onDelivered throws', async () => {
    const { store, onDelivered, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);

    onDelivered.mockRejectedValue(new Error('cache write failed'));

    await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(await store.list()).toEqual([]);
  });

  it('stops at the first temporary failure and leaves later operations unsent', async () => {
    const { store, send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
      operation('op-3'),
    ]);

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-2') throw networkError();
      return 'ok';
    });

    const result = await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(result.delivered).toEqual(['op-1']);
    expect(result.stoppedAt).toBe('op-2');
    expect((await store.list()).map(({ opId }) => opId)).toEqual([
      'op-2',
      'op-3',
    ]);
  });

  it('writes the backoff for each failed attempt in a row', async () => {
    const { store, clock, send, outbox } = setup([operation('op-1')]);

    send.mockRejectedValue(networkError());

    const expected = [2000, 4000, 8000, 16000, 32000, 60000, 60000];

    for (const [index, delay] of expected.entries()) {
      const before = clock.time;

      await outbox.flush();

      const [stored] = await store.list();

      expect(stored.attempts).toBe(index + 1);
      expect(stored.state).toBe('PENDING');
      expect(stored.nextAttemptAt).toBe(before + delay);
      expect(outboxBackoffDelay(index + 1)).toBe(delay);

      clock.time = stored.nextAttemptAt ?? clock.time;
    }
  });

  it('sends nothing inside the backoff window unless told to ignore it', async () => {
    const { store, outbox, send, sentIds } = setup([
      operation('op-1', { attempts: 1, nextAttemptAt: START + 2000 }),
      operation('op-2'),
    ]);

    const blocked = await outbox.flush();

    expect(send).not.toHaveBeenCalled();
    expect(blocked).toEqual({
      delivered: [],
      notSynced: [],
      stoppedAt: 'op-1',
    });

    const forced = await outbox.flush({ ignoreBackoff: true });

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(forced.delivered).toEqual(['op-1', 'op-2']);
    expect(await store.list()).toEqual([]);
  });

  it('sends again once the clock passes nextAttemptAt', async () => {
    const { clock, outbox, sentIds } = setup([
      operation('op-1', { attempts: 1, nextAttemptAt: START + 2000 }),
    ]);

    clock.time = START + 1999;
    await outbox.flush();
    expect(sentIds()).toEqual([]);

    clock.time = START + 2000;
    await outbox.flush();
    expect(sentIds()).toEqual(['op-1']);
  });

  it('marks a definitive refusal NOT_SYNCED, keeps why, and delivers the next one', async () => {
    const { store, send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1') {
        throw httpError(400, { code: 'INVALID_QUANTITY' });
      }
      return 'ok';
    });

    const result = await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(result.notSynced).toEqual(['op-1']);
    expect(result.delivered).toEqual(['op-2']);
    expect(result.stoppedAt).toBeUndefined();

    const [refused] = await store.list();

    expect(refused).toMatchObject({
      opId: 'op-1',
      state: 'NOT_SYNCED',
      attempts: 1,
      lastError: 'INVALID_QUANTITY',
    });
    expect(refused.nextAttemptAt).toBeUndefined();
  });

  it('falls back to the error message, then to the stringified value', async () => {
    const { store, send, outbox } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1') throw httpError(404);
      throw 'plain string';
    });

    await outbox.flush();

    const [first, second] = await store.list();

    expect(first.lastError).toBe('failed');
    expect(second.lastError).toBe('plain string');
  });

  it('skips a NOT_SYNCED operation without letting it block the rest', async () => {
    const { outbox, sentIds } = setup([
      operation('op-1', { state: 'NOT_SYNCED', attempts: 1 }),
      operation('op-2'),
    ]);

    const result = await outbox.flush();

    expect(sentIds()).toEqual(['op-2']);
    expect(result.delivered).toEqual(['op-2']);
  });

  it('keeps a bug in the sender as NOT_SYNCED instead of blocking the queue', async () => {
    const { store, send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1')
        throw new TypeError('undefined is not a function');
      return 'ok';
    });

    await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(await store.list()).toEqual([
      expect.objectContaining({
        opId: 'op-1',
        state: 'NOT_SYNCED',
        lastError: 'undefined is not a function',
      }),
    ]);
  });

  it('replays a lost response with the same id and payload, and ends with one delivery', async () => {
    const { store, send, outbox, onDelivered } = setup([
      operation('op-1', {
        type: 'START_SESSION',
        payload: { id: 'session-1' },
      }),
    ]);
    const serverReceived: unknown[] = [];

    // The server stores the first request, but the answer never arrives.
    send.mockImplementationOnce(async (op) => {
      serverReceived.push(op);
      throw networkError();
    });

    await outbox.flush();

    expect(await store.list()).toHaveLength(1);

    await outbox.flush({ ignoreBackoff: true });

    expect(send).toHaveBeenCalledTimes(2);

    const [first, second] = send.mock.calls.map(([op]) => op);

    expect(second.opId).toBe(first.opId);
    expect(second.payload).toEqual(first.payload);
    expect(await store.list()).toEqual([]);
    expect(onDelivered).toHaveBeenCalledTimes(1);
  });
});

describe('concurrent flush', () => {
  it('never sends an operation twice when flush is called while a pass runs', async () => {
    const { send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);
    const started = deferred();
    const release = deferred();

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1') {
        started.resolve();
        await release.promise;
      }
      return 'ok';
    });

    const first = outbox.flush();

    await started.promise;

    const second = outbox.flush();
    const third = outbox.flush();

    release.resolve();

    const results = await Promise.all([first, second, third]);

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(results[1].delivered).toEqual(['op-1', 'op-2']);
  });

  it('delivers an operation enqueued mid-pass in the follow-up pass', async () => {
    const { store, send, outbox, sentIds } = setup([operation('op-1')]);
    const started = deferred();
    const release = deferred();

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1') {
        started.resolve();
        await release.promise;
      }
      return 'ok';
    });

    const running = outbox.flush();

    await started.promise;

    const added = await outbox.enqueue('ADD_ITEM', { id: 'line-new' });

    release.resolve();

    const result = await running;

    expect(sentIds()).toEqual(['op-1', added.opId]);
    expect(result.delivered).toEqual(['op-1', added.opId]);
    expect(await store.list()).toEqual([]);
  });

  it('does not send what was cleared or discarded while a pass ran', async () => {
    const { store, send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
      operation('op-3'),
    ]);
    const started = deferred();
    const release = deferred();

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1') {
        started.resolve();
        await release.promise;
      }
      return 'ok';
    });

    const running = outbox.flush();

    await started.promise;
    await outbox.discard('op-2');
    await outbox.clear();
    release.resolve();

    const result = await running;

    expect(sentIds()).toEqual(['op-1']);
    expect(result.delivered).toEqual(['op-1']);
    expect(await store.list()).toEqual([]);
  });

  it('sends a retried operation before the ones made after it, even mid-pass', async () => {
    const { outbox, send, sentIds } = setup([
      operation('op-1', { state: 'NOT_SYNCED', attempts: 1 }),
      operation('op-2'),
      operation('op-3'),
    ]);
    const started = deferred();
    const release = deferred();

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-2') {
        started.resolve();
        await release.promise;
      }
      return 'ok';
    });

    const running = outbox.flush();

    await started.promise;

    const retried = outbox.retry('op-1');

    release.resolve();
    await Promise.all([running, retried]);

    expect(sentIds()).toEqual(['op-2', 'op-1', 'op-3']);
  });

  it('forgets a joined ignoreBackoff request when the cycle fails', async () => {
    const { store, clock, send, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2', { attempts: 5, nextAttemptAt: START + 60000 }),
    ]);
    const started = deferred();
    const release = deferred();

    send.mockImplementation(async (op) => {
      if (op.opId === 'op-1' && send.mock.calls.length === 1) {
        started.resolve();
        await release.promise;
      }
      return 'ok';
    });
    jest.spyOn(store, 'remove').mockRejectedValueOnce(new Error('disk'));

    const failing = outbox.flush();

    await started.promise;

    const joined = outbox.flush({ ignoreBackoff: true });

    release.resolve();
    await expect(failing).rejects.toThrow('disk');
    await expect(joined).rejects.toThrow('disk');

    clock.time = START + 15000;
    await outbox.flush();

    // op-1 goes again, which the server dedupes; op-2 is still in its window.
    expect(sentIds()).toEqual(['op-1', 'op-1']);
  });

  it('lets a flush after the cycle ends start a fresh one', async () => {
    const { outbox, sentIds } = setup([operation('op-1')]);

    await outbox.flush();
    await outbox.enqueue('ADD_ITEM', { id: 'line-2' });
    await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'new-1']);
  });
});

describe('enqueue', () => {
  it('persists a pending operation and starts a flush without waiting for it', async () => {
    const { store, send, outbox } = setup();
    const gate = deferred();

    send.mockImplementation(async () => {
      await gate.promise;
      return 'ok';
    });

    const added = await outbox.enqueue('ADD_ITEM', { id: 'line-1' });

    expect(added).toEqual({
      opId: 'new-1',
      type: 'ADD_ITEM',
      payload: { id: 'line-1' },
      state: 'PENDING',
      attempts: 0,
      createdAt: START,
    });
    expect(await store.list()).toEqual([added]);

    gate.resolve();
    await outbox.flush();

    expect(send).toHaveBeenCalledTimes(1);
    expect(await store.list()).toEqual([]);
  });

  // Jest fails a test on an unhandled rejection by itself, which is what
  // guards the fire-and-forget flush here.
  it('does not reject when the flush it starts fails', async () => {
    const { store, outbox } = setup();

    jest.spyOn(store, 'list').mockRejectedValue(new Error('disk gone'));

    await expect(outbox.enqueue('BUDGET', { amount: '10' })).resolves.toEqual(
      expect.objectContaining({ type: 'BUDGET' }),
    );
    await new Promise((resolve) => setImmediate(resolve));
  });
});

describe('retry, discard and clear', () => {
  it('puts a refused operation back as pending and delivers it', async () => {
    const { store, send, outbox } = setup([
      operation('op-1', {
        state: 'NOT_SYNCED',
        attempts: 3,
        lastError: 'INVALID_QUANTITY',
      }),
      operation('op-2'),
    ]);

    await outbox.retry('op-1');

    const sentOrder = send.mock.calls.map(([op]) => op.opId);

    expect(sentOrder).toEqual(['op-1', 'op-2']);
    expect(await store.list()).toEqual([]);
  });

  it('resets attempts and the error and keeps the original position', async () => {
    const { store, send, outbox } = setup([
      operation('op-1', {
        state: 'NOT_SYNCED',
        attempts: 3,
        lastError: 'INVALID_QUANTITY',
        nextAttemptAt: 5,
      }),
      operation('op-2'),
    ]);

    send.mockRejectedValue(networkError());

    await outbox.retry('op-1');

    const [first, second] = await store.list();

    expect(first).toMatchObject({
      opId: 'op-1',
      state: 'PENDING',
      attempts: 1,
    });
    expect(first.lastError).toBe('offline');
    expect(second.opId).toBe('op-2');
  });

  it('ignores an operation that is not NOT_SYNCED', async () => {
    const { send, outbox } = setup([
      operation('op-1', { attempts: 1, nextAttemptAt: START + 5000 }),
    ]);

    await outbox.retry('op-1');
    await outbox.retry('missing');

    expect(send).not.toHaveBeenCalled();
  });

  it('removes a discarded operation', async () => {
    const { store, outbox } = setup([
      operation('op-1', { state: 'NOT_SYNCED' }),
      operation('op-2', { state: 'NOT_SYNCED' }),
    ]);

    await outbox.discard('op-1');

    expect((await store.list()).map(({ opId }) => opId)).toEqual(['op-2']);
  });

  it('empties the queue on clear', async () => {
    const { store, outbox } = setup([operation('op-1'), operation('op-2')]);

    await outbox.clear();

    expect(await store.list()).toEqual([]);
  });
});

describe('status and subscribe', () => {
  it('counts pending and refused operations', async () => {
    const { outbox } = setup([
      operation('op-1'),
      operation('op-2', { state: 'NOT_SYNCED' }),
      operation('op-3', { state: 'NOT_SYNCED' }),
    ]);

    expect(await outbox.getStatus()).toEqual({
      pending: 1,
      notSynced: 2,
      syncing: false,
    });
  });

  it('reports every change, including the run starting and ending', async () => {
    const { outbox } = setup([operation('op-1')]);
    const statuses: OutboxStatus[] = [];

    outbox.subscribe((status) => statuses.push(status));

    await outbox.flush();

    expect(statuses[0]).toEqual({ pending: 1, notSynced: 0, syncing: true });
    expect(statuses.some(({ pending }) => pending === 0)).toBe(true);
    expect(statuses[statuses.length - 1]).toEqual({
      pending: 0,
      notSynced: 0,
      syncing: false,
    });
  });

  it('reports enqueue, discard and clear', async () => {
    const { send, outbox } = setup();
    const statuses: OutboxStatus[] = [];

    send.mockRejectedValue(httpError(400));
    outbox.subscribe((status) => statuses.push(status));

    const added = await outbox.enqueue('CHECKLIST', { itemId: 'a' });

    await outbox.flush();
    statuses.length = 0;

    await outbox.discard(added.opId);
    expect(statuses[statuses.length - 1]).toEqual({
      pending: 0,
      notSynced: 0,
      syncing: false,
    });
  });

  it('stops calling a listener once it unsubscribes', async () => {
    const { outbox } = setup([operation('op-1')]);
    const listener = jest.fn();

    const unsubscribe = outbox.subscribe(listener);

    unsubscribe();
    await outbox.flush();

    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps delivering when a listener throws', async () => {
    const { store, outbox, sentIds } = setup([
      operation('op-1'),
      operation('op-2'),
    ]);
    const healthy = jest.fn();

    outbox.subscribe(() => {
      throw new Error('listener bug');
    });
    outbox.subscribe(healthy);

    await outbox.flush();

    expect(sentIds()).toEqual(['op-1', 'op-2']);
    expect(await store.list()).toEqual([]);
    expect(healthy).toHaveBeenCalled();
  });
});

describe('memory store', () => {
  it('hands back copies, so callers cannot change what it holds', async () => {
    const store = createMemoryOutboxStore([operation('op-1')]);

    const [copy] = await store.list();

    copy.state = 'NOT_SYNCED';
    (copy.payload as { name: string }).name = 'changed';

    const [again] = await store.list();

    expect(again.state).toBe('PENDING');
    expect(again.payload).toEqual({ id: 'line-op-1', name: 'Arroz' });
  });

  it('keeps creation order and clears a field set to undefined', async () => {
    const store = createMemoryOutboxStore();

    await store.add(operation('op-1', { lastError: 'x', nextAttemptAt: 9 }));
    await store.add(operation('op-2'));
    await store.update('op-1', {
      lastError: undefined,
      nextAttemptAt: undefined,
    });

    const [first, second] = await store.list();

    expect(first.opId).toBe('op-1');
    expect(second.opId).toBe('op-2');
    expect('lastError' in first).toBe(false);
    expect('nextAttemptAt' in first).toBe(false);
  });
});
