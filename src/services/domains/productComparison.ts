import type { Quantity } from '@/services/domains/catalog';
import { api } from '@/services/http/api';

/**
 * The comparison the API performs is arithmetic on prices the shopper has
 * seen, not a recommendation: it takes the products named in the request,
 * converts each to one unit, and reports what each costs by that measure.
 *
 * Nothing here suggests what to compare. The caller decides that.
 */

/** Why a product can or cannot take part in the comparison. */
export type ComparisonStatus =
  'COMPARABLE' | 'MISSING_OBSERVATION' | 'INCOMPATIBLE_UNIT';

/** A price as the shopper recorded it, with the basis it was quoted on. */
export type ObservedPrice = {
  amount: string;
  basisQuantity: string;
  unit: string;
  observedAt: string;
};

/** The same price carried to the comparison unit, which is what ranks. */
export type NormalizedPrice = { amount: string; unit: string };

export type ComparisonItem = {
  skuId: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  /** The product the others are measured against. */
  reference: boolean;
  status: ComparisonStatus;
  /** Says what is missing when the status is not COMPARABLE. */
  message?: string;
  observedPrice?: ObservedPrice;
  normalizedPrice?: NormalizedPrice;
  /** Signed, against the reference: negative is cheaper. */
  differenceAmount?: string;
  /** The same figure as a saving, floored at zero. */
  savingsAmount?: string;
};

export type ComparisonResult = {
  comparisonGroupId?: string;
  comparisonGroupName?: string;
  /** The unit everything was carried to, such as KG. */
  comparisonUnit?: string;
  referenceSkuId?: string;
  referenceNormalizedPrice?: NormalizedPrice;
  items: ComparisonItem[];
};

export type CompareProductsInput = {
  skuIds: string[];
  /** Which of them to measure the others against; the first one by default. */
  referenceSkuId?: string;
  comparisonGroupId?: string;
  /** Overrides the unit inferred from the reference product. */
  comparisonUnit?: string;
};

/** A basis a comparison can be made on, such as price per kilogram. */
export type ComparisonGroup = { id: string; name: string; unit: string };

export async function compareProducts(
  input: CompareProductsInput,
): Promise<ComparisonResult> {
  const { data } = await api.post<ComparisonResult>('/api/comparisons', input);

  return data;
}

export async function listComparisonGroups(): Promise<ComparisonGroup[]> {
  const { data } = await api.get<{ items: ComparisonGroup[] }>(
    '/api/comparison-groups',
  );

  return data.items;
}

export type PriceObservation = {
  id: string;
  skuId: string;
  amount: string;
  basisQuantity: string;
  unit: string;
  observedAt: string;
  source: string;
};

export type RecordPriceObservationInput = {
  skuId: string;
  amount: string;
  /** How much the price covers; one package unless said otherwise. */
  basisQuantity?: string;
  unit?: string;
  observedAt?: string;
};

/**
 * A price the shopper saw on a shelf, kept privately. Completing a purchase
 * records these too, so a shopper who finishes trips builds the history a
 * comparison reads from without ever typing one by hand.
 */
export async function recordPriceObservation(
  input: RecordPriceObservationInput,
): Promise<PriceObservation> {
  const { data } = await api.post<PriceObservation>(
    '/api/price-observations',
    input,
  );

  return data;
}

export async function listPriceObservations(
  skuId?: string,
): Promise<PriceObservation[]> {
  const { data } = await api.get<{ items: PriceObservation[] }>(
    '/api/price-observations',
    { params: skuId ? { skuId } : undefined },
  );

  return data.items;
}
