import { api } from '@/services/http/api';
import type { Quantity } from '@/services/domains/catalog';

export type ShoppingSessionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

/** How a line's identity (name, brand, contents) was filled in. */
export type EntryMethod =
  | 'MANUAL'
  | 'BARCODE'
  | 'CATALOG_SEARCH'
  | 'HISTORY'
  | 'SHELF_LABEL'
  | 'PRODUCE_SIGN';

/** How a line's price was filled in: typed, or read from a label or sign. */
export type CartPriceSource = 'MANUAL' | 'SHELF_LABEL' | 'PRODUCE_SIGN';

/** Price per kilo or litre, when the server can derive one. */
export type ComparablePrice = { amount: string; unit: string };

export type CartItemSource = {
  code?: string;
  displayName?: string;
  licenseName?: string;
  licenseUrl?: string;
  attributionUrl?: string;
};

/**
 * A line the shopper selected. The server owns `lineTotal` and
 * `comparablePrice`; the screen displays them rather than recomputing, so what
 * it shows always matches what the cart is worth.
 */
export type CartItem = {
  id: string;
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  quantity: string;
  unit: string;
  priceAmount: string;
  priceUnit?: string;
  /** Absent from an API that predates them. */
  entryMethod?: EntryMethod;
  priceSource?: CartPriceSource;
  lineTotal: string;
  comparablePrice?: ComparablePrice;
  source?: CartItemSource;
  contributedByShoppers?: boolean;
  addedAt: string;
  updatedAt: string;
};

/**
 * Totals the server calculates from the active lines. `remainingAmount` is
 * absent without a budget and negative once the cart passes it.
 */
export type CartSummary = {
  itemCount: number;
  totalAmount: string;
  remainingAmount?: string;
  budgetUsedPercent?: number;
  overBudget: boolean;
};

export type ShoppingSession = {
  id: string;
  status: ShoppingSessionStatus;
  currency: string;
  budgetAmount?: string;
  startedAt: string;
  completedAt?: string;
  items: CartItem[];
  summary: CartSummary;
};

export type AddCartItemInput = {
  /** Set when the catalog resolved the presentation. */
  skuId?: string;
  /** Preserved from the scan even when the catalog did not know the code. */
  barcode?: string;
  name?: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  quantity: string;
  unit: string;
  priceAmount: string;
  priceUnit?: string;
  /**
   * Required here, although the API defaults both to MANUAL, so that no way
   * into the basket can forget to say how it filled the line in.
   */
  entryMethod: EntryMethod;
  priceSource: CartPriceSource;
};

/**
 * Absent fields stay unchanged, which is how the API defines the patch. A new
 * price without `priceSource` is recorded as the shopper's correction.
 */
export type UpdateCartItemInput = Partial<
  Pick<
    AddCartItemInput,
    | 'name'
    | 'brand'
    | 'variant'
    | 'packageContent'
    | 'quantity'
    | 'unit'
    | 'priceAmount'
    | 'priceUnit'
    | 'priceSource'
  >
>;

/** The session in progress, or null when the shopper has none. */
export async function getActiveSession(): Promise<ShoppingSession | null> {
  const { data } = await api.get<ShoppingSession | null>(
    '/api/shopping-sessions/active',
  );

  return data ?? null;
}

export type StartSessionInput = {
  budgetAmount?: string;
  /** Copies the list into the trip's checklist, which the API snapshots. */
  shoppingListId?: string;
};

/** Answers 409 ACTIVE_SHOPPING_SESSION_EXISTS when a trip is already open. */
export async function startSession(
  input: StartSessionInput = {},
): Promise<ShoppingSession> {
  const { data } = await api.post<ShoppingSession>(
    '/api/shopping-sessions',
    input,
  );

  return data;
}

/** `null` removes the budget; an absent value leaves it unchanged. */
export async function updateBudget(
  sessionId: string,
  budgetAmount: string | null,
): Promise<ShoppingSession> {
  const { data } = await api.patch<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}`,
    { budgetAmount },
  );

  return data;
}

/**
 * Every cart change answers with the whole session, recalculated, rather than
 * the line that changed: the totals are the server's to compute, and a line
 * alone could not carry them.
 */
export async function addCartItem(
  sessionId: string,
  input: AddCartItemInput,
): Promise<ShoppingSession> {
  const { data } = await api.post<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}/cart-items`,
    input,
  );

  return data;
}

export async function updateCartItem(
  sessionId: string,
  itemId: string,
  input: UpdateCartItemInput,
): Promise<ShoppingSession> {
  const { data } = await api.patch<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}/cart-items/${itemId}`,
    input,
  );

  return data;
}

/**
 * The purchase a finished session became. Every figure is the server's, so the
 * completion screen shows them as they come. `remainingAmount` is the budget
 * minus the total: null without a budget and negative once the cart passed it.
 */
export type PurchaseResponse = {
  id: string;
  sessionId: string;
  completedAt: string;
  currency: string;
  budgetAmount: string | null;
  totalAmount: string;
  remainingAmount: string | null;
  /** How many cart lines the purchase holds, as the server counts them. */
  lineCount: number;
};

/** Conflicts the completion answers with, each one needing its own copy. */
export type CompleteSessionConflict =
  'EMPTY_CART' | 'SHOPPING_SESSION_NOT_ACTIVE' | 'CATALOG_ITEM_UNAVAILABLE';

/**
 * Records the purchase. A session already finished answers 200 with the same
 * purchase instead of 201, so retrying after a lost response never doubles it.
 */
export async function completeSession(
  sessionId: string,
): Promise<PurchaseResponse> {
  const { data } = await api.post<PurchaseResponse>(
    `/api/shopping-sessions/${sessionId}/complete`,
  );

  return data;
}

export async function removeCartItem(
  sessionId: string,
  itemId: string,
): Promise<void> {
  await api.delete(`/api/shopping-sessions/${sessionId}/cart-items/${itemId}`);
}
