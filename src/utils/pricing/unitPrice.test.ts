import { getUnitPrice } from '@/utils/pricing/unitPrice';

describe('getUnitPrice', () => {
  it('ranks the two packages in the brief', () => {
    // 50 g for R$ 2,00 against 300 g for R$ 8,00: the larger one is cheaper.
    const small = getUnitPrice(2, 50, 'G');
    const large = getUnitPrice(8, 300, 'G');

    expect(small).toEqual({ amount: 40, unitSymbol: 'kg' });
    expect(large?.amount).toBeCloseTo(26.666667, 5);
    expect(large!.amount).toBeLessThan(small!.amount);
  });

  it.each([
    [13.9, 500, 'G', 27.8, 'kg'],
    [24.9, 1, 'KG', 24.9, 'kg'],
    [5.49, 1, 'L', 5.49, 'L'],
    [8.9, 2, 'KG', 4.45, 'kg'],
  ])('prices %p for %p %s', (price, quantity, unit, amount, symbol) => {
    expect(getUnitPrice(price, quantity, unit)).toEqual({
      amount,
      unitSymbol: symbol,
    });
  });

  it('converts millilitres to a price per litre', () => {
    const result = getUnitPrice(2.5, 350, 'ML');

    expect(result?.unitSymbol).toBe('L');
    expect(result?.amount).toBeCloseTo(7.142857, 5);
  });

  it.each([
    [14.4, 12, 'UNIT', 1.2, 'un'],
    [18.9, 120, 'M', 0.1575, 'm'],
    [18.9, 12000, 'CM', 0.1575, 'm'],
    [26.9, 40, 'WASH', 0.6725, 'lavagem'],
  ])(
    'prices %p for %p %s per its own measure',
    (price, quantity, unit, amount, symbol) => {
      const result = getUnitPrice(price, quantity, unit);

      expect(result?.unitSymbol).toBe(symbol);
      expect(result?.amount).toBeCloseTo(amount, 6);
    },
  );

  it.each([['PACKAGE'], ['SERVING']])(
    'has no rate for %s, which does not say what is inside',
    (unit) => {
      expect(getUnitPrice(9.99, 6, unit)).toBeNull();
    },
  );

  it('never crosses dimensions, since mass and volume do not convert', () => {
    expect(getUnitPrice(10, 1, 'L')?.unitSymbol).toBe('L');
    expect(getUnitPrice(10, 1, 'KG')?.unitSymbol).toBe('kg');
  });

  it.each([
    [0, 500],
    [-1, 500],
    [10, 0],
    [10, -250],
  ])('has no rate for price %p and contents %p', (price, quantity) => {
    expect(getUnitPrice(price, quantity, 'G')).toBeNull();
  });

  it('has no rate for values that are not finite', () => {
    expect(getUnitPrice(Number.NaN, 500, 'G')).toBeNull();
    expect(getUnitPrice(10, Number.POSITIVE_INFINITY, 'G')).toBeNull();
  });
});
