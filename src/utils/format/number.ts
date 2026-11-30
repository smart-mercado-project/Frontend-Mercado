/**
 * Parses a shopper-typed decimal such as '12,90', '12.90', or '1.234,56'.
 *
 * Numeric keypads differ across platforms, so both separators are accepted and
 * the last one is read as the decimal separator.
 *
 * Anything a decimal keypad cannot produce is dropped, which keeps 'R$ 8,50'
 * readable and also means a sign is ignored: '-5' reads as 5. The fields using
 * this parser are prices and quantities, where a negative value has no meaning,
 * and their range checks run on the parsed number. Returns `null` when the text
 * does not describe a finite number.
 */
export function parseDecimalInput(text: string): number | null {
  const cleaned = text.trim().replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  const decimalIndex = Math.max(
    cleaned.lastIndexOf(','),
    cleaned.lastIndexOf('.'),
  );
  const wholeDigits = (
    decimalIndex === -1 ? cleaned : cleaned.slice(0, decimalIndex)
  ).replace(/[.,]/g, '');
  const fractionDigits =
    decimalIndex === -1
      ? ''
      : cleaned.slice(decimalIndex + 1).replace(/[.,]/g, '');

  if (!wholeDigits && !fractionDigits) return null;

  const value = Number(`${wholeDigits || '0'}.${fractionDigits || '0'}`);

  return Number.isFinite(value) ? value : null;
}

/** True when meaningful fractional digits exceed the scale the API stores. */
export function exceedsDecimalScale(text: string, scale: number): boolean {
  const cleaned = text.trim().replace(/[^\d.,]/g, '');
  const decimalIndex = Math.max(
    cleaned.lastIndexOf(','),
    cleaned.lastIndexOf('.'),
  );

  if (decimalIndex === -1) return false;

  const fraction = cleaned
    .slice(decimalIndex + 1)
    .replace(/[.,]/g, '')
    .replace(/0+$/, '');

  return fraction.length > scale;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * A price per comparison unit, always with cents: 'R$ 5,18 por kg',
 * 'R$ 0,67 por lavagem'. Ranking uses the full value; only the reading rounds.
 */
export function formatUnitRate(amount: number, unitSymbol: string): string {
  return `${formatCurrencyBRL(amount)} por ${unitSymbol}`;
}

/** Formats a quantity without trailing zeros, so '2' reads better than '2,000'. */
export function formatQuantity(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 3,
  }).format(value);
}

/**
 * Renders a parsed value as the fixed-scale decimal string the API carries.
 * Money uses two fractional digits and quantities up to six, matching the
 * stored column scales.
 */
export function toDecimalString(value: number, scale: number): string {
  return value.toFixed(scale);
}

/**
 * A decimal the API stores, such as '500.000000', as the shopper reads it:
 * '500'. Only zeroes after the point are padding, so '500' never becomes '5',
 * and the separator becomes the comma pt-BR uses.
 */
export function formatStoredDecimal(value: string | undefined): string {
  if (!value) return '';

  const trimmed = value.includes('.')
    ? value.replace(/0+$/, '').replace(/\.$/, '')
    : value;

  return trimmed.replace('.', ',');
}
