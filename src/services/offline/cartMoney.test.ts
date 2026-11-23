import {
  calculateCart,
  lineTotal,
  summarizeCart,
  type UnitFactorLookup,
} from '@/services/offline/cartMoney';

/**
 * Factors from Backend-Mercado `tests/.../unit/Units.java`. The line-total and
 * summary cases of `CartPricingTest` there are repeated with the same numbers,
 * so a change to the server's rules shows up as a mismatch here; the others
 * cover what only the device has to decide.
 */
const FACTORS: Record<string, { dimension: string; factorToBase: string }> = {
  G: { dimension: 'MASS', factorToBase: '1' },
  KG: { dimension: 'MASS', factorToBase: '1000' },
  ML: { dimension: 'VOLUME', factorToBase: '1' },
  L: { dimension: 'VOLUME', factorToBase: '1000' },
  UNIT: { dimension: 'COUNT', factorToBase: '1' },
};

const factors: UnitFactorLookup = (code) => FACTORS[code];
const noFactors: UnitFactorLookup = () => undefined;

describe('lineTotal', () => {
  it('multiplies a packaged item by its package count', () => {
    expect(
      lineTotal(
        {
          priceAmount: '13.90',
          quantity: '4',
          unit: 'PACKAGE',
          priceUnit: 'PACKAGE',
        },
        noFactors,
      ),
    ).toBe('55.60');
  });

  it('prices a loose item sold by weight', () => {
    expect(
      lineTotal(
        { priceAmount: '7.50', quantity: '1.2', unit: 'KG', priceUnit: 'KG' },
        noFactors,
      ),
    ).toBe('9.00');
  });

  it('converts the quantity to the price unit', () => {
    expect(
      lineTotal(
        { priceAmount: '27.80', quantity: '500', unit: 'G', priceUnit: 'KG' },
        factors,
      ),
    ).toBe('13.90');
  });

  it('rounds each line half up to cents', () => {
    const line = (quantity: string) =>
      lineTotal(
        { priceAmount: '10.00', quantity, unit: 'KG', priceUnit: 'KG' },
        factors,
      );

    expect(line('0.3335')).toBe('3.34');
    expect(line('0.3334')).toBe('3.33');
  });

  it('treats an absent price unit as the quantity unit, as the API does', () => {
    expect(
      lineTotal(
        { priceAmount: '4.99', quantity: '2', unit: 'UNIT' },
        noFactors,
      ),
    ).toBe('9.98');
  });

  it('gives no total when the device lacks a factor', () => {
    expect(
      lineTotal(
        { priceAmount: '27.80', quantity: '500', unit: 'G', priceUnit: 'KG' },
        noFactors,
      ),
    ).toBeNull();
  });

  it('never converts across dimensions', () => {
    expect(
      lineTotal(
        { priceAmount: '5.00', quantity: '1', unit: 'L', priceUnit: 'KG' },
        factors,
      ),
    ).toBeNull();
  });

  it('refuses what the server would refuse', () => {
    expect(
      lineTotal({ priceAmount: '-1', quantity: '1', unit: 'UNIT' }, factors),
    ).toBeNull();
    expect(
      lineTotal({ priceAmount: '1', quantity: '0', unit: 'UNIT' }, factors),
    ).toBeNull();
    expect(
      lineTotal({ priceAmount: 'abc', quantity: '1', unit: 'UNIT' }, factors),
    ).toBeNull();
  });

  it.each([
    ['a price with three decimals', '1.005', '1'],
    ['a price past twelve integer digits', '1000000000000.00', '1'],
    ['a quantity with seven decimals', '1.00', '0.0000005'],
    ['hexadecimal', '0x10', '1'],
    ['exponent notation', '1e2', '1'],
  ])(
    'refuses %s, as the API validation does',
    (_label, priceAmount, quantity) => {
      expect(
        lineTotal({ priceAmount, quantity, unit: 'UNIT' }, factors),
      ).toBeNull();
    },
  );

  it('accepts trailing zeros past the scale, as the API validation does', () => {
    expect(
      lineTotal({ priceAmount: '2.500', quantity: '1', unit: 'UNIT' }, factors),
    ).toBe('2.50');
  });

  it('stays exact where floating point would not', () => {
    // 0.1 * 3 is 0.30000000000000004 as a number.
    expect(
      lineTotal({ priceAmount: '0.10', quantity: '3', unit: 'UNIT' }, factors),
    ).toBe('0.30');
  });
});

describe('summarizeCart', () => {
  it('sums the rounded lines', () => {
    expect(summarizeCart(null, ['3.34', '3.33'])?.totalAmount).toBe('6.67');
  });

  it('matches the current purchase screen', () => {
    expect(summarizeCart('200.50', ['55.60', '55.60'])).toEqual({
      itemCount: 2,
      totalAmount: '111.20',
      remainingAmount: '89.30',
      budgetUsedPercent: 55,
      overBudget: false,
    });
  });

  it('goes negative past the budget', () => {
    expect(summarizeCart('50.00', ['55.60'])).toEqual({
      itemCount: 1,
      totalAmount: '55.60',
      remainingAmount: '-5.60',
      budgetUsedPercent: 111,
      overBudget: true,
    });
  });

  it('has no remaining or percentage without a budget', () => {
    expect(summarizeCart(undefined, ['55.60'])).toEqual({
      itemCount: 1,
      totalAmount: '55.60',
      overBudget: false,
    });
  });

  it('has no percentage with a zero budget, and is over it', () => {
    const summary = summarizeCart('0.00', ['1.00']);

    expect(summary?.budgetUsedPercent).toBeUndefined();
    expect(summary?.overBudget).toBe(true);
  });

  it('refuses a budget the API would refuse', () => {
    expect(summarizeCart('-1.00', ['1.00'])).toBeNull();
    expect(summarizeCart('10.005', ['1.00'])).toBeNull();
  });

  it('totals an empty cart as zero', () => {
    expect(summarizeCart('10.00', [])).toEqual({
      itemCount: 0,
      totalAmount: '0.00',
      remainingAmount: '10.00',
      budgetUsedPercent: 0,
      overBudget: false,
    });
  });
});

describe('calculateCart', () => {
  it('prices every line and summarizes them', () => {
    expect(
      calculateCart(
        [
          { priceAmount: '27.80', quantity: '500', unit: 'G', priceUnit: 'KG' },
          { priceAmount: '7.50', quantity: '1.2', unit: 'KG', priceUnit: 'KG' },
        ],
        '30.00',
        factors,
      ),
    ).toEqual({
      itemCount: 2,
      totalAmount: '22.90',
      remainingAmount: '7.10',
      budgetUsedPercent: 76,
      overBudget: false,
    });
  });

  it('gives no summary when any line cannot be priced', () => {
    expect(
      calculateCart(
        [
          { priceAmount: '7.50', quantity: '1.2', unit: 'KG', priceUnit: 'KG' },
          { priceAmount: '27.80', quantity: '500', unit: 'G', priceUnit: 'KG' },
        ],
        null,
        noFactors,
      ),
    ).toBeNull();
  });
});
