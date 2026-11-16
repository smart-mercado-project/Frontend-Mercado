import { api } from '@/services/http/api';

/** A shelf price the shopper saw, for a catalog product, kept privately. */
export type PriceObservationInput = {
  skuId: string;
  amount: string;
  /** The unit the price is per; the API takes one package when absent. */
  unit?: string;
};

/**
 * Records the prices seen while comparing, the ones not taken included, so
 * the next comparison of the same products can suggest them. All or none.
 */
export async function recordPriceObservations(
  items: PriceObservationInput[],
): Promise<void> {
  if (items.length === 0) return;

  await api.post('/api/price-observations/batch', { items });
}
