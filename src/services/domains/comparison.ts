import type { Quantity } from '@/services/domains/catalog';
import { api } from '@/services/http/api';
import type {
  CartItem,
  ComparablePrice,
  ShoppingSession,
} from '@/services/domains/shopping';
import { entryMethodFor } from '@/utils/capture/itemOrigin';

/**
 * MOCKED: the catalog exposes only `/lookup` and `/skus`; the normalized
 * N-product comparison is Backend-Mercado's open issue. Replacing the mock
 * means rewriting `listAlternatives` alone — the substitution below already
 * runs against the live API.
 *
 * Proposed shape for the missing endpoint:
 *   GET /api/catalog/comparisons?skuId=…&name=… → { items: Alternative[] }
 */
const MOCKED_ALTERNATIVES = true;
/** Flip while developing to exercise the states the story requires. */
const MOCK_SCENARIO: 'alternatives' | 'empty' | 'error' = 'alternatives';
const MOCK_DELAY_MS = 600;

/** A shelf price as it was seen, which is never a claim about stock today. */
export type PriceObservation = {
  amount: string;
  /** When this price was observed, so the shopper can judge how stale it is. */
  observedAt: string;
};

/**
 * One option the shopper could take instead of the line in the basket. The
 * comparable price is the normalized one (per kilo or litre), which is the
 * only honest way to rank packages of different sizes.
 */
export type ComparisonAlternative = {
  id: string;
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  /** Unit the replacement line is measured in, mirroring the basket line. */
  unit: string;
  price: PriceObservation;
  comparablePrice?: ComparablePrice;
  /**
   * Against the basket line, normalized. Negative is a saving. Absent when
   * either side has no comparable price, since then there is nothing to
   * compare honestly.
   */
  comparableDifference?: { amount: string; percent: number };
};

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

const money = (value: number) => value.toFixed(2);

/**
 * Builds options around the line so the mock reacts to whatever is in the
 * basket, instead of always answering with the same coffee.
 */
function mockAlternatives(item: CartItem): ComparisonAlternative[] {
  const basePrice = Number(item.priceAmount);
  const baseComparable = item.comparablePrice
    ? Number(item.comparablePrice.amount)
    : null;
  const comparableUnit = item.comparablePrice?.unit ?? 'kg';
  const baseQuantity = item.packageContent
    ? Number(item.packageContent.quantity)
    : null;

  /**
   * Package size and price move together, so the rate an option implies is
   * the same whether it is read from `comparablePrice` or recomputed from the
   * price and the contents the shopper sees on screen.
   */
  const drafts = [
    { label: 'Embalagem maior', packageFactor: 2, priceFactor: 1.78, days: 1 },
    { label: 'Marca própria', packageFactor: 1, priceFactor: 0.82, days: 3 },
    {
      label: 'Embalagem menor',
      packageFactor: 0.5,
      priceFactor: 0.61,
      days: 9,
    },
  ];

  return drafts.map((draft, index) => {
    const comparable =
      baseComparable === null
        ? null
        : (baseComparable * draft.priceFactor) / draft.packageFactor;

    return {
      id: `mock-alt-${index + 1}`,
      skuId: undefined,
      name: item.name,
      brand: draft.label,
      variant: item.variant,
      packageContent:
        item.packageContent && baseQuantity !== null
          ? {
              ...item.packageContent,
              quantity: (baseQuantity * draft.packageFactor).toFixed(6),
            }
          : item.packageContent,
      unit: item.unit,
      price: {
        amount: money(basePrice * draft.priceFactor),
        observedAt: daysAgo(draft.days),
      },
      comparablePrice:
        comparable === null
          ? undefined
          : { amount: money(comparable), unit: comparableUnit },
      comparableDifference:
        comparable === null || baseComparable === null
          ? undefined
          : {
              amount: money(comparable - baseComparable),
              percent: Math.round(
                ((comparable - baseComparable) / baseComparable) * 100,
              ),
            },
    };
  });
}

/** The options worth considering for a line, ranked cheapest first. */
export async function listAlternatives(
  item: CartItem,
): Promise<ComparisonAlternative[]> {
  if (MOCKED_ALTERNATIVES) {
    await delay(MOCK_DELAY_MS);

    if (MOCK_SCENARIO === 'error') {
      throw new Error('Comparação indisponível.');
    }

    if (MOCK_SCENARIO === 'empty') return [];

    return mockAlternatives(item).sort(
      (left, right) => Number(left.price.amount) - Number(right.price.amount),
    );
  }

  throw new Error('Comparação de produtos não suportada.');
}

/**
 * Replaces the line with the chosen option, keeping how much the shopper is
 * buying: only the product changes, never the amount.
 *
 * The API answers with the whole session, so the totals it returns are the
 * ones to show — the screen never recomputes them.
 */
export async function substituteCartItem(
  sessionId: string,
  item: CartItem,
  alternative: ComparisonAlternative,
): Promise<ShoppingSession> {
  const { data } = await api.post<ShoppingSession>(
    `/api/shopping-sessions/${sessionId}/cart-items/${item.id}/substitutions`,
    {
      replacement: {
        skuId: alternative.skuId,
        name: alternative.name,
        brand: alternative.brand,
        variant: alternative.variant,
        packageContent: alternative.packageContent,
        quantity: item.quantity,
        unit: alternative.unit,
        priceAmount: alternative.price.amount,
        priceUnit: alternative.unit,
        // A swap is the shopper's choice and price, not a reading.
        entryMethod: entryMethodFor('substitution'),
        priceSource: 'MANUAL',
      },
    },
  );

  return data;
}
