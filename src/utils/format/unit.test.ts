import { formatUnit } from '@/utils/format/unit';

describe('formatUnit', () => {
  it.each([
    ['UNIT', 'un'],
    ['PACKAGE', 'pct'],
    ['G', 'g'],
    ['KG', 'kg'],
    ['ML', 'ml'],
    ['L', 'L'],
  ])('formats %s as %s', (unit, expected) => {
    expect(formatUnit(unit)).toBe(expected);
  });

  it('returns unknown units unchanged', () => {
    expect(formatUnit('CUSTOM')).toBe('CUSTOM');
  });
});
