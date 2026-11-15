import type {
  AddCartItemInput,
  ChecklistStatus,
  UpdateCartItemInput,
} from '@/services/domains/shopping';
import type { ShoppingList } from '@/services/domains/shoppingLists';
import type {
  OutboxOperation,
  OutboxOperationType,
} from '@/services/offline/outboxTypes';

/**
 * Points at a checklist entry whether or not the server has numbered it yet.
 * The API gives checklist entries their IDs when the trip starts, so a trip
 * started on the device only knows which list entry each one came from; the
 * sender looks the server's ID up once the session exists there.
 */
export type ChecklistRef =
  { checklistItemId: string } | { sourceListItemId: string };

export type StartSessionPayload = {
  /** Made on the device; the API treats it as the idempotency key. */
  sessionId: string;
  budgetAmount?: string;
  shoppingListId?: string;
  /** The list as the device has it, to show the checklist before the server copies it. */
  list?: ShoppingList;
  /** The caller's last known currency, shown until the server answers. */
  currency: string;
  /** ISO 8601. */
  startedAt: string;
};

export type AddItemPayload = {
  sessionId: string;
  /** `id` is made on the device, so later edits already use the final one. */
  item: Omit<AddCartItemInput, 'sessionListItemId'> & { id: string };
  checklist?: ChecklistRef;
  /** ISO 8601. */
  addedAt: string;
};

export type UpdateItemPayload = {
  sessionId: string;
  itemId: string;
  patch: UpdateCartItemInput;
  /** ISO 8601. */
  updatedAt: string;
};

export type RemoveItemPayload = { sessionId: string; itemId: string };

export type ChecklistPayload = {
  sessionId: string;
  checklist: ChecklistRef;
  status: ChecklistStatus;
};

/** `null` removes the budget. */
export type BudgetPayload = { sessionId: string; budgetAmount: string | null };

export type ShoppingOperationPayloads = {
  START_SESSION: StartSessionPayload;
  ADD_ITEM: AddItemPayload;
  UPDATE_ITEM: UpdateItemPayload;
  REMOVE_ITEM: RemoveItemPayload;
  CHECKLIST: ChecklistPayload;
  BUDGET: BudgetPayload;
};

/** An outbox operation read with the payload its type carries. */
export type ShoppingOperation = {
  [T in OutboxOperationType]: Omit<OutboxOperation, 'type' | 'payload'> & {
    type: T;
    payload: ShoppingOperationPayloads[T];
  };
}[OutboxOperationType];

/**
 * Every payload in the outbox was written through these types, so reading one
 * back is a cast, kept in one place.
 */
export function asShoppingOperation(
  operation: OutboxOperation,
): ShoppingOperation {
  return operation as unknown as ShoppingOperation;
}
