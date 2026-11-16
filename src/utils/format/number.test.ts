import {
  formatCurrencyBRL,
  formatQuantity,
  formatStoredDecimal,
  formatUnitRate,
  parseDecimalInput,
} from '@/utils/format/number';

/** Intl separates the currency symbol with a non-breaking space. */
const NBSP = new RegExp(String.fromCharCode(160), 'g');

describe('parseDecimalInput', () => {
  it.each([
    ['12,90', 12.9],
    ['12.90', 12.9],
    ['2', 2],
    ['0,001', 0.001],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
  ])('reads %p as %p', (text, expected) => {
    expect(parseDecimalInput(text)).toBe(expected);
  });

  it('ignores characters a keypad cannot produce', () => {
    expect(parseDecimalInput('R$ 8,50')).toBe(8.5);
    expect(parseDecimalInput('  7,25  ')).toBe(7.25);
  });

  it('drops a sign, since prices and quantities are never negative', () => {
    // A decimal keypad has no minus key, so this is a documented consequence of
    // stripping everything but digits and separators rather than a reachable path.
    expect(parseDecimalInput('-5')).toBe(5);
  });

  it('treats the last separator as the decimal one', () => {
    // Documented tradeoff: '1.234' is read as a decimal, not as thousands.
    expect(parseDecimalInput('1.234')).toBe(1.234);
  });

  it('accepts a value with no whole part', () => {
    expect(parseDecimalInput(',50')).toBe(0.5);
  });

  it.each([
    ['', null],
    ['abc', null],
    ['   ', null],
    ['R$', null],
  ])('returns null for %p', (text, expected) => {
    expect(parseDecimalInput(text)).toBe(expected);
  });
});

describe('formatUnitRate', () => {
  it.each([
    [5.18, 'kg', 'R$ 5,18 por kg'],
    [0.6725, 'lavagem', 'R$ 0,67 por lavagem'],
    [1.2, 'un', 'R$ 1,20 por un'],
  ])('reads %p per %s as "%s", always with cents', (amount, symbol, text) => {
    expect(formatUnitRate(amount, symbol).replace(NBSP, ' ')).toBe(text);
  });
});

describe('formatCurrencyBRL', () => {
  it('formats as pt-BR currency', () => {
    expect(formatCurrencyBRL(13.9).replace(NBSP, ' ')).toBe('R$ 13,90');
    expect(formatCurrencyBRL(1234.5).replace(NBSP, ' ')).toBe('R$ 1.234,50');
  });

  it('rounds to two decimals', () => {
    expect(formatCurrencyBRL(7.142857).replace(NBSP, ' ')).toBe('R$ 7,14');
  });

  it('formats zero', () => {
    expect(formatCurrencyBRL(0).replace(NBSP, ' ')).toBe('R$ 0,00');
  });
});

describe('formatQuantity', () => {
  it('drops trailing zeros', () => {
    expect(formatQuantity(2)).toBe('2');
  });

  it('keeps up to three decimals with a comma', () => {
    expect(formatQuantity(0.5)).toBe('0,5');
    expect(formatQuantity(1.25)).toBe('1,25');
  });

  it('groups thousands', () => {
    expect(formatQuantity(1500)).toBe('1.500');
  });
});

describe('formatStoredDecimal', () => {
  it('drops the padding the API stores', () => {
    expect(formatStoredDecimal('500.000000')).toBe('500');
    expect(formatStoredDecimal('4.000000')).toBe('4');
  });

  it('keeps a whole number whose zeros are not padding', () => {
    expect(formatStoredDecimal('500')).toBe('500');
    expect(formatStoredDecimal('100')).toBe('100');
  });

  it('keeps the decimals that carry a value, with a comma', () => {
    expect(formatStoredDecimal('1.500000')).toBe('1,5');
    expect(formatStoredDecimal('0.250000')).toBe('0,25');
  });

  it('answers empty for nothing stored', () => {
    expect(formatStoredDecimal(undefined)).toBe('');
    expect(formatStoredDecimal('')).toBe('');
  });
});
