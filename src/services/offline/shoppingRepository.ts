import { AxiosError, AxiosHeaders } from 'axios';

import * as itemHistory from '@/services/domains/itemHistory';
import * as referenceData from '@/services/domains/referenceData';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import * as shopping from '@/services/domains/shopping';
import type {
  AddCartItemInput,
  ChecklistStatus,
  ShoppingSession,
  StartSessionInput,
  UpdateCartItemInput,
} from '@/services/domains/shopping';
import * as shoppingLists from '@/services/domains/shoppingLists';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import type { UnitFactorLookup } from '@/services/offline/cartMoney';
import { classifyOutboxFailure } from '@/services/offline/outbox';
import { isOfflineQueueEnabled } from '@/services/offline/offlineQueueFlag';
import { formatCurrencyBRL } from '@/utils/format/number';
import type {
  OfflineRuntime,
  OfflineStatus,
} from '@/services/offline/offlineRuntime';
import type {
  OutboxOperation,
  OutboxOperationType,
} from '@/services/offline/outboxTypes';
import {
  applyPendingOperations,
  type SessionOverlay,
} from '@/services/offline/sessionOverlay';
import type {
  ChecklistRef,
  ShoppingOperationPayloads,
} from '@/services/offline/shoppingOperations';

/**
 * What the shopping screens call. With the offline queue off each function is
 * the domain one; with it on, reads fall back to what the device last saw when
 * the API cannot be reached and changes are queued instead of sent.
 */

export type ShoppingView = {
  session: ShoppingSession | null;
  overlay: SessionOverlay;
  /** True when the API could not be reached and the snapshot was used. */
  fromDevice: boolean;
  /** Epoch ms of the snapshot, when `fromDevice`. */
  savedAt?: number;
};

// Loaded only with the queue on. The runtime pulls in expo-sqlite, NetInfo and
// expo-crypto, native modules a development build made before them lacks, and
// with the queue off the app must start on that build exactly as before.
function getOfflineRuntime(): Promise<OfflineRuntime> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded on demand, see above
  const runtime: typeof import('@/services/offline/offlineRuntime') = require('@/services/offline/offlineRuntime');

  return runtime.getOfflineRuntime();
}

async function newId(): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded on demand, see above
  const crypto: typeof import('expo-crypto') = require('expo-crypto');

  return crypto.randomUUID();
}

/**
 * Calls `listener` with the connection and the queue's state whenever either
 * changes, starting with the current one. With the queue off it never calls,
 * since there is nothing to report and no database to open.
 */
export function subscribeToOfflineStatus(
  listener: (status: OfflineStatus) => void,
): () => void {
  if (!isOfflineQueueEnabled()) return () => undefined;

  let unsubscribe: (() => void) | undefined;
  let closed = false;

  getOfflineRuntime()
    .then((runtime) => {
      if (closed) return;

      unsubscribe = runtime.subscribe(listener);
      listener(runtime.getStatus());
    })
    .catch(() => {
      // No database: nothing to report, and the screens work from the API.
    });

  return () => {
    closed = true;
    unsubscribe?.();
  };
}

/** Sends what is waiting now; the cart screen calls it when it opens. */
export async function syncNow(): Promise<void> {
  if (!isOfflineQueueEnabled()) return;

  await (await getOfflineRuntime()).syncNow();
}

/** A change the server refused, worded for the shopper. */
export type UnsyncedChange = { opId: string; description: string };

export type SessionChangeCounts = {
  pending: number;
  notSynced: number;
};

const CHECKLIST_VERBS = {
  CHECKED: 'Marcar como coletado',
  SKIPPED: 'Pular',
  PENDING: 'Desmarcar',
} as const;

/** The trip, line and checklist entry a queued change is about. */
function targetsOf(operation: OutboxOperation): {
  sessionId?: string;
  itemId?: string;
} {
  const payload = operation.payload as {
    sessionId?: string;
    itemId?: string;
    item?: { id?: string };
  };

  return {
    sessionId: payload.sessionId,
    itemId: payload.itemId ?? payload.item?.id,
  };
}

function describeChange(
  operation: OutboxOperation,
  names: Map<string, string>,
): string {
  const payload = operation.payload as Record<string, unknown>;
  const { itemId } = targetsOf(operation);
  const lineName = (itemId && names.get(itemId)) || 'um item';

  switch (operation.type) {
    case 'START_SESSION':
      return 'Início da compra';
    case 'ADD_ITEM':
      return `Adicionar ${lineName}`;
    case 'UPDATE_ITEM':
      return `Alterar ${lineName}`;
    case 'REMOVE_ITEM':
      return `Remover ${lineName}`;
    case 'CHECKLIST': {
      const ref = payload.checklist as
        { checklistItemId?: string; sourceListItemId?: string } | undefined;
      const entry =
        names.get(ref?.checklistItemId ?? '') ??
        names.get(ref?.sourceListItemId ?? '') ??
        'um item da lista';
      const status = payload.status as keyof typeof CHECKLIST_VERBS;

      return `${CHECKLIST_VERBS[status] ?? 'Alterar'}: ${entry}`;
    }
    case 'BUDGET':
      return payload.budgetAmount === null
        ? 'Remover o teto'
        : `Teto de ${formatCurrencyBRL(Number(payload.budgetAmount))}`;
  }
}

/**
 * The changes the server refused, oldest first, each with a sentence that
 * names what it was about: lines and checklist entries are named from what
 * the device knows of the trip, including lines added offline.
 */
export async function getSessionChangeCounts(
  sessionId: string,
): Promise<SessionChangeCounts> {
  if (!isOfflineQueueEnabled()) return { pending: 0, notSynced: 0 };

  const operations = await (
    await getOfflineRuntime()
  ).pendingOperations();
  const sessionOperations = operations.filter(
    (operation) =>
      (operation.payload as { sessionId?: unknown }).sessionId === sessionId,
  );

  return {
    pending: sessionOperations.filter(
      (operation) => operation.state === 'PENDING',
    ).length,
    notSynced: sessionOperations.filter(
      (operation) => operation.state === 'NOT_SYNCED',
    ).length,
  };
}

export async function listUnsyncedChanges(
  sessionId?: string,
): Promise<UnsyncedChange[]> {
  if (!isOfflineQueueEnabled()) return [];

  const runtime = await getOfflineRuntime();
  const state = await readLocalState(runtime);
  const names = new Map<string, string>();

  for (const line of state.snapshot?.items ?? []) names.set(line.id, line.name);
  for (const entry of state.overlay.session?.checklist ?? []) {
    names.set(entry.id, entry.name);
    if (entry.sourceListItemId) names.set(entry.sourceListItemId, entry.name);
  }
  for (const operation of state.operations) {
    const item = (
      operation.payload as { item?: { id?: string; name?: string } }
    ).item;

    if (item?.id && item.name) names.set(item.id, item.name);
  }

  return state.operations
    .filter(
      (operation) =>
        operation.state === 'NOT_SYNCED' &&
        (sessionId === undefined ||
          targetsOf(operation).sessionId === sessionId),
    )
    .map((operation) => ({
      opId: operation.opId,
      description: describeChange(operation, names),
    }));
}

/**
 * Drops a refused change, and with it every queued change that depends on it
 * and would be refused the same way: the edits and removal of a line whose
 * creation is dropped, and everything of a trip whose start is.
 */
export async function discardChange(opId: string): Promise<void> {
  if (!isOfflineQueueEnabled()) return;

  const runtime = await getOfflineRuntime();
  const operations = await runtime.pendingOperations();
  const dropped = operations.find((operation) => operation.opId === opId);

  if (!dropped) return;

  const { sessionId, itemId } = targetsOf(dropped);
  const dependents = operations.filter((operation) => {
    if (operation.opId === opId || operation.createdAt < dropped.createdAt) {
      return false;
    }

    const targets = targetsOf(operation);

    if (dropped.type === 'START_SESSION')
      return targets.sessionId === sessionId;
    if (dropped.type === 'ADD_ITEM') return targets.itemId === itemId;

    return false;
  });

  for (const operation of [dropped, ...dependents]) {
    await runtime.outbox.discard(operation.opId);
  }
}

/** Puts every refused change back in line, in its original place. */
export async function retryUnsynced(sessionId?: string): Promise<void> {
  if (!isOfflineQueueEnabled()) return;

  const runtime = await getOfflineRuntime();
  const refused = (await runtime.pendingOperations()).filter(
    (operation) =>
      operation.state === 'NOT_SYNCED' &&
      (sessionId === undefined ||
        targetsOf(operation).sessionId === sessionId),
  );

  for (const operation of refused) {
    await runtime.outbox.retry(operation.opId);
  }
}

/**
 * Changes the server does not have yet, refused ones included, so signing out
 * can say what would be lost. Zero with the queue off, where nothing waits.
 */
export async function countUnsentChanges(): Promise<number> {
  if (!isOfflineQueueEnabled()) return 0;

  return (await (await getOfflineRuntime()).pendingOperations()).length;
}

/**
 * Called with the account a new token belongs to, before the token is used.
 * A session that ends on its own leaves the queue on the device on purpose,
 * so the same shopper signing back in loses nothing done offline; another
 * account finds the device empty instead, and the previous shopper's queue
 * is never sent under someone else's token. Unknown accounts change nothing.
 */
export async function claimDeviceData(
  userId: string | undefined,
): Promise<void> {
  if (!isOfflineQueueEnabled() || !userId) return;

  const runtime = await getOfflineRuntime();
  const owner = (await runtime.snapshots.read('owner'))?.value.userId;

  if (owner === userId) return;

  if (owner !== undefined) await runtime.signOut();

  await runtime.saveSnapshot(runtime.ticket(), 'owner', { userId });
}

/**
 * Leaves nothing of the shopper on the device: the queue and every saved
 * answer. Sign-out calls it after the shopper confirmed. A no-op with the
 * queue off, so it never opens the local database there.
 */
export async function clearShopperData(): Promise<void> {
  if (!isOfflineQueueEnabled()) return;

  await (await getOfflineRuntime()).signOut();
}

// Not offline: it needs the server's answer to mean anything.
export { listRecentPurchases } from '@/services/domains/shopping';

/**
 * Thrown when the purchase would be completed while the server still lacks
 * some of the shopper's changes: the receipt would leave them out.
 */
export class PendingChangesError extends Error {
  constructor() {
    super('The cart has changes the server does not have yet.');
    this.name = 'PendingChangesError';
  }
}

/**
 * Needs the connection, and with the queue on also a queue with nothing left
 * for this trip. Once done, the device stops showing the trip as open, so the
 * next start is not refused against a snapshot of a finished one.
 */
export async function completeSession(
  sessionId: string,
): Promise<shopping.PurchaseResponse> {
  if (!isOfflineQueueEnabled()) return shopping.completeSession(sessionId);

  const runtime = await getOfflineRuntime();
  // Both in-flight and refused changes can make the receipt disagree with the
  // cart shown on the device.
  const waiting = (await runtime.pendingOperations()).some(
    (operation) =>
      (operation.state === 'PENDING' || operation.state === 'NOT_SYNCED') &&
      (operation.payload as { sessionId?: unknown }).sessionId === sessionId,
  );

  if (waiting) throw new PendingChangesError();

  const purchase = await shopping.completeSession(sessionId);

  await runtime.saveSnapshot(runtime.ticket(), 'activeSession', null);

  return purchase;
}

/** Needs the connection; once done, the device stops showing the trip. */
export async function cancelSession(sessionId: string): Promise<void> {
  if (!isOfflineQueueEnabled()) return shopping.cancelSession(sessionId);

  await shopping.cancelSession(sessionId);

  const runtime = await getOfflineRuntime();

  await runtime.saveSnapshot(runtime.ticket(), 'activeSession', null);
}

// The units API does not send `factorToBase` yet (see `UnitFactor` in
// cartMoney.ts), so only lines priced in their own unit get a local total.
const noFactors: UnitFactorLookup = () => undefined;

/** How many entries the history snapshot keeps. */
const HISTORY_SNAPSHOT_LIMIT = 200;
const DEFAULT_HISTORY_LIMIT = 20;

// The backend's `ShoppingSession.DEFAULT_CURRENCY`
// (src/main/java/com/mercado/backend/shopping/model/ShoppingSession.java:60,
// applied in `start` at :75), which every session starts with.
const DEFAULT_CURRENCY = 'BRL';

/**
 * The failures the queue waits out are the ones that show saved data: they
 * say nothing about the request. That includes the 401 the API client returns
 * when the token refresh fails on the network, the weak-signal case itself.
 */
function isUnreachable(error: unknown): boolean {
  return classifyOutboxFailure(error) === 'temporary';
}

async function withDeviceFallback<T>(
  fetch: () => Promise<T>,
  fallback: () => Promise<T | undefined>,
): Promise<T> {
  try {
    return await fetch();
  } catch (error) {
    if (!isUnreachable(error)) throw error;

    let local: T | undefined;

    try {
      local = await fallback();
    } catch {
      throw error;
    }

    // No snapshot: the shopper gets the failure the API gave.
    if (local === undefined) throw error;

    return local;
  }
}

function emptyOverlay(session: ShoppingSession | null): SessionOverlay {
  return applyPendingOperations(session, [], noFactors);
}

export async function getActiveSessionView(): Promise<ShoppingView> {
  if (!isOfflineQueueEnabled()) {
    const session = await shopping.getActiveSession();

    return { session, overlay: emptyOverlay(session), fromDevice: false };
  }

  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();
  const { value, savedAt } = await withDeviceFallback(
    async () => {
      const session = await shopping.getActiveSession();

      await runtime.saveSnapshot(ticket, 'activeSession', session).catch(() => {
        // A snapshot that cannot be written must not fail an answer already in hand.
      });

      return { value: session, savedAt: undefined as number | undefined };
    },
    async () => {
      const stored = await runtime.snapshots.read('activeSession');

      return stored && { value: stored.value, savedAt: stored.savedAt };
    },
  );
  const overlay = applyPendingOperations(
    value,
    await runtime.pendingOperations(),
    noFactors,
  );
  const view: ShoppingView = {
    session: overlay.session,
    overlay,
    fromDevice: savedAt !== undefined,
  };

  if (savedAt !== undefined) view.savedAt = savedAt;

  return view;
}

export async function getActiveSession(): Promise<ShoppingSession | null> {
  if (!isOfflineQueueEnabled()) return shopping.getActiveSession();

  return (await getActiveSessionView()).session;
}

export async function listShoppingLists(): Promise<ShoppingList[]> {
  if (!isOfflineQueueEnabled()) return shoppingLists.listShoppingLists();

  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();

  return withDeviceFallback(
    async () => {
      const lists = await shoppingLists.listShoppingLists();

      await runtime.saveSnapshot(ticket, 'shoppingLists', lists).catch(() => {
        // A snapshot that cannot be written must not fail an answer already in hand.
      });

      return lists;
    },
    async () => (await runtime.snapshots.read('shoppingLists'))?.value,
  );
}

export async function listMeasurementUnits(): Promise<MeasurementUnit[]> {
  if (!isOfflineQueueEnabled()) return referenceData.listMeasurementUnits();

  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();

  return withDeviceFallback(
    async () => {
      const units = await referenceData.listMeasurementUnits();

      await runtime
        .saveSnapshot(ticket, 'measurementUnits', units)
        .catch(() => {
          // A snapshot that cannot be written must not fail an answer already in hand.
        });

      return units;
    },
    async () => (await runtime.snapshots.read('measurementUnits'))?.value,
  );
}

/** The cached history, narrowed the way the API would have for these params. */
function searchHistory(
  cached: itemHistory.ItemHistoryEntry[],
  {
    q,
    sort = 'recent',
    limit = DEFAULT_HISTORY_LIMIT,
  }: itemHistory.ItemHistoryParams,
): itemHistory.ItemHistoryEntry[] {
  const term = q?.trim().toLowerCase();
  const matches = term
    ? cached.filter((entry) => entry.name.toLowerCase().includes(term))
    : [...cached];

  // The cache is stored most recent first.
  if (sort === 'frequent') {
    matches.sort((a, b) => b.timesPurchased - a.timesPurchased);
  }

  return matches.slice(0, limit);
}

export async function listItemHistory(
  params: itemHistory.ItemHistoryParams = {},
): Promise<itemHistory.ItemHistoryEntry[]> {
  if (!isOfflineQueueEnabled()) return itemHistory.listItemHistory(params);

  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();
  const searching = Boolean(params.q?.trim());

  return withDeviceFallback(
    async () => {
      // The snapshot is the recent list, so only a request for it refreshes it.
      if (searching || (params.sort ?? 'recent') !== 'recent') {
        return itemHistory.listItemHistory(params);
      }

      const recent = await itemHistory.listItemHistory({
        sort: 'recent',
        limit: HISTORY_SNAPSHOT_LIMIT,
      });

      await runtime.saveSnapshot(ticket, 'itemHistory', recent).catch(() => {
        // A snapshot that cannot be written must not fail an answer already in hand.
      });

      return recent.slice(0, params.limit ?? DEFAULT_HISTORY_LIMIT);
    },
    async () => {
      const stored = await runtime.snapshots.read('itemHistory');

      return stored && searchHistory(stored.value, params);
    },
  );
}

type LocalState = {
  snapshot: ShoppingSession | null;
  operations: OutboxOperation[];
  overlay: SessionOverlay;
};

async function readLocalState(runtime: OfflineRuntime): Promise<LocalState> {
  // The queue first: the outbox records a delivery's answer before removing
  // the operation, so a change delivered between these two reads is seen in
  // both, which the overlay tolerates, and never in neither.
  const operations = await runtime.pendingOperations();
  const snapshot =
    (await runtime.snapshots.read('activeSession'))?.value ?? null;

  return {
    snapshot,
    operations,
    overlay: applyPendingOperations(snapshot, operations, noFactors),
  };
}

function requireSession(
  session: SessionOverlay['session'],
  sessionId: string,
): ShoppingSession {
  if (session?.id !== sessionId) {
    throw new Error('The shopping session is not on this device.');
  }

  return session;
}

/**
 * Queues one change to the session on screen and answers with the session as
 * it will be once delivered. The answer is computed from the operation the
 * outbox returns, not read back, because the enqueue also starts a send that
 * may replace the snapshot before a second read.
 */
async function queueChange<T extends OutboxOperationType>(
  sessionId: string,
  type: T,
  buildPayload: (
    state: LocalState,
    displayed: ShoppingSession,
  ) => ShoppingOperationPayloads[T],
): Promise<ShoppingSession> {
  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();
  const state = await readLocalState(runtime);
  const displayed = requireSession(state.overlay.session, sessionId);
  const operation = await runtime.enqueue(
    ticket,
    type,
    buildPayload(state, displayed) as unknown as Record<string, unknown>,
  );
  const after = applyPendingOperations(
    state.snapshot,
    [...state.operations, operation],
    noFactors,
  );

  return requireSession(after.session, sessionId);
}

/**
 * How the sender should find a checklist entry: by the server's id when the
 * snapshot has it, by the list entry it was copied from when the device built
 * the entry itself (its id is then that entry's id). Anything else is not an
 * entry this device can name.
 */
function checklistRef(
  { snapshot }: LocalState,
  displayed: ShoppingSession,
  entryId: string,
): ChecklistRef | undefined {
  if (
    snapshot?.id === displayed.id &&
    snapshot.checklist?.some((entry) => entry.id === entryId)
  ) {
    return { checklistItemId: entryId };
  }

  const entry = displayed.checklist?.find((item) => item.id === entryId);

  if (entry?.sourceListItemId === entryId) return { sourceListItemId: entryId };

  // The trip was started here and has been delivered since: the screen still
  // holds the id the device gave the entry, which is its list entry's id,
  // while the snapshot now has the server's.
  if (displayed.checklist?.some((item) => item.sourceListItemId === entryId)) {
    return { sourceListItemId: entryId };
  }

  return undefined;
}

export async function startSession(
  input: StartSessionInput = {},
): Promise<ShoppingSession> {
  if (!isOfflineQueueEnabled()) return shopping.startSession(input);

  const runtime = await getOfflineRuntime();
  const ticket = runtime.ticket();
  const state = await readLocalState(runtime);

  if (state.overlay.session?.status === 'ACTIVE') {
    throw activeSessionExists();
  }

  const sessionId = input.id ?? (await newId());
  const payload: ShoppingOperationPayloads['START_SESSION'] = {
    sessionId,
    currency: state.snapshot?.currency ?? DEFAULT_CURRENCY,
    startedAt: new Date().toISOString(),
  };

  if (input.budgetAmount !== undefined) {
    payload.budgetAmount = input.budgetAmount;
  }

  if (input.shoppingListId !== undefined) {
    payload.shoppingListId = input.shoppingListId;

    const list = (await runtime.snapshots.read('shoppingLists'))?.value.find(
      (candidate) => candidate.id === input.shoppingListId,
    );

    if (list) payload.list = list;
  }

  const operation = await runtime.enqueue(
    ticket,
    'START_SESSION',
    payload as unknown as Record<string, unknown>,
  );
  const after = applyPendingOperations(
    state.snapshot,
    [...state.operations, operation],
    noFactors,
  );

  return requireSession(after.session, sessionId);
}

/**
 * The 409 the API answers when a trip is already open, built as an Axios
 * error so `requestErrorCode` and the screens' error handling read it as they
 * would the real one: they only look at Axios errors.
 */
function activeSessionExists(): AxiosError {
  const config = { headers: new AxiosHeaders() };
  const error = new AxiosError(
    'A shopping session is already active.',
    AxiosError.ERR_BAD_REQUEST,
    config,
  );

  error.response = {
    status: 409,
    statusText: 'Conflict',
    data: { code: 'ACTIVE_SHOPPING_SESSION_EXISTS' },
    headers: {},
    config,
  };

  return error;
}

export async function updateBudget(
  sessionId: string,
  budgetAmount: string | null,
): Promise<ShoppingSession> {
  if (!isOfflineQueueEnabled()) {
    return shopping.updateBudget(sessionId, budgetAmount);
  }

  return queueChange(sessionId, 'BUDGET', () => ({ sessionId, budgetAmount }));
}

export async function addCartItem(
  sessionId: string,
  input: AddCartItemInput,
): Promise<ShoppingSession> {
  if (!isOfflineQueueEnabled()) return shopping.addCartItem(sessionId, input);

  const { sessionListItemId, ...rest } = input;
  const id = rest.id ?? (await newId());

  return queueChange(sessionId, 'ADD_ITEM', (state, displayed) => {
    const payload: ShoppingOperationPayloads['ADD_ITEM'] = {
      sessionId,
      item: { ...rest, id },
      addedAt: new Date().toISOString(),
    };
    const checklist = sessionListItemId
      ? checklistRef(state, displayed, sessionListItemId)
      : undefined;

    if (checklist) payload.checklist = checklist;

    return payload;
  });
}

export async function updateCartItem(
  sessionId: string,
  itemId: string,
  input: UpdateCartItemInput,
): Promise<ShoppingSession> {
  if (!isOfflineQueueEnabled()) {
    return shopping.updateCartItem(sessionId, itemId, input);
  }

  return queueChange(sessionId, 'UPDATE_ITEM', () => ({
    sessionId,
    itemId,
    patch: input,
    updatedAt: new Date().toISOString(),
  }));
}

export async function removeCartItem(
  sessionId: string,
  itemId: string,
): Promise<void> {
  if (!isOfflineQueueEnabled()) {
    return shopping.removeCartItem(sessionId, itemId);
  }

  await queueChange(sessionId, 'REMOVE_ITEM', () => ({ sessionId, itemId }));
}

export async function updateChecklistStatus(
  sessionId: string,
  itemId: string,
  status: ChecklistStatus,
): Promise<ShoppingSession> {
  if (!isOfflineQueueEnabled()) {
    return shopping.updateChecklistStatus(sessionId, itemId, status);
  }

  return queueChange(sessionId, 'CHECKLIST', (state, displayed) => ({
    sessionId,
    // An entry the device cannot place is left to the server to refuse.
    checklist: checklistRef(state, displayed, itemId) ?? {
      checklistItemId: itemId,
    },
    status,
  }));
}
