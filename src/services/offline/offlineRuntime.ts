import { AxiosError } from 'axios';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import * as shopping from '@/services/domains/shopping';
import type { ShoppingSession } from '@/services/domains/shopping';
import { calculateCart } from '@/services/offline/cartMoney';
import {
  createConnectivityMonitor,
  type ConnectivityState,
} from '@/services/offline/connectivity';
import {
  clearLocalData,
  openLocalDatabase,
} from '@/services/offline/localDatabase';
import { createLocalSnapshots } from '@/services/offline/localSnapshots';
import type {
  LocalSnapshotKey,
  LocalSnapshots,
  SqlDatabase,
} from '@/services/offline/localStoreTypes';
import { createOutbox } from '@/services/offline/outbox';
import type {
  OutboxOperation,
  OutboxOperationType,
  OutboxStatus,
} from '@/services/offline/outboxTypes';
import { createShoppingSender } from '@/services/offline/shoppingSender';
import { createSqliteOutboxStore } from '@/services/offline/sqliteOutboxStore';

/** How often a queue that has not drained is tried again while it waits. */
export const SYNC_INTERVAL_MS = 15_000;

export type OfflineStatus = {
  connectivity: ConnectivityState;
  pending: number;
  notSynced: number;
  syncing: boolean;
  /** Epoch ms of the last operation the server accepted since sign-in. */
  lastSyncedAt?: number;
  /** The last comparison of the server's total with the device's, after a sync. */
  totalsCheck?: TotalsCheck;
};

/**
 * After the queue drains, the server's cart is read again and its total is
 * worked out on the device from the same lines. `unchecked` is a cart with a
 * line the device cannot price (a unit conversion only the server can make).
 */
export type TotalsCheck = {
  result: 'match' | 'mismatch' | 'unchecked';
  serverTotal: string;
  deviceTotal?: string;
  /** Epoch ms. */
  at: number;
};

export type OfflineRuntimeDeps = {
  db: SqlDatabase;
  now?: () => number;
  generateId?: () => string;
  connectivity?: ReturnType<typeof createConnectivityMonitor>;
  subscribeToAppState?: (listener: (active: boolean) => void) => () => void;
  send?: (operation: OutboxOperation) => Promise<ShoppingSession | null>;
  setInterval?: typeof setInterval;
  clearInterval?: typeof clearInterval;
  /** Reads the server's open trip after a sync; defaults to the API's. */
  getServerSession?: () => Promise<ShoppingSession | null>;
  /** Where the totals comparison is written; defaults to the device log. */
  logTotalsCheck?: (check: TotalsCheck) => void;
};

/**
 * One line, `[offline-totals] {...}`, read with `adb logcat -s ReactNativeJS`
 * during the airplane-mode check. Totals and the outcome only.
 */
function logTotalsCheckToDevice(check: TotalsCheck): void {
  if (process.env.NODE_ENV === 'test') return;

  const line = `[offline-totals] ${JSON.stringify(check)}`;

  if (check.result === 'mismatch') console.warn(line);
  else console.info(line);
}

function subscribeToAppStateChanges(
  listener: (active: boolean) => void,
): () => void {
  const subscription = AppState.addEventListener('change', (state) =>
    listener(state === 'active'),
  );

  return () => subscription.remove();
}

/** What a send answers with, tagged with the sign-in it was made under. */
type Delivery = { generation: number; session: ShoppingSession | null };

/** Which sign-in, and which version of the active session, a caller saw. */
export type WriteTicket = { generation: number; sessionWrites: number };

/** A change made for a shopper who has signed out in the meantime. */
export class SignedOutError extends Error {
  constructor() {
    super('The shopper signed out before the change was queued.');
    this.name = 'SignedOutError';
  }
}

/**
 * Owns the local database's outbox and snapshots, watches connectivity, and
 * decides when the queue is sent. Nothing else flushes it.
 */
export function createOfflineRuntime(deps: OfflineRuntimeDeps) {
  const { db } = deps;
  const now = deps.now ?? Date.now;
  const generateId = deps.generateId ?? randomUUID;
  const connectivity = deps.connectivity ?? createConnectivityMonitor();
  const subscribeToAppState =
    deps.subscribeToAppState ?? subscribeToAppStateChanges;
  const startTimer = deps.setInterval ?? setInterval;
  const stopTimer = deps.clearInterval ?? clearInterval;
  const getServerSession = deps.getServerSession ?? shopping.getActiveSession;
  const logTotalsCheck = deps.logTotalsCheck ?? logTotalsCheckToDevice;

  const store = createSqliteOutboxStore(db);
  const snapshots = createLocalSnapshots(db, now);
  const rawSend =
    deps.send ??
    createShoppingSender({
      latestServerSession: async () =>
        (await snapshots.read('activeSession'))?.value ?? null,
    });

  // Bumped by sign-out: a delivery that began under an earlier number belongs
  // to a shopper who is gone and must not write to the next one's snapshot.
  let generation = 0;
  // Bumped by every write of the active session, so an answer that left
  // before a newer one landed does not put the cart back in time.
  let sessionWrites = 0;
  let leavingNow = false;
  let blocked = false;
  let started = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastSyncedAt: number | undefined;
  let totalsCheck: TotalsCheck | undefined;
  // Set by a delivery, cleared by the check that follows the queue draining.
  let deliveredSinceCheck = false;
  let outboxStatus: OutboxStatus = {
    pending: 0,
    notSynced: 0,
    syncing: false,
  };
  let leaving: Promise<void> | null = null;
  let teardown: (() => void)[] = [];
  const listeners = new Set<(status: OfflineStatus) => void>();

  async function send(operation: OutboxOperation): Promise<Delivery> {
    if (blocked) {
      // A temporary failure for the outbox: the operation stays queued for
      // sign-out to clear instead of being sent as the shopper leaves.
      throw new AxiosError('Signed out', 'ERR_NETWORK');
    }

    const sentUnder = generation;
    const session = await rawSend(operation);

    return { generation: sentUnder, session };
  }

  async function onDelivered(
    _operation: OutboxOperation,
    result: unknown,
  ): Promise<void> {
    const delivery = result as Delivery;

    if (delivery.generation !== generation) return;

    sessionWrites += 1;
    await snapshots.save('activeSession', delivery.session);
    lastSyncedAt = now();
    deliveredSinceCheck = true;
  }

  /** Taken before the first await of a read or a change, see `saveSnapshot`. */
  function ticket(): WriteTicket {
    return { generation, sessionWrites };
  }

  function isCurrent(held: WriteTicket): boolean {
    return !leavingNow && held.generation === generation;
  }

  /**
   * Saves what the server answered, unless the shopper signed out since the
   * ticket was taken, or, for the active session, a newer answer has been
   * written since: a request that left before a delivery and lands after it
   * would otherwise drop that delivery from the cart. Returns whether it
   * wrote.
   */
  async function saveSnapshot<K extends LocalSnapshotKey>(
    held: WriteTicket,
    key: K,
    value: LocalSnapshots[K],
  ): Promise<boolean> {
    if (!isCurrent(held)) return false;

    if (key === 'activeSession') {
      if (held.sessionWrites !== sessionWrites) return false;

      sessionWrites += 1;
    }

    await snapshots.save(key, value);

    return true;
  }

  /** Queues a change, unless the shopper signed out since the ticket was taken. */
  async function enqueue(
    held: WriteTicket,
    type: OutboxOperationType,
    payload: Record<string, unknown>,
  ): Promise<OutboxOperation> {
    if (!isCurrent(held)) throw new SignedOutError();

    return outbox.enqueue(type, payload);
  }

  const outbox = createOutbox({
    store,
    send,
    onDelivered,
    generateId,
    now,
  });

  function getStatus(): OfflineStatus {
    const status: OfflineStatus = {
      connectivity: connectivity.getState(),
      pending: outboxStatus.pending,
      notSynced: outboxStatus.notSynced,
      syncing: outboxStatus.syncing,
    };

    if (lastSyncedAt !== undefined) status.lastSyncedAt = lastSyncedAt;
    if (totalsCheck !== undefined) status.totalsCheck = totalsCheck;

    return status;
  }

  function emit(): void {
    const status = getStatus();

    for (const listener of [...listeners]) {
      try {
        listener(status);
      } catch {
        // A broken listener must not stop the runtime.
      }
    }
  }

  function updateTimer(): void {
    if (started && outboxStatus.pending > 0) {
      timer ??= startTimer(() => {
        checkAndFlush().catch(() => undefined);
      }, SYNC_INTERVAL_MS);

      return;
    }

    if (timer !== null) {
      stopTimer(timer);
      timer = null;
    }
  }

  // Registered for the runtime's whole life: the outbox is its own, and the
  // cached status must stay current for `getStatus` even before `start`.
  /**
   * The server's cart after a sync, saved as the snapshot and priced again on
   * the device. The server's figure is the one shown either way; the check is
   * how a device total that drifted would be seen.
   */
  async function verifyTotals(): Promise<void> {
    const held = ticket();
    const session = await getServerSession();

    await saveSnapshot(held, 'activeSession', session);

    if (!session || !isCurrent(held)) return;

    const device = calculateCart(
      session.items,
      session.budgetAmount ?? null,
      // The units API does not send conversion factors yet.
      () => undefined,
    );
    const serverTotal = session.summary.totalAmount;
    const check: TotalsCheck = device
      ? {
          result: device.totalAmount === serverTotal ? 'match' : 'mismatch',
          serverTotal,
          deviceTotal: device.totalAmount,
          at: now(),
        }
      : { result: 'unchecked', serverTotal, at: now() };

    totalsCheck = check;
    logTotalsCheck(check);
    emit();
  }

  outbox.subscribe((status) => {
    outboxStatus = status;
    updateTimer();
    emit();

    if (deliveredSinceCheck && !status.syncing && status.pending === 0) {
      deliveredSinceCheck = false;
      verifyTotals().catch(() => {
        // Offline again, or the server failed: the next drain checks again.
      });
    }
  });

  async function refreshStatus(): Promise<void> {
    outboxStatus = await outbox.getStatus();
    updateTimer();
    emit();
  }

  async function checkAndFlush(): Promise<void> {
    if ((await connectivity.check()) === 'online') await outbox.flush();
  }

  function start(): void {
    if (started) return;

    started = true;
    connectivity.start();

    teardown = [
      () => connectivity.stop(),
      connectivity.subscribe((state, previous) => {
        emit();

        if (state === 'online' && previous !== 'online') {
          // Backoff was earned against a network that is gone.
          outbox.flush({ ignoreBackoff: true }).catch(() => undefined);
        }
      }),
      subscribeToAppState((active) => {
        if (active) checkAndFlush().catch(() => undefined);
      }),
    ];

    refreshStatus().catch(() => undefined);
  }

  function stop(): void {
    if (!started) return;

    started = false;

    for (const release of teardown) release();

    teardown = [];
    updateTimer();
  }

  async function syncNow(): Promise<void> {
    // A store failure is not something the screen opening the cart can act on.
    await checkAndFlush().catch(() => undefined);
  }

  function pendingOperations(): Promise<OutboxOperation[]> {
    return store.list();
  }

  function subscribe(listener: (status: OfflineStatus) => void): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  async function leave(): Promise<void> {
    const wasStarted = started;

    // From here no read saves and no change queues: anything still running
    // for this shopper finishes into nothing.
    leavingNow = true;
    stop();
    blocked = true;

    try {
      // Sends are blocked, so this ends as soon as the delivery already in
      // flight settles, and that one is written before the clear below.
      await outbox.flush().catch(() => undefined);
      await clearLocalData(db);
      generation += 1;
      lastSyncedAt = undefined;
      totalsCheck = undefined;
      deliveredSinceCheck = false;
    } finally {
      blocked = false;
      leavingNow = false;
    }

    await refreshStatus().catch(() => undefined);

    // The runtime is the app's for its whole life, not the shopper's: the
    // next sign-in needs the triggers back without restarting the app.
    if (wasStarted) start();
  }

  function signOut(): Promise<void> {
    // Two sign-outs at once share one clear.
    leaving ??= leave().finally(() => {
      leaving = null;
    });

    return leaving;
  }

  return {
    outbox,
    snapshots,
    connectivity,
    ticket,
    saveSnapshot,
    enqueue,
    start,
    stop,
    syncNow,
    pendingOperations,
    subscribe,
    getStatus,
    signOut,
  };
}

export type OfflineRuntime = ReturnType<typeof createOfflineRuntime>;

let runtime: Promise<OfflineRuntime> | undefined;

/** The app's one runtime. A failed open is retried by the next caller. */
export function getOfflineRuntime(): Promise<OfflineRuntime> {
  if (!runtime) {
    runtime = (async () => {
      const created = createOfflineRuntime({ db: await openLocalDatabase() });

      created.start();

      return created;
    })();
    runtime.catch(() => {
      runtime = undefined;
    });
  }

  return runtime;
}
