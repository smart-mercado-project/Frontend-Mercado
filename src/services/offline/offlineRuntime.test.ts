import { AxiosError, AxiosHeaders } from 'axios';

import type { ShoppingSession } from '@/services/domains/shopping';
import { createConnectivityMonitor } from '@/services/offline/connectivity';
import {
  countPendingOperations,
  migrateLocalDatabase,
  openLocalDatabase,
} from '@/services/offline/localDatabase';
import {
  SYNC_INTERVAL_MS,
  createOfflineRuntime,
  getOfflineRuntime,
  type OfflineStatus,
} from '@/services/offline/offlineRuntime';
import type { OutboxOperation } from '@/services/offline/outboxTypes';
import { createNodeSqliteDatabase } from '@/services/offline/testing/nodeSqliteDatabase';

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('@/services/offline/localDatabase', () => ({
  ...jest.requireActual('@/services/offline/localDatabase'),
  openLocalDatabase: jest.fn(),
}));

const START = 1_000_000;

function session(id = 'session-1'): ShoppingSession {
  return {
    id,
    status: 'ACTIVE',
    currency: 'BRL',
    startedAt: '2026-11-15T10:00:00Z',
    items: [],
    summary: { itemCount: 0, totalAmount: '0.00', overBudget: false },
  };
}

function networkError(): AxiosError {
  return new AxiosError('offline', 'ERR_NETWORK', {
    headers: new AxiosHeaders(),
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

async function flushPromises(): Promise<void> {
  await new Promise<void>((done) => setImmediate(done));
}

async function waitFor(condition: () => boolean | Promise<boolean>) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await condition()) return;

    await flushPromises();
  }

  throw new Error('waitFor: the condition never held');
}

async function setup({ healthy = true } = {}) {
  const db = createNodeSqliteDatabase();

  await migrateLocalDatabase(db);

  const clock = { time: START };
  const send = jest.fn<Promise<ShoppingSession | null>, [OutboxOperation]>();
  let emitNetwork: (connected: boolean | null) => void = () => undefined;
  const network = { healthy };
  const probeHealth = jest.fn(async () => network.healthy);
  const stopNetwork = jest.fn();
  const connectivity = createConnectivityMonitor({
    subscribeToNetwork: (listener) => {
      emitNetwork = listener;

      return stopNetwork;
    },
    probeHealth,
  });
  let emitAppState: (active: boolean) => void = () => undefined;
  const stopAppState = jest.fn();
  const subscribeToAppState = jest.fn((listener: (active: boolean) => void) => {
    emitAppState = listener;

    return stopAppState;
  });
  let tick: () => void = () => undefined;
  const setIntervalFake = jest.fn((callback: () => void) => {
    tick = callback;

    return 7 as unknown as ReturnType<typeof setInterval>;
  });
  const clearIntervalFake = jest.fn();
  let counter = 0;

  send.mockResolvedValue(session());

  // What the server answers when the runtime reads the trip after a sync.
  const getServerSession = jest.fn<Promise<ShoppingSession | null>, []>(
    async () => session(),
  );
  const logTotalsCheck = jest.fn();

  const runtime = createOfflineRuntime({
    getServerSession,
    logTotalsCheck,
    db,
    now: () => clock.time,
    generateId: () => `op-${++counter}`,
    connectivity,
    subscribeToAppState,
    send,
    setInterval: setIntervalFake as unknown as typeof setInterval,
    clearInterval: clearIntervalFake as unknown as typeof clearInterval,
  });

  const enqueue = () =>
    runtime.outbox.enqueue('BUDGET', {
      sessionId: 'session-1',
      budgetAmount: '100.00',
    });

  return {
    db,
    clock,
    send,
    getServerSession,
    logTotalsCheck,
    runtime,
    connectivity,
    probeHealth,
    network,
    enqueue,
    emitNetwork: (connected: boolean | null) => emitNetwork(connected),
    emitAppState: (active: boolean) => emitAppState(active),
    subscribeToAppState,
    stopAppState,
    stopNetwork,
    tick: () => tick(),
    setIntervalFake,
    clearIntervalFake,
  };
}

describe('createOfflineRuntime triggers', () => {
  it('flushes through the backoff when connectivity comes back', async () => {
    const t = await setup();

    t.runtime.start();
    t.emitNetwork(false);
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(
      async () => (await t.runtime.pendingOperations())[0]?.attempts === 1,
    );
    expect(t.send).toHaveBeenCalledTimes(1);

    // The clock has not moved, so the backoff is still running.
    t.emitNetwork(true);
    await waitFor(() => t.send.mock.calls.length === 2);
    await waitFor(
      async () => (await t.runtime.pendingOperations()).length === 0,
    );

    expect(t.runtime.getStatus().connectivity).toBe('online');
  });

  it('checks the API and flushes when the app becomes active', async () => {
    const t = await setup();

    t.runtime.start();
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(
      async () => (await t.runtime.pendingOperations())[0]?.attempts === 1,
    );
    t.clock.time += 60_000;
    t.probeHealth.mockClear();

    t.emitAppState(false);
    await flushPromises();
    expect(t.probeHealth).not.toHaveBeenCalled();

    t.emitAppState(true);
    await waitFor(
      async () => (await t.runtime.pendingOperations()).length === 0,
    );

    expect(t.probeHealth).toHaveBeenCalledTimes(1);
    expect(t.send).toHaveBeenCalledTimes(2);
  });

  it('does not flush on app resume while the API is unreachable', async () => {
    const t = await setup({ healthy: false });

    t.runtime.start();
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(
      async () => (await t.runtime.pendingOperations())[0]?.attempts === 1,
    );
    t.clock.time += 60_000;

    t.emitAppState(true);
    await waitFor(() => t.runtime.getStatus().connectivity === 'offline');
    await flushPromises();

    expect(t.send).toHaveBeenCalledTimes(1);
  });

  it('retries every 15 s while something is pending and stops when drained', async () => {
    const t = await setup();

    t.runtime.start();
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(() => t.setIntervalFake.mock.calls.length === 1);

    expect(t.setIntervalFake).toHaveBeenCalledWith(
      expect.any(Function),
      SYNC_INTERVAL_MS,
    );
    expect(t.clearIntervalFake).not.toHaveBeenCalled();

    t.clock.time += 60_000;
    t.tick();
    await waitFor(() => t.clearIntervalFake.mock.calls.length === 1);

    expect(t.probeHealth).toHaveBeenCalled();
    expect(t.clearIntervalFake).toHaveBeenCalledWith(7);
    expect(t.send).toHaveBeenCalledTimes(2);
  });

  it('starts the interval again when something is enqueued later', async () => {
    const t = await setup();

    t.runtime.start();
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(() => t.setIntervalFake.mock.calls.length === 1);
    t.clock.time += 60_000;
    t.tick();
    await waitFor(() => t.clearIntervalFake.mock.calls.length === 1);

    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(() => t.setIntervalFake.mock.calls.length === 2);
  });

  it('syncNow checks the API and flushes when it is online', async () => {
    const t = await setup();

    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(
      async () => (await t.runtime.pendingOperations())[0]?.attempts === 1,
    );
    t.clock.time += 60_000;

    await t.runtime.syncNow();

    expect(t.probeHealth).toHaveBeenCalled();
    expect(t.send).toHaveBeenCalledTimes(2);
    expect(await t.runtime.pendingOperations()).toEqual([]);
  });

  it('syncNow does not send while the API is unreachable', async () => {
    const t = await setup({ healthy: false });

    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(
      async () => (await t.runtime.pendingOperations())[0]?.attempts === 1,
    );
    t.clock.time += 60_000;

    await t.runtime.syncNow();

    expect(t.send).toHaveBeenCalledTimes(1);
    expect(await t.runtime.pendingOperations()).toHaveLength(1);
  });

  it('subscribes once however often it is started, and stop releases everything', async () => {
    const t = await setup();

    t.runtime.start();
    t.runtime.start();
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(() => t.setIntervalFake.mock.calls.length === 1);

    expect(t.subscribeToAppState).toHaveBeenCalledTimes(1);

    t.runtime.stop();

    expect(t.stopAppState).toHaveBeenCalledTimes(1);
    expect(t.stopNetwork).toHaveBeenCalledTimes(1);
    expect(t.clearIntervalFake).toHaveBeenCalledWith(7);
  });

  it('never leaves a trigger rejection unhandled when the store fails', async () => {
    const t = await setup();
    const unhandled = jest.fn();

    process.on('unhandledRejection', unhandled);

    try {
      t.runtime.start();
      t.emitNetwork(false);
      await flushPromises();
      t.db.close();

      t.emitNetwork(true);
      t.emitAppState(true);
      t.tick();
      await t.runtime.syncNow();
      for (let i = 0; i < 20; i += 1) await flushPromises();

      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});

describe('createOfflineRuntime deliveries', () => {
  it('keeps the session the server answered as the active snapshot', async () => {
    const t = await setup();

    await t.enqueue();
    await waitFor(
      async () =>
        (await t.runtime.snapshots.read('activeSession')) !== undefined,
    );

    expect((await t.runtime.snapshots.read('activeSession'))?.value).toEqual(
      session(),
    );
    expect(t.runtime.getStatus().lastSyncedAt).toBe(START);
  });

  it('records that the server has no session when it answers null', async () => {
    const t = await setup();

    t.send.mockResolvedValue(null);
    await t.enqueue();
    await waitFor(
      async () =>
        (await t.runtime.snapshots.read('activeSession')) !== undefined,
    );

    expect((await t.runtime.snapshots.read('activeSession'))?.value).toBeNull();
  });

  it('tells subscribers the status as it changes', async () => {
    const t = await setup();
    const seen: OfflineStatus[] = [];

    t.runtime.subscribe((status) => seen.push(status));
    t.send.mockRejectedValueOnce(networkError());
    await t.enqueue();
    await waitFor(() => {
      const last = seen[seen.length - 1];

      return seen.some((status) => status.syncing) && last?.syncing === false;
    });

    expect(seen.some((status) => status.syncing)).toBe(true);
    expect(t.runtime.getStatus()).toMatchObject({ pending: 1, notSynced: 0 });
  });
});

function line(priceAmount: string, quantity: string, lineTotal: string) {
  return {
    id: `line-${priceAmount}-${quantity}`,
    name: 'Tomate',
    quantity,
    unit: 'KG',
    priceAmount,
    priceUnit: 'KG',
    lineTotal,
    addedAt: '2026-11-15T10:00:00Z',
    updatedAt: '2026-11-15T10:00:00Z',
  };
}

describe('createOfflineRuntime totals check', () => {
  it('compares the server total with the device total once the queue drains', async () => {
    const t = await setup();

    t.getServerSession.mockResolvedValue({
      ...session(),
      // 7.50 per kg x 1.2 kg, the backend's CartPricingTest case.
      items: [line('7.50', '1.2', '9.00')],
      summary: { itemCount: 1, totalAmount: '9.00', overBudget: false },
    });
    await t.enqueue();
    await waitFor(() => t.logTotalsCheck.mock.calls.length === 1);

    expect(t.logTotalsCheck).toHaveBeenCalledWith({
      result: 'match',
      serverTotal: '9.00',
      deviceTotal: '9.00',
      at: START,
    });
    expect(t.runtime.getStatus().totalsCheck?.result).toBe('match');
    expect(
      (await t.runtime.snapshots.read('activeSession'))?.value?.items,
    ).toHaveLength(1);
  });

  it('reports a server total the device does not reach', async () => {
    const t = await setup();

    t.getServerSession.mockResolvedValue({
      ...session(),
      items: [line('7.50', '1.2', '9.00')],
      summary: { itemCount: 1, totalAmount: '9.01', overBudget: false },
    });
    await t.enqueue();
    await waitFor(() => t.logTotalsCheck.mock.calls.length === 1);

    expect(t.logTotalsCheck.mock.calls[0][0]).toMatchObject({
      result: 'mismatch',
      serverTotal: '9.01',
      deviceTotal: '9.00',
    });
  });

  it('leaves unchecked a cart the device cannot price', async () => {
    const t = await setup();

    t.getServerSession.mockResolvedValue({
      ...session(),
      // 500 g at a price per kg needs a factor the units API does not send.
      items: [{ ...line('27.80', '500', '13.90'), unit: 'G' }],
      summary: { itemCount: 1, totalAmount: '13.90', overBudget: false },
    });
    await t.enqueue();
    await waitFor(() => t.logTotalsCheck.mock.calls.length === 1);

    expect(t.logTotalsCheck.mock.calls[0][0]).toMatchObject({
      result: 'unchecked',
      serverTotal: '13.90',
    });
  });

  it('checks only after something was delivered', async () => {
    const t = await setup();

    t.runtime.start();
    await t.runtime.syncNow();
    await flushPromises();

    expect(t.getServerSession).not.toHaveBeenCalled();
  });
});

describe('createOfflineRuntime signOut', () => {
  it('writes nothing after the clear when a delivery is in flight', async () => {
    const t = await setup();
    const inFlight = deferred<ShoppingSession | null>();

    t.runtime.start();
    t.send.mockReturnValueOnce(inFlight.promise);
    await t.enqueue();
    await waitFor(() => t.send.mock.calls.length === 1);
    // Queued behind the one in flight: it must never reach the server.
    await t.enqueue();

    const leaving = t.runtime.signOut();

    await flushPromises();
    inFlight.resolve(session('someone-elses'));
    await leaving;
    for (let i = 0; i < 10; i += 1) await flushPromises();

    expect(t.send).toHaveBeenCalledTimes(1);
    expect(await countPendingOperations(t.db)).toBe(0);
    expect(await t.runtime.snapshots.read('activeSession')).toBeUndefined();
    expect(t.runtime.getStatus()).toMatchObject({ pending: 0, notSynced: 0 });
    expect(t.runtime.getStatus().lastSyncedAt).toBeUndefined();
    expect(t.stopAppState).toHaveBeenCalled();
  });

  it('lets the next shopper use the runtime after start', async () => {
    const t = await setup();

    await t.enqueue();
    await t.runtime.signOut();
    t.send.mockClear();

    t.runtime.start();
    await t.enqueue();
    await waitFor(() => t.send.mock.calls.length === 1);
    await waitFor(
      async () =>
        (await t.runtime.snapshots.read('activeSession')) !== undefined,
    );

    expect(t.subscribeToAppState).toHaveBeenCalledTimes(1);
    expect(await t.runtime.pendingOperations()).toEqual([]);
  });

  it('brings the triggers back by itself for the next sign-in', async () => {
    const t = await setup();

    t.runtime.start();
    await t.runtime.signOut();

    expect(t.subscribeToAppState).toHaveBeenCalledTimes(2);
    expect(t.stopAppState).toHaveBeenCalledTimes(1);
  });

  it('shares one clear between sign-outs made together', async () => {
    const t = await setup();

    await Promise.all([t.runtime.signOut(), t.runtime.signOut()]);

    expect(await countPendingOperations(t.db)).toBe(0);
  });
});

describe('getOfflineRuntime', () => {
  const mockedOpen = openLocalDatabase as jest.Mock;

  it('opens the database once, and retries after a failed open', async () => {
    const db = createNodeSqliteDatabase();

    await migrateLocalDatabase(db);
    mockedOpen.mockRejectedValueOnce(new Error('disk full'));

    await expect(getOfflineRuntime()).rejects.toThrow('disk full');

    mockedOpen.mockResolvedValue(db);

    const first = await getOfflineRuntime();
    const second = await getOfflineRuntime();

    expect(second).toBe(first);
    expect(mockedOpen).toHaveBeenCalledTimes(2);

    first.stop();
  });
});
