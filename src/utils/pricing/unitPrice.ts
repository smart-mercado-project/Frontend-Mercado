import type {
  MeasurementDimension,
  MeasurementUnit,
} from '@/services/domains/referenceData';

/** The unit a dimension is compared in, which is not always its base unit. */
const COMPARISON_CODE: Partial<Record<MeasurementDimension, string>> = {
  MASS: 'KG',
  VOLUME: 'L',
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
 * Only converts inside one dimension, following the rule in the backend model
 * that mass and volume have no universal conversion. Returns null for a
 * dimension with no comparison basis, such as COUNT, and for inputs that cannot
 * produce a rate. WASH and SERVING need a stored measure per presentation, so
 * they are out of reach here.
 */
export function getUnitPrice(
  packagePrice: number,
  packageQuantity: number,
  packageUnit: MeasurementUnit,
  units: MeasurementUnit[],
): UnitPrice | null {
  if (!Number.isFinite(packagePrice) || !Number.isFinite(packageQuantity)) {
    return null;
  }
  if (packagePrice <= 0 || packageQuantity <= 0) return null;

  const comparisonCode = COMPARISON_CODE[packageUnit.dimension];

  if (!comparisonCode) return null;

  const comparisonUnit = units.find(
    (unit) =>
      unit.dimension === packageUnit.dimension && unit.code === comparisonCode,
  );

  if (!comparisonUnit) return null;

  const packageFactor = Number(packageUnit.factorToBase);
  const comparisonFactor = Number(comparisonUnit.factorToBase);

  if (!(packageFactor > 0) || !(comparisonFactor > 0)) return null;

  // Contents in base units, then the price of one comparison unit of them.
  const baseQuantity = packageQuantity * packageFactor;
  const amount = (packagePrice / baseQuantity) * comparisonFactor;

  return Number.isFinite(amount)
    ? { amount, unitSymbol: comparisonUnit.symbol }
    : null;
}
