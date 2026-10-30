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
 * The product code a label photo names, if it names exactly one.
 *
 * Only retail codes with a valid check digit count: a misread code would
 * otherwise turn into some other product. Two different codes in the frame,
 * as when it catches the neighbouring label, mean neither is trusted.
 */
export function pickLabelBarcode(
  found: readonly FoundBarcode[],
): string | undefined {
  const codes = new Set(
    found
      .filter(({ data, type }) => {
        const lengths = GS1_LENGTHS[type];

        return (
          lengths !== undefined &&
          lengths.includes(data.length) &&
          hasValidCheckDigit(data)
        );
      })
      .map(({ data }) => data),
  );

  return codes.size === 1 ? [...codes][0] : undefined;
}
