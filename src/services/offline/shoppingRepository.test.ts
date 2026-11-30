import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AxiosError, AxiosHeaders, isAxiosError } from 'axios';
import { randomUUID } from 'expo-crypto';

import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import * as itemHistory from '@/services/domains/itemHistory';
import * as referenceData from '@/services/domains/referenceData';
import * as shopping from '@/services/domains/shopping';
import type {
  AddCartItemInput,
  ShoppingSession,
} from '@/services/domains/shopping';
import * as shoppingLists from '@/services/domains/shoppingLists';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import { createConnectivityMonitor } from '@/services/offline/connectivity';
import {
  migrateLocalDatabase,
  openLocalDatabase,
} from '@/services/offline/localDatabase';
import {
  createOfflineRuntime,
  getOfflineRuntime,
  SignedOutError,
  type OfflineRuntime,
  type OfflineRuntimeDeps,
} from '@/services/offline/offlineRuntime';
import * as repository from '@/services/offline/shoppingRepository';
import { createNodeSqliteDatabase } from '@/services/offline/testing/nodeSqliteDatabase';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
}));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));
jest.mock('@/services/domains/shopping');
jest.mock('@/services/domains/shoppingLists');
jest.mock('@/services/domains/itemHistory');
jest.mock('@/services/domains/referenceData');
jest.mock('@/services/offline/localDatabase', () => ({
  ...jest.requireActual('@/services/offline/localDatabase'),
  openLocalDatabase: jest.fn(),
}));
jest.mock('@/services/offline/offlineRuntime', () => ({
  ...jest.requireActual('@/services/offline/offlineRuntime'),
  getOfflineRuntime: jest.fn(),
}));

const mockedShopping = jest.mocked(shopping);
const mockedLists = jest.mocked(shoppingLists);
const mockedHistory = jest.mocked(itemHistory);
const mockedUnits = jest.mocked(referenceData);
const mockedUuid = jest.mocked(randomUUID);
const mockedGetRuntime = jest.mocked(getOfflineRuntime);
const mockedOpenDatabase = jest.mocked(openLocalDatabase);

const config = { headers: new AxiosHeaders() };

function networkError(): AxiosError {
  return new AxiosError('offline', 'ERR_NETWORK', config);
}

function timeoutError(): AxiosError {
  return new AxiosError('slow', 'ECONNABORTED', config);
}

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

function session(overrides: Partial<ShoppingSession> = {}): ShoppingSession {
  return {
    id: 'session-1',
    status: 'ACTIVE',
    currency: 'BRL',
    startedAt: '2026-11-15T10:00:00Z',
    items: [],
    summary: { itemCount: 0, totalAmount: '0.00', overBudget: false },
    ...overrides,
  };
}

function list(): ShoppingList {
  return {
    id: 'list-1',
    name: 'Feira',
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
    lastUsedAt: null,
    items: [
      { id: 'li-1', name: 'Tomate', quantity: '2', unit: 'KG', position: 0 },
      { id: 'li-2', name: 'Leite', quantity: '3', unit: 'L', position: 1 },
    ],
  };
}

function historyEntry(name: string, times = 1): ItemHistoryEntry {
  return {
    skuId: null,
    name,
    lastPrice: { amount: '5.00', unit: 'UNIT', observedAt: '2026-11-01' },
    timesPurchased: times,
    lastPurchasedAt: '2026-11-01',
  };
}

const tomato: AddCartItemInput = {
  name: 'Tomate',
  quantity: '1.2',
  unit: 'KG',
  priceAmount: '7.50',
  priceUnit: 'KG',
  entryMethod: 'MANUAL',
  priceSource: 'MANUAL',
};

const originalFlag = process.env.EXPO_PUBLIC_OFFLINE_QUEUE;

function setFlag(value: 'on' | undefined) {
  if (value) process.env.EXPO_PUBLIC_OFFLINE_QUEUE = value;
  else delete process.env.EXPO_PUBLIC_OFFLINE_QUEUE;
}

async function setupRuntime(
  sendOperation?: OfflineRuntimeDeps['send'],
): Promise<OfflineRuntime> {
  const db = createNodeSqliteDatabase();

  await migrateLocalDatabase(db);

  let counter = 0;
  // The device is offline: every send fails, so the queue keeps what it gets.
  const send = sendOperation ?? jest.fn().mockRejectedValue(networkError());
  const runtime = createOfflineRuntime({
    db,
    generateId: () => `op-${++counter}`,
    connectivity: createConnectivityMonitor({
      subscribeToNetwork: () => () => undefined,
      probeHealth: async () => false,
    }),
    subscribeToAppState: () => () => undefined,
    send,
  });

  mockedGetRuntime.mockResolvedValue(runtime);

  return runtime;
}

beforeEach(() => {
  jest.clearAllMocks();
  let uuid = 0;

  mockedUuid.mockImplementation(() => `uuid-${++uuid}`);
});

afterEach(() => {
  if (originalFlag === undefined) setFlag(undefined);
  else process.env.EXPO_PUBLIC_OFFLINE_QUEUE = originalFlag;
});

describe('with the offline queue off', () => {
  beforeEach(() => setFlag(undefined));

  const result = { marker: 'from the API' };

  it.each([
    [
      'getActiveSession',
      repository.getActiveSession,
      [],
      mockedShopping.getActiveSession,
    ],
    [
      'startSession',
      repository.startSession,
      [{ budgetAmount: '50.00' }],
      mockedShopping.startSession,
    ],
    [
      'updateBudget',
      repository.updateBudget,
      ['s1', '80.00'],
      mockedShopping.updateBudget,
    ],
    [
      'addCartItem',
      repository.addCartItem,
      ['s1', tomato],
      mockedShopping.addCartItem,
    ],
    [
      'updateCartItem',
      repository.updateCartItem,
      ['s1', 'i1', { quantity: '2' }],
      mockedShopping.updateCartItem,
    ],
    [
      'removeCartItem',
      repository.removeCartItem,
      ['s1', 'i1'],
      mockedShopping.removeCartItem,
    ],
    [
      'updateChecklistStatus',
      repository.updateChecklistStatus,
      ['s1', 'c1', 'CHECKED'],
      mockedShopping.updateChecklistStatus,
    ],
    [
      'listShoppingLists',
      repository.listShoppingLists,
      [],
      mockedLists.listShoppingLists,
    ],
    [
      'listItemHistory',
      repository.listItemHistory,
      [{ q: 'ca' }],
      mockedHistory.listItemHistory,
    ],
    [
      'listMeasurementUnits',
      repository.listMeasurementUnits,
      [],
      mockedUnits.listMeasurementUnits,
    ],
  ] as const)(
    '%s calls the domain function and passes its answer through',
    async (_name, fn, args, domain) => {
      (domain as jest.Mock).mockResolvedValue(result);

      const call = fn as (...params: unknown[]) => Promise<unknown>;

      await expect(call(...args)).resolves.toBe(result);
      expect(domain).toHaveBeenCalledWith(...args);
    },
  );

  it('starts a session with an empty input like the domain does', async () => {
    mockedShopping.startSession.mockResolvedValue(session());

    await repository.startSession();

    expect(mockedShopping.startSession).toHaveBeenCalledWith({});
  });

  it('rethrows what the API throws', async () => {
    const failure = httpError(409, { code: 'ACTIVE_SHOPPING_SESSION_EXISTS' });

    mockedShopping.startSession.mockRejectedValue(failure);

    await expect(repository.startSession()).rejects.toBe(failure);
  });

  it('wraps the active session with an empty overlay', async () => {
    const active = session();

    mockedShopping.getActiveSession.mockResolvedValue(active);

    const view = await repository.getActiveSessionView();

    expect(view).toMatchObject({
      session: active,
      fromDevice: false,
      overlay: { changed: false, totalsExact: true, items: {}, checklist: {} },
    });
    expect(view.savedAt).toBeUndefined();
  });

  it('re-exports what is never offline unchanged', () => {
    expect(repository.listRecentPurchases).toBe(shopping.listRecentPurchases);
  });

  // A development build made before the offline modules lacks them natively,
  // and with the queue off the app must still start on it, so the repository
  // loads them on demand. Read from the source: Jest's module mocks cannot
  // tell an eager import from a lazy one here.
  it('keeps the native modules out of its imports', () => {
    const source = readFileSync(
      join(__dirname, 'shoppingRepository.ts'),
      'utf8',
    );
    const eager = (source.match(/^import(?! type)[^;]+;/gm) ?? []).filter(
      (statement) =>
        /expo-crypto|expo-sqlite|netinfo|offline\/(offlineRuntime|localDatabase|connectivity)'/.test(
          statement,
        ),
    );

    expect(eager).toEqual([]);
  });

  it('completes and cancels through the API without the device', async () => {
    mockedShopping.completeSession.mockResolvedValue({ id: 'p1' } as never);
    mockedShopping.cancelSession.mockResolvedValue(undefined);

    await expect(repository.completeSession('s1')).resolves.toEqual({
      id: 'p1',
    });
    await repository.cancelSession('s1');

    expect(mockedShopping.completeSession).toHaveBeenCalledWith('s1');
    expect(mockedShopping.cancelSession).toHaveBeenCalledWith('s1');
    expect(mockedGetRuntime).not.toHaveBeenCalled();
  });

  it('never opens the local database', async () => {
    mockedShopping.getActiveSession.mockResolvedValue(null);
    mockedShopping.addCartItem.mockResolvedValue(session());
    mockedLists.listShoppingLists.mockResolvedValue([]);
    mockedHistory.listItemHistory.mockResolvedValue([]);
    mockedUnits.listMeasurementUnits.mockResolvedValue([]);

    await repository.getActiveSession();
    await repository.getActiveSessionView();
    await repository.addCartItem('s1', tomato);
    await repository.listShoppingLists();
    await repository.listItemHistory();
    await repository.listMeasurementUnits();

    expect(mockedOpenDatabase).not.toHaveBeenCalled();
    expect(mockedGetRuntime).not.toHaveBeenCalled();
  });
});

describe('with the offline queue on: reads', () => {
  let runtime: OfflineRuntime;

  beforeEach(async () => {
    setFlag('on');
    runtime = await setupRuntime();
  });

  it('saves the answer and falls back to it when the network fails', async () => {
    const active = session({ budgetAmount: '100.00' });

    mockedShopping.getActiveSession.mockResolvedValueOnce(active);

    const online = await repository.getActiveSessionView();

    expect(online).toMatchObject({ session: active, fromDevice: false });
    expect((await runtime.snapshots.read('activeSession'))?.value).toEqual(
      active,
    );

    mockedShopping.getActiveSession.mockRejectedValueOnce(networkError());

    const offline = await repository.getActiveSessionView();

    expect(offline.session).toEqual(active);
    expect(offline.fromDevice).toBe(true);
    expect(offline.savedAt).toEqual(expect.any(Number));
  });

  it('falls back on a timeout too', async () => {
    mockedUnits.listMeasurementUnits.mockResolvedValueOnce([
      { code: 'KG', symbol: 'kg', dimension: 'MASS' },
    ]);
    await repository.listMeasurementUnits();
    mockedUnits.listMeasurementUnits.mockRejectedValueOnce(timeoutError());

    await expect(repository.listMeasurementUnits()).resolves.toEqual([
      { code: 'KG', symbol: 'kg', dimension: 'MASS' },
    ]);
  });

  // The same failures the queue waits out. The 401 is the one the API client
  // returns when the token refresh fails on the network.
  it.each([
    ['a server error', httpError(500)],
    ['a 401 from a refresh that failed on the network', httpError(401)],
    ['a rate limit', httpError(429)],
  ])('falls back to the snapshot on %s', async (_name, failure) => {
    const saved = session();

    await runtime.snapshots.save('activeSession', saved);
    await runtime.snapshots.save('shoppingLists', [list()]);
    mockedShopping.getActiveSession.mockRejectedValue(failure);
    mockedLists.listShoppingLists.mockRejectedValue(failure);

    await expect(repository.getActiveSession()).resolves.toEqual(saved);
    await expect(repository.listShoppingLists()).resolves.toEqual([list()]);
  });

  it.each([
    ['a refusal', httpError(403)],
    ['a missing resource', httpError(404)],
    ['a bug', new Error('boom')],
  ])('does not fall back to the snapshot on %s', async (_name, failure) => {
    await runtime.snapshots.save('activeSession', session());
    await runtime.snapshots.save('shoppingLists', [list()]);
    mockedShopping.getActiveSession.mockRejectedValue(failure);
    mockedLists.listShoppingLists.mockRejectedValue(failure);

    await expect(repository.getActiveSession()).rejects.toBe(failure);
    await expect(repository.listShoppingLists()).rejects.toBe(failure);
  });

  it('rethrows the original error when nothing was saved yet', async () => {
    const failure = networkError();

    mockedShopping.getActiveSession.mockRejectedValue(failure);
    mockedLists.listShoppingLists.mockRejectedValue(failure);
    mockedUnits.listMeasurementUnits.mockRejectedValue(failure);
    mockedHistory.listItemHistory.mockRejectedValue(failure);

    await expect(repository.getActiveSession()).rejects.toBe(failure);
    await expect(repository.listShoppingLists()).rejects.toBe(failure);
    await expect(repository.listMeasurementUnits()).rejects.toBe(failure);
    await expect(repository.listItemHistory()).rejects.toBe(failure);
  });

  it('remembers that the server had no trip in progress', async () => {
    mockedShopping.getActiveSession.mockResolvedValueOnce(null);
    await repository.getActiveSession();
    mockedShopping.getActiveSession.mockRejectedValueOnce(networkError());

    const view = await repository.getActiveSessionView();

    expect(view).toMatchObject({ session: null, fromDevice: true });
  });

  it('keeps the shopping lists to fall back on', async () => {
    mockedLists.listShoppingLists.mockResolvedValueOnce([list()]);
    await repository.listShoppingLists();
    mockedLists.listShoppingLists.mockRejectedValueOnce(networkError());

    await expect(repository.listShoppingLists()).resolves.toEqual([list()]);
  });

  it('asks for the 200 most recent items and caches them', async () => {
    const recent = [historyEntry('Cafe'), historyEntry('Arroz')];

    mockedHistory.listItemHistory.mockResolvedValueOnce(recent);

    await expect(repository.listItemHistory()).resolves.toEqual(recent);

    expect(mockedHistory.listItemHistory).toHaveBeenCalledWith({
      sort: 'recent',
      limit: 200,
    });
    expect((await runtime.snapshots.read('itemHistory'))?.value).toEqual(
      recent,
    );
  });

  it('searches the API with q, and the cache by name when it is unreachable', async () => {
    await runtime.snapshots.save('itemHistory', [
      historyEntry('Cafe Pilao'),
      historyEntry('Arroz'),
      historyEntry('CAFE solúvel'),
    ]);
    mockedHistory.listItemHistory.mockResolvedValueOnce([
      historyEntry('Cafe Pilao'),
    ]);

    await repository.listItemHistory({ q: 'cafe' });

    expect(mockedHistory.listItemHistory).toHaveBeenCalledWith({ q: 'cafe' });
    // A search is not the recent list, so it must not replace the snapshot.
    expect((await runtime.snapshots.read('itemHistory'))?.value).toHaveLength(
      3,
    );

    mockedHistory.listItemHistory.mockRejectedValueOnce(networkError());

    const offline = await repository.listItemHistory({ q: ' Cafe ' });

    expect(offline.map((entry) => entry.name)).toEqual([
      'Cafe Pilao',
      'CAFE solúvel',
    ]);
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

describe('with the offline queue on: races', () => {
  let runtime: OfflineRuntime;

  beforeEach(async () => {
    setFlag('on');
    runtime = await setupRuntime();
  });

  // Signing out while the cart, the lists and the history are loading must
  // not leave the previous shopper's answers on the device.
  it('saves nothing from reads that land after sign-out', async () => {
    const answer = deferred<ShoppingSession | null>();
    const lists = deferred<ShoppingList[]>();
    const history = deferred<ItemHistoryEntry[]>();

    mockedShopping.getActiveSession.mockReturnValue(answer.promise);
    mockedLists.listShoppingLists.mockReturnValue(lists.promise);
    mockedHistory.listItemHistory.mockReturnValue(history.promise);

    const reads = Promise.all([
      repository.getActiveSessionView(),
      repository.listShoppingLists(),
      repository.listItemHistory(),
    ]);

    await new Promise((done) => setImmediate(done));
    await runtime.signOut();
    answer.resolve(session());
    lists.resolve([list()]);
    history.resolve([historyEntry('Arroz')]);
    await reads;

    expect(await runtime.snapshots.read('activeSession')).toBeUndefined();
    expect(await runtime.snapshots.read('shoppingLists')).toBeUndefined();
    expect(await runtime.snapshots.read('itemHistory')).toBeUndefined();
  });

  it('refuses a change whose ticket predates sign-out', async () => {
    const held = runtime.ticket();

    await runtime.signOut();

    await expect(
      runtime.enqueue(held, 'BUDGET', { sessionId: 's1', budgetAmount: '9' }),
    ).rejects.toBeInstanceOf(SignedOutError);
    expect(await runtime.pendingOperations()).toEqual([]);
  });

  // An answer that left before a delivery and lands after it would put the
  // cart back in time and drop the delivered line.
  it('keeps a newer cart over an older answer that lands later', async () => {
    const older = deferred<ShoppingSession | null>();
    const delivered = session({ items: [] });

    delivered.items = [
      {
        id: 'line-x',
        name: 'Arroz',
        quantity: '1',
        unit: 'UNIT',
        priceAmount: '5.00',
        lineTotal: '5.00',
        addedAt: '2026-11-15T10:00:00Z',
        updatedAt: '2026-11-15T10:00:00Z',
      },
    ];
    mockedShopping.getActiveSession.mockReturnValueOnce(older.promise);

    const view = repository.getActiveSessionView();

    await new Promise((done) => setImmediate(done));
    // What the outbox does when the line is delivered.
    await runtime.saveSnapshot(runtime.ticket(), 'activeSession', delivered);
    older.resolve(session());
    await view;

    expect(
      (await runtime.snapshots.read('activeSession'))?.value?.items,
    ).toHaveLength(1);
  });

  // A trip started on the device whose start has been delivered: the screen
  // still holds the list entry id the device gave the checklist entry.
  it('names a delivered checklist entry by its list entry', async () => {
    await runtime.saveSnapshot(
      runtime.ticket(),
      'activeSession',
      session({
        checklist: [
          {
            id: 'srv-1',
            sourceListItemId: 'li-1',
            name: 'Tomate',
            plannedQuantity: '2',
            plannedUnit: 'KG',
            status: 'PENDING',
            activeCartItemIds: [],
          },
        ],
      }),
    );

    await repository.updateChecklistStatus('session-1', 'li-1', 'CHECKED');

    const [queued] = await runtime.pendingOperations();

    expect(queued.payload.checklist).toEqual({ sourceListItemId: 'li-1' });
  });
});

describe('with the offline queue on: completing and cancelling', () => {
  beforeEach(() => setFlag('on'));

  it('refuses to complete while the trip still has queued changes', async () => {
    const runtime = await setupRuntime();

    await runtime.outbox.enqueue('BUDGET', {
      sessionId: 's1',
      budgetAmount: '10.00',
    });

    await expect(repository.completeSession('s1')).rejects.toBeInstanceOf(
      repository.PendingChangesError,
    );
    expect(mockedShopping.completeSession).not.toHaveBeenCalled();
  });

  it.each([
    ['pending', networkError(), 'PENDING'],
    ['not synced', httpError(409), 'NOT_SYNCED'],
  ])(
    'refuses to complete with a %s change for that session',
    async (_, error, state) => {
      const runtime = await setupRuntime(async () => {
        throw error;
      });

      await runtime.outbox.enqueue('BUDGET', {
        sessionId: 's1',
        budgetAmount: '10.00',
      });
      await runtime.outbox.flush();

      await expect(repository.completeSession('s1')).rejects.toBeInstanceOf(
        repository.PendingChangesError,
      );
      expect(mockedShopping.completeSession).not.toHaveBeenCalled();
      expect(await repository.getSessionChangeCounts('s1')).toEqual({
        pending: state === 'PENDING' ? 1 : 0,
        notSynced: state === 'NOT_SYNCED' ? 1 : 0,
      });
    },
  );

  it('does not block a session for changes belonging to another session', async () => {
    const runtime = await setupRuntime();

    await runtime.outbox.enqueue('BUDGET', {
      sessionId: 'other-session',
      budgetAmount: '10.00',
    });
    mockedShopping.completeSession.mockResolvedValue({ id: 'p1' } as never);

    await expect(repository.completeSession('s1')).resolves.toEqual({
      id: 'p1',
    });
    expect(mockedShopping.completeSession).toHaveBeenCalledWith('s1');
  });

  it('stops showing the trip once the server completes or cancels it', async () => {
    const runtime = await setupRuntime();

    mockedShopping.completeSession.mockResolvedValue({ id: 'p1' } as never);
    mockedShopping.cancelSession.mockResolvedValue(undefined);

    for (const finish of [
      repository.completeSession,
      repository.cancelSession,
    ]) {
      await runtime.snapshots.save('activeSession', {
        id: 's1',
      } as ShoppingSession);
      await finish('s1');

      expect((await runtime.snapshots.read('activeSession'))?.value).toBeNull();
    }
  });
});

describe('with the offline queue on: changes', () => {
  let runtime: OfflineRuntime;

  beforeEach(async () => {
    setFlag('on');
    runtime = await setupRuntime();
  });

  async function operations() {
    return runtime.pendingOperations();
  }

  it('adds, edits and removes lines offline with the totals the server will reach', async () => {
    await runtime.snapshots.save('activeSession', session());

    // 7.50 per kilo for 1.2 kilos.
    const added = await repository.addCartItem('session-1', tomato);

    expect(added.items).toHaveLength(1);
    expect(added.items[0]).toMatchObject({
      id: 'uuid-1',
      name: 'Tomate',
      lineTotal: '9.00',
    });
    expect(added.summary).toMatchObject({ itemCount: 1, totalAmount: '9.00' });

    const second = await repository.addCartItem('session-1', {
      ...tomato,
      name: 'Cebola',
      quantity: '1',
      priceAmount: '4.00',
    });

    expect(second.summary).toMatchObject({
      itemCount: 2,
      totalAmount: '13.00',
    });

    const edited = await repository.updateCartItem('session-1', 'uuid-1', {
      quantity: '2',
    });

    expect(edited.items.find((line) => line.id === 'uuid-1')?.lineTotal).toBe(
      '15.00',
    );
    expect(edited.summary.totalAmount).toBe('19.00');

    await repository.removeCartItem('session-1', 'uuid-1');

    const view = await repository.getActiveSessionView();

    expect(view.session?.items.map((line) => line.name)).toEqual(['Cebola']);
    expect(view.session?.summary.totalAmount).toBe('4.00');
    expect(view.overlay.totalsExact).toBe(true);
    expect((await operations()).map((op) => op.type)).toEqual([
      'ADD_ITEM',
      'ADD_ITEM',
      'UPDATE_ITEM',
      'REMOVE_ITEM',
    ]);
  });

  it('shows the queued session with its marks when the API is unreachable', async () => {
    await runtime.snapshots.save('activeSession', session());
    await repository.addCartItem('session-1', tomato);
    mockedShopping.getActiveSession.mockRejectedValue(networkError());

    const view = await repository.getActiveSessionView();

    expect(view.fromDevice).toBe(true);
    expect(view.overlay.items).toEqual({ 'uuid-1': 'pending' });
    expect(view.session?.summary.totalAmount).toBe('9.00');
  });

  it('cannot price a line in another unit yet and says the total is partial', async () => {
    await runtime.snapshots.save('activeSession', session());

    const added = await repository.addCartItem('session-1', {
      ...tomato,
      quantity: '500',
      unit: 'G',
    });

    expect(added.items[0].lineTotal).toBe('');

    mockedShopping.getActiveSession.mockRejectedValue(networkError());

    expect((await repository.getActiveSessionView()).overlay.totalsExact).toBe(
      false,
    );
  });

  it('sends the budget change and returns the session with it', async () => {
    await runtime.snapshots.save('activeSession', session());

    const updated = await repository.updateBudget('session-1', '80.00');

    expect(updated.budgetAmount).toBe('80.00');
    expect((await operations())[0]).toMatchObject({
      type: 'BUDGET',
      payload: { sessionId: 'session-1', budgetAmount: '80.00' },
    });
  });

  it('refuses a change to a session the device does not show, and queues nothing', async () => {
    await runtime.snapshots.save('activeSession', session());

    await expect(
      repository.addCartItem('another-session', tomato),
    ).rejects.toThrow('not on this device');
    expect(await operations()).toEqual([]);
  });

  it('starts a session from a saved list, with its checklist and the default currency', async () => {
    await runtime.snapshots.save('activeSession', null);
    await runtime.snapshots.save('shoppingLists', [list()]);

    const started = await repository.startSession({
      shoppingListId: 'list-1',
      budgetAmount: '100.00',
    });

    expect(started).toMatchObject({
      id: 'uuid-1',
      status: 'ACTIVE',
      currency: 'BRL',
      budgetAmount: '100.00',
      shoppingListId: 'list-1',
      shoppingListName: 'Feira',
    });
    expect(started.checklist?.map((entry) => entry.name)).toEqual([
      'Tomate',
      'Leite',
    ]);
    expect((await operations())[0]).toMatchObject({
      type: 'START_SESSION',
      payload: { sessionId: 'uuid-1', shoppingListId: 'list-1' },
    });
  });

  it('keeps the currency of the last session the device knew', async () => {
    await runtime.snapshots.save(
      'activeSession',
      session({ status: 'COMPLETED', currency: 'EUR' }),
    );

    expect((await repository.startSession()).currency).toBe('EUR');
  });

  it.each([
    ['the snapshot shows an active session', true],
    ['a session started offline is still queued', false],
  ])('rejects like the API does when %s', async (_name, fromSnapshot) => {
    if (fromSnapshot) {
      await runtime.snapshots.save('activeSession', session());
    } else {
      await runtime.snapshots.save('activeSession', null);
      await repository.startSession();
    }

    const queued = (await operations()).length;
    const failure = await repository.startSession().catch((error) => error);

    expect(isAxiosError(failure)).toBe(true);
    expect(failure.response.status).toBe(409);
    expect(requestErrorCode(failure)).toBe('ACTIVE_SHOPPING_SESSION_EXISTS');
    expect(await operations()).toHaveLength(queued);
  });

  it('points a line at a checklist entry the server numbered by its ID', async () => {
    await runtime.snapshots.save(
      'activeSession',
      session({
        checklist: [
          {
            id: 'entry-1',
            sourceListItemId: 'li-1',
            name: 'Tomate',
            plannedQuantity: '2',
            plannedUnit: 'KG',
            status: 'PENDING',
            activeCartItemIds: [],
          },
        ],
      }),
    );

    const added = await repository.addCartItem('session-1', {
      ...tomato,
      sessionListItemId: 'entry-1',
    });

    expect((await operations())[0].payload).toMatchObject({
      checklist: { checklistItemId: 'entry-1' },
    });
    expect(added.checklist?.[0].activeCartItemIds).toEqual(['uuid-1']);
    expect((await operations())[0].payload.item).not.toHaveProperty(
      'sessionListItemId',
    );
  });

  it('points a line at an entry the device built by the list entry it came from', async () => {
    await runtime.snapshots.save('activeSession', null);
    await runtime.snapshots.save('shoppingLists', [list()]);

    const started = await repository.startSession({
      shoppingListId: 'list-1',
    });
    const entry = started.checklist?.[0];

    expect(entry?.id).toBe('li-1');

    const added = await repository.addCartItem(started.id, {
      ...tomato,
      sessionListItemId: 'li-1',
    });
    const checked = await repository.updateChecklistStatus(
      started.id,
      'li-1',
      'CHECKED',
    );
    const [, add, check] = await operations();

    expect(add.payload).toMatchObject({
      checklist: { sourceListItemId: 'li-1' },
    });
    expect(check.payload).toMatchObject({
      checklist: { sourceListItemId: 'li-1' },
      status: 'CHECKED',
    });
    expect(added.checklist?.[0].activeCartItemIds).toEqual(['uuid-2']);
    expect(checked.checklist?.[0].status).toBe('CHECKED');
  });

  it('leaves out the checklist link for an entry nobody knows', async () => {
    await runtime.snapshots.save('activeSession', session());

    await repository.addCartItem('session-1', {
      ...tomato,
      sessionListItemId: 'ghost',
    });

    expect((await operations())[0].payload).not.toHaveProperty('checklist');
  });
});

describe('with the offline queue on: refused changes', () => {
  // Every send is refused for good, so each change ends NOT_SYNCED.
  async function refusingRuntime(): Promise<OfflineRuntime> {
    const db = createNodeSqliteDatabase();

    await migrateLocalDatabase(db);

    let counter = 0;
    const runtime = createOfflineRuntime({
      db,
      generateId: () => `op-${++counter}`,
      connectivity: createConnectivityMonitor({
        subscribeToNetwork: () => () => undefined,
        probeHealth: async () => true,
      }),
      subscribeToAppState: () => () => undefined,
      send: jest.fn().mockRejectedValue(httpError(409)),
      getServerSession: async () => null,
      logTotalsCheck: () => undefined,
    });

    mockedGetRuntime.mockResolvedValue(runtime);

    return runtime;
  }

  async function refuse(
    runtime: OfflineRuntime,
    type: Parameters<OfflineRuntime['outbox']['enqueue']>[0],
    payload: Record<string, unknown>,
  ) {
    const operation = await runtime.outbox.enqueue(type, payload);

    await runtime.outbox.flush();

    return operation;
  }

  beforeEach(() => setFlag('on'));

  it('names each refused change after what it was about', async () => {
    const runtime = await refusingRuntime();

    await runtime.saveSnapshot(
      runtime.ticket(),
      'activeSession',
      session({
        items: [
          {
            id: 'line-1',
            name: 'Café',
            quantity: '1',
            unit: 'UNIT',
            priceAmount: '13.90',
            lineTotal: '13.90',
            addedAt: '2026-11-15T10:00:00Z',
            updatedAt: '2026-11-15T10:00:00Z',
          },
        ],
      }),
    );
    await refuse(runtime, 'ADD_ITEM', {
      sessionId: 'session-1',
      item: { id: 'line-2', name: 'Arroz' },
    });
    await refuse(runtime, 'UPDATE_ITEM', {
      sessionId: 'session-1',
      itemId: 'line-1',
      patch: { quantity: '2' },
    });
    await refuse(runtime, 'BUDGET', {
      sessionId: 'session-1',
      budgetAmount: '150.00',
    });

    const changes = await repository.listUnsyncedChanges();

    expect(changes.map(({ description }) => description)).toEqual([
      'Adicionar Arroz',
      'Alterar Café',
      expect.stringMatching(/^Teto de R\$\s?150,00$/),
    ]);
  });

  it('drops the edits of a line whose creation is discarded', async () => {
    const runtime = await refusingRuntime();
    const add = await refuse(runtime, 'ADD_ITEM', {
      sessionId: 'session-1',
      item: { id: 'line-2', name: 'Arroz' },
    });

    await refuse(runtime, 'UPDATE_ITEM', {
      sessionId: 'session-1',
      itemId: 'line-2',
      patch: { quantity: '2' },
    });
    await refuse(runtime, 'BUDGET', {
      sessionId: 'session-1',
      budgetAmount: '150.00',
    });

    await repository.discardChange(add.opId);

    expect((await runtime.pendingOperations()).map(({ type }) => type)).toEqual(
      ['BUDGET'],
    );
  });

  it('drops everything of a trip whose start is discarded', async () => {
    const runtime = await refusingRuntime();
    const start = await refuse(runtime, 'START_SESSION', {
      sessionId: 'session-9',
      currency: 'BRL',
      startedAt: '2026-11-15T10:00:00Z',
    });

    await refuse(runtime, 'ADD_ITEM', {
      sessionId: 'session-9',
      item: { id: 'line-9', name: 'Arroz' },
    });

    await repository.discardChange(start.opId);

    expect(await runtime.pendingOperations()).toEqual([]);
  });
});

describe('with the offline queue on: who owns the device data', () => {
  let runtime: OfflineRuntime;

  beforeEach(async () => {
    setFlag('on');
    runtime = await setupRuntime();
  });

  async function queueOneChange() {
    await runtime.outbox.enqueue('BUDGET', {
      sessionId: 'session-1',
      budgetAmount: '10.00',
    });
    await runtime.saveSnapshot(runtime.ticket(), 'shoppingLists', [list()]);
  }

  it('takes the device for the first account without clearing anything', async () => {
    await queueOneChange();

    await repository.claimDeviceData('user-a');

    expect(await runtime.pendingOperations()).toHaveLength(1);
    expect((await runtime.snapshots.read('owner'))?.value).toEqual({
      userId: 'user-a',
    });
  });

  // A session that ended on its own: the same shopper signs back in and
  // finds what was done offline still on its way.
  it('keeps the queue for the same account signing back in', async () => {
    await repository.claimDeviceData('user-a');
    await queueOneChange();

    await repository.claimDeviceData('user-a');

    expect(await runtime.pendingOperations()).toHaveLength(1);
    expect(await runtime.snapshots.read('shoppingLists')).toBeDefined();
  });

  it('clears everything of another account before this one uses the device', async () => {
    await repository.claimDeviceData('user-a');
    await queueOneChange();

    await repository.claimDeviceData('user-b');

    expect(await runtime.pendingOperations()).toEqual([]);
    expect(await runtime.snapshots.read('shoppingLists')).toBeUndefined();
    expect((await runtime.snapshots.read('owner'))?.value).toEqual({
      userId: 'user-b',
    });
  });

  it('changes nothing when the account cannot be told', async () => {
    await repository.claimDeviceData('user-a');
    await queueOneChange();

    await repository.claimDeviceData(undefined);

    expect(await runtime.pendingOperations()).toHaveLength(1);
    expect((await runtime.snapshots.read('owner'))?.value.userId).toBe(
      'user-a',
    );
  });
});
