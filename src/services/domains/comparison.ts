import { searchSkus, type Quantity } from '@/services/domains/catalog';
import {
  compareProducts,
  type ComparisonItem,
  type NormalizedPrice,
} from '@/services/domains/productComparison';
import { UNIT_CODES } from '@/services/domains/referenceData';
import { api } from '@/services/http/api';
import type {
  CartItem,
  ComparablePrice,
  ShoppingSession,
} from '@/services/domains/shopping';
import { entryMethodFor } from '@/utils/capture/itemOrigin';

/**
 * The API compares the products it is told to compare: it never proposes
 * them. Candidates are found here, by searching the catalog for the line's
 * own words, and the API then puts every one of them on the same measure.
 *
 * That search is a guess at what counts as an alternative, so the list is
 * kept short and the shopper can tell what each option is before choosing.
 */
const CANDIDATE_LIMIT = 5;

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
  /** Absent until this shopper has seen a price for it. */
  price?: PriceObservation;
  comparablePrice?: ComparablePrice;
  /**
   * Against the basket line, normalized. Negative is a saving. Absent when
   * either side has no comparable price, since then there is nothing to
   * compare honestly.
   */
  comparableDifference?: { amount: string; percent: number };
};

/**
 * The one word worth searching on.
 *
 * Catalog search demands that every word match, so the more of the line's
 * name is used, the more surely it finds that line and nothing else: 'Arroz
 * Integral Camil' returns the Camil, and comparing a product against itself
 * is no comparison. The first word is the widest honest guess at what kind
 * of thing this is, and the kind is what has alternatives.
 *
 * It is a guess, and it misses when the name leads with a brand. A real
 * answer needs the backend to expose the comparison group a product already
 * belongs to; until then a thin result shows as no alternatives, which is
 * better than a wrong one.
 */
function searchTerm(item: CartItem): string {
  const first = item.name
    .trim()
    .split(/\s+/)
    .find((word) => word.length >= 3);

  return first ?? '';
}

function toAlternative(
  entry: ComparisonItem,
  reference: NormalizedPrice | undefined,
): ComparisonAlternative {
  const normalized = entry.normalizedPrice;
  const base = reference ? Number(reference.amount) : null;
  const mine = normalized ? Number(normalized.amount) : null;

  return {
    id: entry.skuId,
    skuId: entry.skuId,
    name: entry.name,
    brand: entry.brand,
    variant: entry.variant,
    packageContent: entry.packageContent,
    unit: UNIT_CODES.package,
    price: entry.observedPrice
      ? {
          amount: entry.observedPrice.amount,
          observedAt: entry.observedPrice.observedAt,
        }
      : undefined,
    comparablePrice: normalized
      ? { amount: normalized.amount, unit: normalized.unit }
      : undefined,
    comparableDifference:
      base === null || mine === null || base === 0
        ? undefined
        : {
            amount: (mine - base).toFixed(2),
            percent: Math.round(((mine - base) / base) * 100),
          },
  };
}

/**
 * The options worth considering for a line, cheapest by measure first.
 *
 * Products this shopper has never priced come last rather than not at all:
 * the price is on the shelf in front of them, and the screen lets them type
 * it. Dropping those would hide half the aisle.
 */
export async function listAlternatives(
  item: CartItem,
): Promise<ComparisonAlternative[]> {
  const term = searchTerm(item);

  if (!term) return [];

  const found = await searchSkus(term);
  const candidates = found
    .filter((sku) => sku.id !== item.skuId)
    .slice(0, CANDIDATE_LIMIT)
    .map((sku) => sku.id);

  if (candidates.length === 0) return [];

  const skuIds = item.skuId ? [item.skuId, ...candidates] : candidates;
  const comparison = await compareProducts({
    skuIds,
    referenceSkuId: item.skuId,
  });

  const reference = comparison.referenceNormalizedPrice;
  const options = comparison.items
    .filter((entry) => !entry.reference && entry.status !== 'INCOMPATIBLE_UNIT')
    .map((entry) => toAlternative(entry, reference));

  return options.sort((left, right) => {
    const leftPrice = left.comparablePrice
      ? Number(left.comparablePrice.amount)
      : Number.POSITIVE_INFINITY;
    const rightPrice = right.comparablePrice
      ? Number(right.comparablePrice.amount)
      : Number.POSITIVE_INFINITY;

    return leftPrice - rightPrice;
  });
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
  priceAmount: string,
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
        priceAmount,
        priceUnit: alternative.unit,
        // A swap is the shopper's choice and price, not a reading.
        entryMethod: entryMethodFor('substitution'),
        priceSource: 'MANUAL',
      },
    },
  );

  return data;
}
