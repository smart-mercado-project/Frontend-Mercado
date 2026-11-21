import type { LabelKind } from '@/services/domains/labelReading';
import type { CartPriceSource, EntryMethod } from '@/services/domains/shopping';
import { toCents } from '@/utils/format/money';

/**
 * The way a product reached the add screen, which is what the API records as
 * the line's `entryMethod`.
 *
 * - `barcode`: a code the catalog knew, read by the camera or typed in.
 * - `catalogSearch`: a pick from the text search results.
 * - `history`: a pick from what the shopper bought before.
 * - `shelfLabel`: identity read from a shelf label (no scan, or an unknown code).
 * - `produceSign`: identity read from a produce sign.
 * - `produceCamera`: identity recognized from a photo of the produce itself.
 * - `manual`: typed by the shopper, including after an unknown code.
 * - `substitution`: a replacement chosen on the comparison screen.
 */
export type AddPath =
  | 'barcode'
  | 'catalogSearch'
  | 'history'
  | 'shelfLabel'
  | 'produceSign'
  | 'produceCamera'
  | 'manual'
  | 'substitution';

const ENTRY_METHODS: Record<AddPath, EntryMethod> = {
  barcode: 'BARCODE',
  catalogSearch: 'CATALOG_SEARCH',
  history: 'HISTORY',
  shelfLabel: 'SHELF_LABEL',
  produceSign: 'PRODUCE_SIGN',
  produceCamera: 'PRODUCE_CAMERA',
  manual: 'MANUAL',
  substitution: 'MANUAL',
};

export function entryMethodFor(path: AddPath): EntryMethod {
  return ENTRY_METHODS[path];
}

/**
 * A price counts as read from the label only when the shopper confirmed one of
 * the values the label gave, to the cent. Typing anything else is a correction,
 * and the API records corrections as MANUAL; doing the same on creation keeps
 * "readings the shopper had to fix" measurable. A price read from a produce
 * sign is recorded as such.
 */
export function priceSourceFor(
  confirmedPrice: string,
  readPrices: readonly string[] = [],
  readFrom: LabelKind = 'SHELF_LABEL',
): CartPriceSource {
  const confirmed = toCents(confirmedPrice);

  if (confirmed === null) return 'MANUAL';

  return readPrices.some((read) => toCents(read) === confirmed)
    ? readFrom
    : 'MANUAL';
}
