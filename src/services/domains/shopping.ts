import { api } from '@/services/http/api';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';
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
/**
 * The trip in progress, or null when there is none.
 *
 * Not shopping is not a failure, but the API says so with a 404: the route
 * answers NO_ACTIVE_SHOPPING_SESSION rather than an empty body. Letting that
 * reach the screens turned an ordinary empty state into 'something went
 * wrong' on Home and in the cart.
 */
export async function getActiveSession(): Promise<ShoppingSession | null> {
  try {
    const { data } = await api.get<ShoppingSession | null>(
      '/api/shopping-sessions/active',
    );

    return data ?? null;
  } catch (error) {
    const classified = classifyRequestError(error);
    const notShopping =
      classified.kind === 'http' &&
      classified.status === 404 &&
      requestErrorCode(error) === 'NO_ACTIVE_SHOPPING_SESSION';

    if (notShopping) return null;

    throw error;
  }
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

export async function removeCartItem(
  sessionId: string,
  itemId: string,
): Promise<void> {
  await api.delete(`/api/shopping-sessions/${sessionId}/cart-items/${itemId}`);
}
