import { Decimal } from 'decimal.js';

import type { CartSummary } from '@/services/domains/shopping';

/**
 * The cart arithmetic the server runs (`CartMoneyCalculator`, `CartPricing`
 * and `UnitConverter` in Backend-Mercado), repeated on the device so a cart
 * changed without a connection still shows the total the server will reach.
 * Every figure is decimal: a `number` would drift from the server by a cent.
 */
const Money = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

const CURRENCY_SCALE = 2;
const QUANTITY_SCALE = 6;

/**
 * What converting a unit needs. The units endpoint does not send the factor
 * yet, so a caller that cannot answer returns undefined and only lines priced
 * in the unit they were counted in get a local total.
 */
export type UnitFactor = { dimension: string; factorToBase: string };

export type UnitFactorLookup = (code: string) => UnitFactor | undefined;

export type PricedLine = {
  quantity: string;
  unit: string;
  priceAmount: string;
  /** Absent means the line is priced in the unit it was counted in. */
  priceUnit?: string;
};

/** Plain decimal notation only: decimal.js would also read `0x10` or `1e3`. */
const PLAIN_DECIMAL = /^-?\d+(\.\d+)?$/;

function toMoney(value: string): Decimal | null {
  if (!PLAIN_DECIMAL.test(value)) return null;

  return new Money(value);
}

/**
 * The request's `@Digits(integer, fraction)`. Bean Validation strips trailing
 * zeros first, and so does `decimalPlaces()`, so "1.50" fits a fraction of 1.
 */
function fitsDigits(value: Decimal, integer: number, fraction: number) {
  return (
    value.decimalPlaces() <= fraction &&
    value.abs().trunc().toFixed().replace(/^0$/, '').length <= integer
  );
}

/** What the API accepts for a price or a budget, and for a quantity. */
const MONEY_DIGITS = [12, 2] as const;
const QUANTITY_DIGITS = [12, 6] as const;

/** Same code passes through unrounded, as the server does. */
function convertQuantity(
  quantity: Decimal,
  from: string,
  to: string,
  factors: UnitFactorLookup,
): Decimal | null {
  if (from === to) return quantity;

  const fromUnit = factors(from);
  const toUnit = factors(to);

  if (!fromUnit || !toUnit || fromUnit.dimension !== toUnit.dimension) {
    return null;
  }

  const fromFactor = toMoney(fromUnit.factorToBase);
  const toFactor = toMoney(toUnit.factorToBase);

  if (!fromFactor || !toFactor || toFactor.lte(0)) return null;

  return quantity
    .times(fromFactor)
    .dividedBy(toFactor)
    .toDecimalPlaces(QUANTITY_SCALE, Money.ROUND_HALF_UP);
}

/**
 * price times the quantity in the price unit, rounded HALF_UP to cents. Null
 * when the device cannot reach the server's figure: an unknown or mismatched
 * unit, or a value the server would refuse.
 */
export function lineTotal(
  line: PricedLine,
  factors: UnitFactorLookup,
): string | null {
  const price = toMoney(line.priceAmount);
  const quantity = toMoney(line.quantity);

  if (
    !price ||
    !quantity ||
    price.isNegative() ||
    quantity.lte(0) ||
    !fitsDigits(price, ...MONEY_DIGITS) ||
    !fitsDigits(quantity, ...QUANTITY_DIGITS)
  ) {
    return null;
  }

  const inPriceUnit = convertQuantity(
    quantity,
    line.unit,
    line.priceUnit ?? line.unit,
    factors,
  );

  if (!inPriceUnit || inPriceUnit.lte(0)) return null;

  return price
    .times(inPriceUnit)
    .toDecimalPlaces(CURRENCY_SCALE, Money.ROUND_HALF_UP)
    .toFixed(CURRENCY_SCALE);
}

/**
 * The summary of `CartPricing.summarize`, from the active lines' totals. A
 * zero budget has no used percentage, and any positive cart is over it.
 */
export function summarizeCart(
  budgetAmount: string | null | undefined,
  lineTotals: string[],
): CartSummary | null {
  let total = new Money(0);

  for (const value of lineTotals) {
    const line = toMoney(value);

    if (!line || line.isNegative()) return null;

    total = total.plus(
      line.toDecimalPlaces(CURRENCY_SCALE, Money.ROUND_HALF_UP),
    );
  }

  const summary: CartSummary = {
    itemCount: lineTotals.length,
    totalAmount: total.toFixed(CURRENCY_SCALE),
    overBudget: false,
  };

  if (budgetAmount === null || budgetAmount === undefined) return summary;

  const budget = toMoney(budgetAmount);

  if (!budget || budget.isNegative() || !fitsDigits(budget, ...MONEY_DIGITS)) {
    return null;
  }

  summary.remainingAmount = budget.minus(total).toFixed(CURRENCY_SCALE);
  summary.overBudget = total.gt(budget);

  if (!budget.isZero()) {
    summary.budgetUsedPercent = total
      .times(100)
      .dividedBy(budget)
      .toDecimalPlaces(0, Money.ROUND_HALF_UP)
      .toNumber();
  }

  return summary;
}

/**
 * Totals for a whole cart, or null when any line cannot be priced on the
 * device; a partial total would look exact and be wrong.
 */
export function calculateCart(
  lines: PricedLine[],
  budgetAmount: string | null | undefined,
  factors: UnitFactorLookup,
): CartSummary | null {
  const totals: string[] = [];

  for (const line of lines) {
    const total = lineTotal(line, factors);

    if (total === null) return null;

    totals.push(total);
  }

  return summarizeCart(budgetAmount, totals);
}
