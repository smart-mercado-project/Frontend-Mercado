import {
  centsToAmount,
  formatBRL,
  toCents,
  toPriceField,
} from '@/utils/format/money';

describe('toCents', () => {
  it.each([
    ['13,90', 1390],
    ['13.90', 1390],
    ['R$ 13,90', 1390],
    ['13,9', 1390],
    ['13', 1300],
    ['0,99', 99],
    ['1.299,00', 129900],
    ['1,299.00', 129900],
  ])('reads %s as %i cents', (text, cents) => {
    expect(toCents(text)).toBe(cents);
  });

  it.each(['', 'abc', 'R$', '1.299', '13,901'])(
    'refuses %p, which is not an amount of money',
    (text) => {
      expect(toCents(text)).toBeNull();
    },
  );

  it('compares a read price and a typed one exactly', () => {
    expect(toCents('4.79')).toBe(toCents('4,79'));
    expect(toCents('4.79')).not.toBe(toCents('4,80'));
  });
});

describe('centsToAmount', () => {
  it.each([
    [479, '4.79'],
    [1390, '13.90'],
    [5, '0.05'],
    [129900, '1299.00'],
  ])('writes %i cents as %s', (cents, amount) => {
    expect(centsToAmount(cents)).toBe(amount);
  });
});

describe('toPriceField', () => {
  it.each([
    ['13.90', '13,90'],
    ['13.9', '13,90'],
    ['4.79', '4,79'],
    ['', ''],
  ])('shows %p as %p', (amount, field) => {
    expect(toPriceField(amount)).toBe(field);
  });
});

describe('formatBRL', () => {
  it('formats API amounts as Brazilian real', () => {
    expect(formatBRL('45.30')).toBe('R$ 45,30');
  });
});
