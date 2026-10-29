/**
 * How each unit relates to the one its dimension is compared in. These are SI
 * definitions, not product rules, and the API does not expose conversion
 * factors, so they live here.
 *
 * The server is the authority once a line exists: it returns `comparablePrice`
 * on every cart item. This only powers the live preview while the shopper is
 * still typing, before anything is added.
 */
const COMPARISON_BASIS: Record<string, { unit: string; perUnit: number }> = {
  G: { unit: 'kg', perUnit: 1000 },
  KG: { unit: 'kg', perUnit: 1 },
  ML: { unit: 'L', perUnit: 1000 },
  L: { unit: 'L', perUnit: 1 },
};

export type UnitPrice = {
  /** Price of one comparison unit. */
  amount: number;
  /** Symbol of that unit, such as kg or L. */
  unitSymbol: string;
};

/**
 * Price of one kilo or litre, so two package sizes can be ranked on the shelf:
 * 50 g for R$ 2,00 is R$ 40,00/kg while 300 g for R$ 8,00 is R$ 26,67/kg.
 *
 * Returns null for a unit with no comparison basis, such as a count, and for
 * inputs that cannot produce a rate.
 */
export function getUnitPrice(
  packagePrice: number,
  packageQuantity: number,
  packageUnitCode: string,
): UnitPrice | null {
  if (!Number.isFinite(packagePrice) || !Number.isFinite(packageQuantity)) {
    return null;
  }
  if (packagePrice <= 0 || packageQuantity <= 0) return null;

  const basis = COMPARISON_BASIS[packageUnitCode];

  if (!basis) return null;

  const amount = (packagePrice / packageQuantity) * basis.perUnit;

  return Number.isFinite(amount) ? { amount, unitSymbol: basis.unit } : null;
}
