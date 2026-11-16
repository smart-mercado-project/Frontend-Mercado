import type { AddPath } from '@/utils/capture/itemOrigin';
import { parseDecimalInput } from '@/utils/format/number';
import { getUnitPrice } from '@/utils/pricing/unitPrice';

/**
 * One product the shopper put in a comparison. Everything the shopper may
 * correct is kept as typed text, as in the item form; nothing here is a
 * catalog claim about today's price.
 */
export type CompareEntry = {
  id: string;
  skuId?: string;
  /** Only to send with the line if this one is taken; never shown. */
  barcode?: string;
  produceSlug?: string;
  name: string;
  brand?: string;
  variant?: string;
  /** The package price, '13,90'. */
  price: string;
  /** How much the package holds, '500'. */
  packageQuantity: string;
  /** The unit of the contents, 'G'; empty when unknown. */
  packageUnit: string;
  /**
   * A price already given per a measure, such as produce at R$ 7,50 the kilo:
   * the rate is the price itself, and there are no contents.
   */
  priceUnit?: string;
  /** The price a label or sign said, as the API sends it ('13.90'). */
  readAmount?: string;
  /**
   * The catalog's contents when the product came from it (see `packageKey`),
   * to tell a correction made at the shelf.
   */
  catalogPackage?: string;
  /** The price came from history: a suggestion, until it is confirmed. */
  priceHint?: { observedAt: string; daysAgo: number };
  origin: AddPath;
  /** The cart line the comparison was opened for. */
  inCart?: boolean;
  /** Edited by the shopper: a reading that lands late no longer writes it. */
  touched?: boolean;
};

export type Missing = 'name' | 'price' | 'content';

export type RankedEntry = {
  entry: CompareEntry;
  /** Price of one comparison unit, unrounded. */
  rate: number;
  unitSymbol: string;
  /** Rounded percentage above the cheapest; 0 for the cheapest itself. */
  abovePercent: number;
};

export type Ranking = {
  /** The measure the ranking is in: the one of the first complete product. */
  unitSymbol: string | null;
  ranked: RankedEntry[];
  /** Complete, but in another measure: they cannot be ranked against these. */
  otherMeasure: RankedEntry[];
  incomplete: { entry: CompareEntry; missing: Missing }[];
};

type Rated =
  | { kind: 'rated'; rate: number; unitSymbol: string }
  | { kind: 'missing'; missing: Missing };

/** What one comparison unit of this product costs, or what keeps it unranked. */
export function rateOf(entry: CompareEntry): Rated {
  if (!entry.name.trim()) return { kind: 'missing', missing: 'name' };

  const price = parseDecimalInput(entry.price);

  if (price === null || price <= 0)
    return { kind: 'missing', missing: 'price' };

  if (entry.priceUnit) {
    const perUnit = getUnitPrice(price, 1, entry.priceUnit);

    if (perUnit) {
      return {
        kind: 'rated',
        rate: perUnit.amount,
        unitSymbol: perUnit.unitSymbol,
      };
    }
  }

  const quantity = parseDecimalInput(entry.packageQuantity);
  const rate =
    quantity === null || !entry.packageUnit
      ? null
      : getUnitPrice(price, quantity, entry.packageUnit);

  return rate
    ? { kind: 'rated', rate: rate.amount, unitSymbol: rate.unitSymbol }
    : { kind: 'missing', missing: 'content' };
}

/**
 * Puts the products in order of what one kilo, litre, unit, metre or wash
 * costs, each in its own unit, so 500 g and 1 kg compare as what they are.
 *
 * Only one measure ranks: the one of the first complete product, which is the
 * one the shopper started from. Products in another measure are kept apart,
 * since nothing converts a roll into metres. Ties keep the order they came in.
 */
export function rankEntries(entries: readonly CompareEntry[]): Ranking {
  const rated: RankedEntry[] = [];
  const incomplete: Ranking['incomplete'] = [];

  for (const entry of entries) {
    const result = rateOf(entry);

    if (result.kind === 'missing') {
      incomplete.push({ entry, missing: result.missing });
    } else {
      rated.push({
        entry,
        rate: result.rate,
        unitSymbol: result.unitSymbol,
        abovePercent: 0,
      });
    }
  }

  const unitSymbol = rated[0]?.unitSymbol ?? null;
  // Array.prototype.sort is stable, so ties keep their order.
  const ranked = rated
    .filter((row) => row.unitSymbol === unitSymbol)
    .sort((left, right) => left.rate - right.rate);
  const best = ranked[0]?.rate;

  return {
    unitSymbol,
    ranked: ranked.map((row) => ({
      ...row,
      abovePercent: best ? Math.round(((row.rate - best) / best) * 100) : 0,
    })),
    otherMeasure: rated.filter((row) => row.unitSymbol !== unitSymbol),
    incomplete,
  };
}
