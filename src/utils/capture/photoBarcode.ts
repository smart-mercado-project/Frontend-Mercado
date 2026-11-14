/** A code found in a label photo, as the camera module reports it. */
export type FoundBarcode = { data: string; type: string };

/** Retail symbologies with a GS1 check digit, by the length they come in. */
const GS1_LENGTHS: Record<string, number[]> = {
  ean13: [13],
  ean8: [8],
  upc_a: [12, 13],
};

/** Whether the last digit is the GS1 check digit of the others. */
export function hasValidCheckDigit(digits: string): boolean {
  if (!/^\d{8,14}$/.test(digits)) return false;

  const body = digits.slice(0, -1);
  let sum = 0;

  // Weights alternate 3, 1, ... from the digit next to the check digit.
  for (let index = 0; index < body.length; index++) {
    const digit = Number(body[body.length - 1 - index]);

    sum += index % 2 === 0 ? digit * 3 : digit;
  }

  return (10 - (sum % 10)) % 10 === Number(digits.at(-1));
}

/**
 * Restricted-circulation numbers, as the API rejects them: GS1 prefix 2 (store
 * use and variable weight), 02 and 04 (in-store), and GTIN-8 codes starting
 * with 0 or 2. They are not global product codes, so no catalog knows them.
 */
function isRestrictedCirculation(digits: string): boolean {
  if (digits.length === 8) return digits[0] === '0' || digits[0] === '2';

  const ean13 = digits.padStart(13, '0');

  return ean13[0] === '2' || ean13.startsWith('02') || ean13.startsWith('04');
}

/**
 * Whether a code read by the camera is a product's global code: a retail
 * symbology at its length, a valid GS1 check digit and not a store's own
 * number. Anything else (a store's internal code on a shelf label, a misread)
 * names no product and is left alone.
 */
export function isProductCode({ data, type }: FoundBarcode): boolean {
  const lengths = GS1_LENGTHS[type];

  return (
    lengths !== undefined &&
    lengths.includes(data.length) &&
    hasValidCheckDigit(data) &&
    !isRestrictedCirculation(data)
  );
}

/**
 * The product code a label photo names, if it names exactly one.
 *
 * Only retail codes with a valid check digit count: a misread code would
 * otherwise turn into some other product. Two different codes in the frame,
 * as when it catches the neighbouring label, mean neither is trusted.
 */
export function pickLabelBarcode(
  found: readonly FoundBarcode[],
): string | undefined {
  const codes = new Set(found.filter(isProductCode).map(({ data }) => data));

  return codes.size === 1 ? [...codes][0] : undefined;
}
