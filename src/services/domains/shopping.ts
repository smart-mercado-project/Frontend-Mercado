import { api } from '@/services/http/api';
import type { Quantity } from '@/services/domains/catalog';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';

export type ShoppingSessionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

/** How a line's identity (name, brand, contents) was filled in. */
export type EntryMethod =
  | 'MANUAL'
  | 'BARCODE'
  | 'CATALOG_SEARCH'
  | 'HISTORY'
  | 'SHELF_LABEL'
  | 'PRODUCE_SIGN'
  | 'PRODUCE_LIST'
  | 'PRODUCE_CAMERA';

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
  /** The checklist entry this line was bought for, if any. */
  sessionListItemId?: string;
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
  /** The produce item a line without a SKU is named after. */
  produce?: { slug: string; name: string; species: string };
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

export type ChecklistStatus = 'PENDING' | 'CHECKED' | 'SKIPPED';

/**
 * One planned item of the list the purchase started from, copied when it
 * started. Its status is the shopper's own: adding a line for it does not
 * check it.
 */
export type ChecklistItem = {
  id: string;
  sourceListItemId?: string;
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  plannedQuantity: string;
  plannedUnit: string;
  status: ChecklistStatus;
  /** Cart lines bought for it that are still in the cart. */
  activeCartItemIds: string[];
};

export type ShoppingSession = {
  id: string;
  status: ShoppingSessionStatus;
  currency: string;
  budgetAmount?: string;
  startedAt: string;
  completedAt?: string;
  items: CartItem[];
  /** The list the purchase started from, and its checklist; absent without one. */
  shoppingListId?: string;
  shoppingListName?: string;
  checklist?: ChecklistItem[];
  summary: CartSummary;
};

export type AddCartItemInput = {
  /** Made on the device; the idempotency key the API accepts from Backend-Mercado #41. */
  id?: string;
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
  /** The checklist entry the line is bought for. */
  sessionListItemId?: string;
  /**
   * The produce item a line without a SKU names; the server names the line
   * after it when `name` is absent and keeps its category in history.
   */
  produceSlug?: string;
  /**
   * What the produce model answered for the photo behind a line added from a
   * camera reading. Without `produceSlug`, it records a rejected suggestion.
   */
  captureFeedback?: CaptureFeedback;
};

/** The produce model's top answer for a photo; stored without the shopper. */
export type CaptureFeedback = {
  modelVersion: string;
  suggestedLabel: string;
  /** From 0 to 1, as a decimal string with four places. */
  confidence: string;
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

/**
 * The session in progress, or null when the shopper has none. The API says
 * "none" with a 404 that names it, which is an answer, not a failure: every
 * other error still reaches the caller.
 */
export async function getActiveSession(): Promise<ShoppingSession | null> {
  try {
    const { data } = await api.get<ShoppingSession | null>(
      '/api/shopping-sessions/active',
    );

    return data ?? null;
  } catch (error) {
    if (requestErrorCode(error) === 'NO_ACTIVE_SHOPPING_SESSION') return null;

    throw error;
  }
}

export type StartSessionInput = {
  /** Made on the device; the idempotency key the API accepts from Backend-Mercado #41. */
  id?: string;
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

/**
 * Replaces a line with the product the shopper chose in a comparison. The
 * replacement is a line like any other (catalog, barcode or typed); the API
 * keeps the original as replaced and answers with the whole session.
 */
export async function substituteCartItem(
  sessionId: string,
  itemId: string,
  replacement: AddCartItemInput,
): Promise<ShoppingSession> {
  const { data } = await api.post<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}/cart-items/${itemId}/substitutions`,
    { replacement },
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
  budgetResult?: BudgetResult;
  shoppingListId?: string;
  shoppingListName?: string;
  lines?: PurchaseLine[];
  checklist?: PurchaseChecklistItem[];
};

export type BudgetResult = {
  status: 'WITHIN_BUDGET' | 'OVER_BUDGET';
  overBudget: boolean;
  amount: string;
};

export type PurchaseLine = {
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
  lineTotal: string;
  categoryName?: string;
  categoryPath?: string;
};

export type PurchaseChecklistItem = {
  id: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  plannedQuantity: string;
  plannedUnit: string;
  position: number;
  status: ChecklistStatus;
  purchasedLineIds: string[];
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

/**
 * Gives up on the trip: the session closes and nothing joins the history. The
 * cart is not recorded anywhere, so the caller asks before doing it.
 */
export async function cancelSession(sessionId: string): Promise<void> {
  await api.post(`/api/shopping-sessions/${sessionId}/cancel`);
}

/** The latest purchases, most recent first and without their lines. */
export async function listRecentPurchases(
  size: number,
): Promise<PurchaseResponse[]> {
  const { data } = await api.get<{ items: PurchaseResponse[] }>(
    '/api/purchases',
    { params: { page: 0, size } },
  );

  return data.items;
}

/**
 * Marks a planned item as picked up, skipped, or pending again. Skipping is
 * refused while the cart holds a line bought for it.
 */
export async function updateChecklistStatus(
  sessionId: string,
  itemId: string,
  status: ChecklistStatus,
): Promise<ShoppingSession> {
  const { data } = await api.patch<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}/checklist-items/${itemId}`,
    { status },
  );

  return data;
}

export async function removeCartItem(
  sessionId: string,
  itemId: string,
): Promise<void> {
  await api.delete(`/api/shopping-sessions/${sessionId}/cart-items/${itemId}`);
}
