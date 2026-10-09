import { api } from '@/services/http/api';
import { UNIT_IDS } from '@/services/domains/referenceData';

/**
 * MOCKED: Backend-Mercado has no shopping endpoint yet. Only
 * /api/authentication/* exists on its `dev` branch, read 2026-10-08.
 *
 * The paths below are proposals following that branch's /api/<resource>
 * convention; they have not been agreed with the backend. The shapes are not
 * proposals: they mirror docs/database/domains/planning-and-shopping.md and
 * V4__create_shopping_model.sql.
 */
const MOCKED = true;
const MOCK_DELAY_MS = 500;

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export type ShoppingSession = {
  id: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  budgetAmount: string | null;
  currency: string;
  startedAt: string;
};

export type CartItemStatus = 'ACTIVE' | 'REPLACED' | 'REMOVED';

/**
 * A line the shopper selected. The snapshots keep what they saw, so a later
 * catalog change cannot rewrite this trip.
 *
 * Price is a triple, not a scalar: `priceAmount` applies to
 * `priceBasisQuantity` of `priceBasisUnitId`. 13.90 per PACKAGE and 6.99 per KG
 * are both expressible, and only the basis says which.
 */
export type CartItem = {
  id: string;
  shoppingSessionId: string;
  /** Absent for a manual item the catalog could not identify. */
  skuId: string | null;
  nameSnapshot: string;
  brandSnapshot: string | null;
  variantSnapshot: string | null;
  packageQuantitySnapshot: string | null;
  packageUnitIdSnapshot: string | null;
  quantity: string;
  quantityUnitId: string;
  priceAmount: string;
  priceBasisQuantity: string;
  priceBasisUnitId: string;
  status: CartItemStatus;
  addedAt: string;
  /** Concurrency marker; send it back on an update to detect a conflict. */
  version: number;
};

export type AddCartItemInput = {
  skuId: string | null;
  nameSnapshot: string;
  brandSnapshot: string | null;
  variantSnapshot: string | null;
  packageQuantitySnapshot: string | null;
  packageUnitIdSnapshot: string | null;
  quantity: string;
  quantityUnitId: string;
  priceAmount: string;
  priceBasisQuantity: string;
  priceBasisUnitId: string;
};

/** The shopper's session in progress, which the cart lines belong to. */
export async function getActiveSession(): Promise<ShoppingSession | null> {
  if (MOCKED) {
    await delay(MOCK_DELAY_MS);

    return MOCK_SESSION;
  }

  const { data } = await api.get<ShoppingSession | null>(
    '/api/shopping-sessions/active',
  );

  return data;
}

export async function addCartItem(
  sessionId: string,
  input: AddCartItemInput,
): Promise<CartItem> {
  if (MOCKED) {
    await delay(MOCK_DELAY_MS);

    return {
      ...input,
      id: `mock-${Date.now()}`,
      shoppingSessionId: sessionId,
      status: 'ACTIVE',
      addedAt: new Date().toISOString(),
      version: 0,
    };
  }

  const { data } = await api.post<CartItem>(
    `/api/shopping-sessions/${sessionId}/cart-items`,
    input,
  );

  return data;
}

const MOCK_SESSION: ShoppingSession = {
  id: '40000000-0000-0000-0000-000000000001',
  status: 'ACTIVE',
  budgetAmount: '400.00',
  currency: 'BRL',
  startedAt: new Date().toISOString(),
};

/** Price basis for a fixed package, which is what a shelf tag states. */
export const PACKAGE_PRICE_BASIS = {
  priceBasisQuantity: '1',
  priceBasisUnitId: UNIT_IDS.package,
} as const;
