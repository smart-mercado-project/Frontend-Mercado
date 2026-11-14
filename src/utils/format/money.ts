/**
 * Money as whole cents, so two prices compare exactly: a price read from a
 * label and the one the shopper confirms must match to the cent, which a
 * floating-point number cannot promise.
 *
 * Accepts what a shopper types ('13,90', 'R$ 1.299,00') and what the API sends
 * ('13.90'): the last separator is the decimal one, as in parseDecimalInput.
 * Returns null for text that is not an amount of money, including more than
 * two fractional digits.
 */
export function toCents(text: string): number | null {
  const cleaned = text.trim().replace(/[^\d.,]/g, '');
  if (!/\d/.test(cleaned)) return null;

  const decimalIndex = Math.max(
    cleaned.lastIndexOf(','),
    cleaned.lastIndexOf('.'),
  );
  const whole = (
    decimalIndex === -1 ? cleaned : cleaned.slice(0, decimalIndex)
  ).replace(/[.,]/g, '');
  const fraction = decimalIndex === -1 ? '' : cleaned.slice(decimalIndex + 1);

  if (fraction.length > 2) return null;

  const cents = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));

  return Number.isSafeInteger(cents) ? cents : null;
}

/** Whole cents as the decimal string the API carries: 479 → '4.79'. */
export function centsToAmount(cents: number): string {
  const whole = Math.trunc(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');

  return `${whole}.${fraction}`;
}

/**
 * An amount from the API as a price field shows it, exactly: '13.9' → '13,90'.
 * Goes through cents, so a read price is never rounded on the way in.
 */
export function toPriceField(amount: string): string {
  const cents = toCents(amount);

  return cents === null ? '' : centsToAmount(cents).replace('.', ',');
}

/** Formats an API amount or a display-ready numeric amount as Brazilian real. */
export function formatBRL(amount: string | number): string {
  const value =
    typeof amount === 'string'
      ? (() => {
          const cents = toCents(amount);

          return cents === null ? 0 : cents / 100;
        })()
      : amount;

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}
