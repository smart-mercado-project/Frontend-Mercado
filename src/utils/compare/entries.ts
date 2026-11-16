import { UNIT_CODES } from '@/services/domains/referenceData';
import type { PriceObservationInput } from '@/services/domains/priceObservations';
import type { AddCartItemInput, CartItem } from '@/services/domains/shopping';
import {
  entryMethodFor,
  priceSourceFor,
  type AddPath,
} from '@/utils/capture/itemOrigin';
import type { CompareEntry } from '@/utils/compare/ranking';
import { toPriceField } from '@/utils/format/money';
import {
  formatStoredDecimal,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';

const MONEY_SCALE = 2;
const QUANTITY_SCALE = 6;

/** Paths whose price, when read, came from a produce sign. */
const SIGN_PATHS: readonly AddPath[] = ['produceSign', 'produceCamera'];

/** Prices that are already a rate: the line is bought by this measure. */
const RATE_UNITS = new Set(['KG', 'G', 'L', 'ML']);

/** The contents as typed, to tell whether a catalog product was corrected. */
export function packageKey(entry: {
  packageQuantity: string;
  packageUnit: string;
}): string {
  const quantity = parseDecimalInput(entry.packageQuantity);

  return quantity === null || !entry.packageUnit
    ? ''
    : `${quantity}|${entry.packageUnit}`;
}

/** The cart line a comparison was opened for, as its first product. */
export function entryFromCartItem(item: CartItem, id: string): CompareEntry {
  const contents = {
    packageQuantity: formatStoredDecimal(item.packageContent?.quantity),
    packageUnit: item.packageContent?.unit ?? '',
  };

  return {
    id,
    skuId: item.skuId,
    name: item.name,
    brand: item.brand,
    variant: item.variant,
    price: toPriceField(item.priceAmount),
    ...contents,
    priceUnit:
      item.priceUnit && RATE_UNITS.has(item.priceUnit)
        ? item.priceUnit
        : undefined,
    catalogPackage: item.skuId ? packageKey(contents) : undefined,
    origin: 'substitution',
    inCart: true,
  };
}

/**
 * The line to send for the product the shopper took.
 *
 * A catalog product goes by its SKU, and the catalog supplies the contents.
 * One whose contents the shopper corrected at the shelf goes as a typed line,
 * since the API refuses a SKU with contents that disagree with the catalog.
 *
 * Replacing a cart line keeps how much of it the shopper was buying; a new
 * line is one package. A price per kilo or litre is one of that measure,
 * which the shopper adjusts in the cart.
 */
export function lineForEntry(
  entry: CompareEntry,
  options: { replacing?: CartItem; listItemId?: string } = {},
): AddCartItemInput | null {
  const price = parseDecimalInput(entry.price);

  if (price === null || price <= 0) return null;

  const { replacing, listItemId } = options;
  const corrected =
    Boolean(entry.skuId) && packageKey(entry) !== entry.catalogPackage;
  const bySku = Boolean(entry.skuId) && !corrected;
  const quantity = parseDecimalInput(entry.packageQuantity);
  const unit = entry.priceUnit ?? replacing?.unit ?? UNIT_CODES.package;

  return {
    skuId: bySku ? entry.skuId : undefined,
    // A code the catalog knows would name the catalog product again.
    barcode: entry.skuId ? undefined : entry.barcode,
    produceSlug: entry.produceSlug,
    name: entry.name.trim(),
    brand: entry.brand || undefined,
    variant: entry.variant || undefined,
    packageContent:
      bySku || quantity === null || !entry.packageUnit
        ? undefined
        : {
            quantity: toDecimalString(quantity, QUANTITY_SCALE),
            unit: entry.packageUnit,
          },
    quantity: entry.priceUnit
      ? toDecimalString(1, QUANTITY_SCALE)
      : (replacing?.quantity ?? toDecimalString(1, QUANTITY_SCALE)),
    unit,
    priceAmount: toDecimalString(price, MONEY_SCALE),
    priceUnit: unit,
    entryMethod: corrected ? 'MANUAL' : entryMethodFor(entry.origin),
    priceSource: priceSourceFor(
      entry.price,
      entry.readAmount ? [entry.readAmount] : [],
      SIGN_PATHS.includes(entry.origin) ? 'PRODUCE_SIGN' : 'SHELF_LABEL',
    ),
    sessionListItemId: replacing ? undefined : listItemId,
  };
}

/** How many observations the API takes at once. */
const OBSERVATION_LIMIT = 20;

/**
 * The prices worth keeping from a comparison: catalog products with a price
 * seen at the shelf. Not the cart line, which is kept when the purchase ends;
 * not a suggestion from history nobody confirmed; not a product whose contents
 * were corrected, since its price is not the catalog product's.
 */
export function observationsFor(
  entries: readonly CompareEntry[],
): PriceObservationInput[] {
  return entries
    .flatMap((entry) => {
      const price = parseDecimalInput(entry.price);

      if (!entry.skuId || entry.inCart || entry.priceHint) return [];
      if (price === null || price <= 0) return [];
      if (packageKey(entry) !== entry.catalogPackage) return [];

      return [
        {
          skuId: entry.skuId,
          amount: toDecimalString(price, MONEY_SCALE),
          unit: entry.priceUnit,
        },
      ];
    })
    .slice(0, OBSERVATION_LIMIT);
}
