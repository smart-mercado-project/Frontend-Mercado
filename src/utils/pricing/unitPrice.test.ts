import type { MeasurementUnit } from '@/services/domains/referenceData';
import { getUnitPrice } from '@/utils/pricing/unitPrice';

const unit = (
  code: string,
  dimension: MeasurementUnit['dimension'],
  symbol: string,
  factorToBase: string,
  isBase = false,
): MeasurementUnit => ({
  id: `unit-${code}`,
  dimension,
  code,
  symbol,
  factorToBase,
  isBase,
});

const G = unit('G', 'MASS', 'g', '1', true);
const KG = unit('KG', 'MASS', 'kg', '1000');
const ML = unit('ML', 'VOLUME', 'ml', '1', true);
const L = unit('L', 'VOLUME', 'L', '1000');
const UNIT = unit('UNIT', 'COUNT', 'un', '1', true);
const WASH = unit('WASH', 'WASH', 'lavagem', '1', true);

const UNITS = [G, KG, ML, L, UNIT, WASH];

const rate = (price: number, quantity: number, packageUnit: MeasurementUnit) =>
  getUnitPrice(price, quantity, packageUnit, UNITS);

describe('getUnitPrice', () => {
  it('ranks the two packages in the brief', () => {
    // 50 g for R$ 2,00 against 300 g for R$ 8,00: the larger one is cheaper.
    const small = rate(2, 50, G);
    const large = rate(8, 300, G);

    expect(small).toEqual({ amount: 40, unitSymbol: 'kg' });
    expect(large?.amount).toBeCloseTo(26.666667, 5);
    expect(large!.amount).toBeLessThan(small!.amount);
  });

  it.each([
    [13.9, 500, G, 27.8, 'kg'],
    [24.9, 1, KG, 24.9, 'kg'],
    [5.49, 1, L, 5.49, 'L'],
    [8.9, 2, KG, 4.45, 'kg'],
  ])('prices %p for %p %s', (price, quantity, packageUnit, amount, symbol) => {
    expect(rate(price, quantity, packageUnit)).toEqual({
      amount,
      unitSymbol: symbol,
    });
  });

  it('converts millilitres to a price per litre', () => {
    const result = rate(2.5, 350, ML);

    expect(result?.unitSymbol).toBe('L');
    expect(result?.amount).toBeCloseTo(7.142857, 5);
  });

  it('has no rate for a count, which has no comparison basis', () => {
    expect(rate(9.99, 6, UNIT)).toBeNull();
  });

  it('has no rate for a functional unit that needs a stored measure', () => {
    expect(rate(29.9, 40, WASH)).toBeNull();
  });

  it('never crosses dimensions, since mass and volume do not convert', () => {
    expect(rate(10, 1, L)?.unitSymbol).toBe('L');
    expect(rate(10, 1, KG)?.unitSymbol).toBe('kg');
  });

  it('has no rate when the comparison unit is missing from the list', () => {
    expect(getUnitPrice(10, 500, G, [G])).toBeNull();
  });

  it.each([
    [0, 500],
    [-1, 500],
    [10, 0],
    [10, -250],
  ])('has no rate for price %p and contents %p', (price, quantity) => {
    expect(rate(price, quantity, G)).toBeNull();
  });

  it('has no rate for values that are not finite', () => {
    expect(rate(Number.NaN, 500, G)).toBeNull();
    expect(rate(10, Number.POSITIVE_INFINITY, G)).toBeNull();
  });
});
