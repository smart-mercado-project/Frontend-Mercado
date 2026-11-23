import type {
  CartItem,
  CartSummary,
  ChecklistItem,
  ChecklistStatus,
  ShoppingSession,
} from '@/services/domains/shopping';
import { lineTotal, summarizeCart } from '@/services/offline/cartMoney';
import type { UnitFactorLookup } from '@/services/offline/cartMoney';
import type { OutboxOperation } from '@/services/offline/outboxTypes';
import { asShoppingOperation } from '@/services/offline/shoppingOperations';
import type {
  AddItemPayload,
  ChecklistRef,
  StartSessionPayload,
  UpdateItemPayload,
} from '@/services/offline/shoppingOperations';

export type PendingMark = 'pending' | 'notSynced';

/**
 * The cart as the shopper will have it once the outbox is delivered: the last
 * server snapshot with every undelivered operation applied on top.
 */
export type SessionOverlay = {
  session: ShoppingSession | null;
  /** Cart line id → mark, for lines an undelivered operation created, changed, or (for removals) hid. */
  items: Record<string, PendingMark>;
  /** Checklist entry id (as shown in `session.checklist`) → mark. */
  checklist: Record<string, PendingMark>;
  budget?: PendingMark;
  /** False when some line could not be priced on the device: the total shown leaves it out. */
  totalsExact: boolean;
  /** True when any operation was applied, i.e. what is shown differs from the server. */
  changed: boolean;
};

/** A line the device could not price carries this until the server answers. */
const UNKNOWN_TOTAL = '';

const EMPTY_SUMMARY: CartSummary = {
  itemCount: 0,
  totalAmount: '0.00',
  overBudget: false,
};

function resolveChecklist(
  checklist: ChecklistItem[] | undefined,
  ref: ChecklistRef | undefined,
): ChecklistItem | undefined {
  if (!checklist || !ref) return undefined;

  if ('checklistItemId' in ref) {
    return checklist.find((entry) => entry.id === ref.checklistItemId);
  }

  return checklist.find(
    (entry) => entry.sourceListItemId === ref.sourceListItemId,
  );
}

/** The session the device shows for a trip it started while offline. */
function buildSession(payload: StartSessionPayload): ShoppingSession {
  const { list } = payload;
  const session: ShoppingSession = {
    id: payload.sessionId,
    status: 'ACTIVE',
    currency: payload.currency,
    startedAt: payload.startedAt,
    items: [],
    summary: EMPTY_SUMMARY,
  };

  if (payload.budgetAmount !== undefined) {
    session.budgetAmount = payload.budgetAmount;
  }

  if (payload.shoppingListId !== undefined) {
    session.shoppingListId = payload.shoppingListId;
  }

  if (list) {
    session.shoppingListName = list.name;
    session.checklist = [...list.items]
      .sort((a, b) => a.position - b.position)
      .map((item) => {
        const entry: ChecklistItem = {
          id: item.id,
          sourceListItemId: item.id,
          name: item.name,
          plannedQuantity: item.quantity,
          plannedUnit: item.unit,
          status: 'PENDING',
          activeCartItemIds: [],
        };

        if (item.skuId !== undefined) entry.skuId = item.skuId;
        if (item.brand !== undefined) entry.brand = item.brand;
        if (item.variant !== undefined) entry.variant = item.variant;
        if (item.packageContent !== undefined) {
          entry.packageContent = item.packageContent;
        }

        return entry;
      });
  }

  return session;
}

function buildItem(
  payload: AddItemPayload,
  entry: ChecklistItem | undefined,
  factors: UnitFactorLookup,
): CartItem {
  const { item } = payload;
  const total = lineTotal(
    {
      quantity: item.quantity,
      unit: item.unit,
      priceAmount: item.priceAmount,
      priceUnit: item.priceUnit ?? item.unit,
    },
    factors,
  );

  const line: CartItem = {
    id: item.id,
    name: item.name ?? '',
    quantity: item.quantity,
    unit: item.unit,
    priceAmount: item.priceAmount,
    // The API prices a line in its own unit unless told otherwise.
    priceUnit: item.priceUnit ?? item.unit,
    entryMethod: item.entryMethod,
    priceSource: item.priceSource,
    lineTotal: total ?? UNKNOWN_TOTAL,
    addedAt: payload.addedAt,
    updatedAt: payload.addedAt,
  };

  if (entry) line.sessionListItemId = entry.id;
  if (item.skuId !== undefined) line.skuId = item.skuId;
  if (item.brand !== undefined) line.brand = item.brand;
  if (item.variant !== undefined) line.variant = item.variant;
  if (item.packageContent !== undefined) {
    line.packageContent = item.packageContent;
  }

  return line;
}

function patchItem(
  line: CartItem,
  payload: UpdateItemPayload,
  factors: UnitFactorLookup,
): CartItem {
  const patch = payload.patch;
  const next: CartItem = { ...line };

  // Absent fields stay as they are, which is how the API reads the patch.
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.brand !== undefined) next.brand = patch.brand;
  if (patch.variant !== undefined) next.variant = patch.variant;
  if (patch.packageContent !== undefined) {
    next.packageContent = patch.packageContent;
  }
  if (patch.quantity !== undefined) next.quantity = patch.quantity;
  if (patch.unit !== undefined) next.unit = patch.unit;
  if (patch.priceAmount !== undefined) next.priceAmount = patch.priceAmount;
  if (patch.priceUnit !== undefined) next.priceUnit = patch.priceUnit;

  if (patch.priceSource !== undefined) {
    next.priceSource = patch.priceSource;
  } else if (
    patch.priceAmount !== undefined &&
    patch.priceAmount !== line.priceAmount
  ) {
    // A new price nobody said where it came from is the shopper's correction.
    next.priceSource = 'MANUAL';
  }

  next.lineTotal =
    lineTotal(
      {
        quantity: next.quantity,
        unit: next.unit,
        priceAmount: next.priceAmount,
        priceUnit: next.priceUnit,
      },
      factors,
    ) ?? UNKNOWN_TOTAL;
  // The server's per-kilo figure no longer matches the edited line.
  delete next.comparablePrice;
  next.updatedAt = payload.updatedAt;

  return next;
}

function withChecklist(
  session: ShoppingSession,
  entryId: string,
  change: (entry: ChecklistItem) => ChecklistItem,
): ShoppingSession {
  return {
    ...session,
    checklist: session.checklist?.map((entry) =>
      entry.id === entryId ? change(entry) : entry,
    ),
  };
}

function setStatus(
  session: ShoppingSession,
  entryId: string,
  status: ChecklistStatus,
): ShoppingSession {
  return withChecklist(session, entryId, (entry) => ({ ...entry, status }));
}

/**
 * Pure: neither the snapshot nor the operations are touched, so the result can
 * be recomputed whenever the outbox changes. Operations arrive oldest first
 * and are applied in that order, so a later one sees what an earlier one made.
 */
/**
 * A refusal outweighs any later pending change to the same id: an edit queued
 * after a refused creation will be refused too, so showing it as on its way
 * would hide the one the shopper has to deal with.
 */
function markId(
  marks: Record<string, PendingMark>,
  id: string,
  mark: PendingMark,
): void {
  if (marks[id] !== 'notSynced') marks[id] = mark;
}

export function applyPendingOperations(
  snapshot: ShoppingSession | null,
  operations: OutboxOperation[],
  factors: UnitFactorLookup,
): SessionOverlay {
  let session = snapshot;
  let baseSummary: CartSummary | undefined = snapshot?.summary;
  const items: Record<string, PendingMark> = {};
  const checklist: Record<string, PendingMark> = {};
  let budget: PendingMark | undefined;
  let changed = false;

  for (const raw of operations) {
    const operation = asShoppingOperation(raw);
    const mark: PendingMark =
      operation.state === 'PENDING' ? 'pending' : 'notSynced';

    if (operation.type === 'START_SESSION') {
      const { sessionId } = operation.payload;

      if (session?.id === sessionId) continue;
      // The server's open trip wins; the sender meets a 409 for this one.
      if (session && session.status === 'ACTIVE') continue;

      session = buildSession(operation.payload);
      baseSummary = EMPTY_SUMMARY;
      changed = true;
      continue;
    }

    // An operation of another trip says nothing about the one on screen.
    if (!session || operation.payload.sessionId !== session.id) continue;

    switch (operation.type) {
      case 'ADD_ITEM': {
        const { item } = operation.payload;

        if (session.items.some((line) => line.id === item.id)) break;

        const resolved = resolveChecklist(
          session.checklist,
          operation.payload.checklist,
        );
        // The API refuses the whole line when its entry is skipped
        // (CHECKLIST_ITEM_SKIPPED), and the sender then sends it unlinked, so
        // it is shown unlinked too.
        const entry = resolved?.status === 'SKIPPED' ? undefined : resolved;
        const line = buildItem(operation.payload, entry, factors);

        session = { ...session, items: [...session.items, line] };

        // Adding a line does not check the entry off; only the link is kept.
        if (entry) {
          session = withChecklist(session, entry.id, (current) => ({
            ...current,
            activeCartItemIds: [...current.activeCartItemIds, line.id],
          }));
        }

        markId(items, line.id, mark);
        changed = true;
        break;
      }
      case 'UPDATE_ITEM': {
        const { itemId } = operation.payload;
        const current = session.items.find((line) => line.id === itemId);

        if (!current) break;

        const next = patchItem(current, operation.payload, factors);

        session = {
          ...session,
          items: session.items.map((line) => (line === current ? next : line)),
        };
        markId(items, itemId, mark);
        changed = true;
        break;
      }
      case 'REMOVE_ITEM': {
        const { itemId } = operation.payload;

        if (!session.items.some((line) => line.id === itemId)) break;

        session = {
          ...session,
          items: session.items.filter((line) => line.id !== itemId),
        };

        if (session.checklist) {
          session.checklist = session.checklist.map((entry) => ({
            ...entry,
            activeCartItemIds: entry.activeCartItemIds.filter(
              (id) => id !== itemId,
            ),
          }));
        }
        markId(items, itemId, mark);
        changed = true;
        break;
      }
      case 'CHECKLIST': {
        const entry = resolveChecklist(
          session.checklist,
          operation.payload.checklist,
        );

        if (!entry) break;

        // The API refuses to skip an entry with lines still in the cart
        // (CHECKLIST_ITEM_HAS_ACTIVE_CART_ITEMS), so the change is not shown,
        // only flagged as one that will not go through.
        if (
          operation.payload.status === 'SKIPPED' &&
          entry.activeCartItemIds.length > 0
        ) {
          markId(checklist, entry.id, 'notSynced');
          changed = true;
          break;
        }

        session = setStatus(session, entry.id, operation.payload.status);
        markId(checklist, entry.id, mark);
        changed = true;
        break;
      }
      case 'BUDGET': {
        const { budgetAmount, ...rest } = session;
        const next = operation.payload.budgetAmount;

        void budgetAmount;
        session = next === null ? rest : { ...rest, budgetAmount: next };
        budget = mark;
        changed = true;
        break;
      }
    }
  }

  if (!changed || !session) {
    return { session, items, checklist, budget, totalsExact: true, changed };
  }

  const known = session.items
    .map((line) => line.lineTotal)
    .filter((total) => total !== UNKNOWN_TOTAL);
  const summary = summarizeCart(session.budgetAmount, known);
  const allPriced = known.length === session.items.length;

  if (summary) {
    session = {
      ...session,
      summary: { ...summary, itemCount: session.items.length },
    };
  } else {
    // A budget the device cannot read: keep what the server last said.
    session = {
      ...session,
      summary: {
        ...(baseSummary ?? EMPTY_SUMMARY),
        itemCount: session.items.length,
      },
    };
  }

  return {
    session,
    items,
    checklist,
    budget,
    totalsExact: allPriced && summary !== null,
    changed,
  };
}
