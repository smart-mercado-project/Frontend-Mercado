import { formatLineAmount } from '@/utils/format/lineAmount';

const symbolOf = (code: string) => ({ G: 'g', ML: 'ml', L: 'L' })[code] ?? code;

describe('formatLineAmount', () => {
  it('counts packages of what each holds', () => {
    expect(
      formatLineAmount(
        {
          quantity: '2.000000',
          unit: 'PACKAGE',
          packageContent: { quantity: '200.000000', unit: 'ML' },
        },
        symbolOf,
      ),
    ).toBe('2 × 200 ml');
  });

  it('counts loose items without contents', () => {
    expect(
      formatLineAmount({ quantity: '3.000000', unit: 'UNIT' }, symbolOf),
    ).toBe('3 un.');
  });

  it('shows a weight in kilos', () => {
    expect(
      formatLineAmount({ quantity: '1.250000', unit: 'KG' }, symbolOf),
    ).toBe('1,25 kg');
  });

  it('keeps the unit an older line was saved in', () => {
    expect(
      formatLineAmount({ quantity: '1.500000', unit: 'L' }, symbolOf),
    ).toBe('1,5 L');
  });
});
