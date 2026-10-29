import { budgetSchema } from '@/utils/validation/budget.schema';

function messageFor(budgetAmount: string): string | undefined {
  const result = budgetSchema.safeParse({ budgetAmount });

  return result.success ? undefined : result.error.issues[0].message;
}

describe('budgetSchema', () => {
  it.each([
    ['250,90', '250.90'],
    ['250.90', '250.90'],
    ['1.234,56', '1234.56'],
    ['R$ 80', '80.00'],
    ['  500  ', '500.00'],
  ])('turns %p into the decimal string %p', (text, expected) => {
    expect(budgetSchema.parse({ budgetAmount: text })).toEqual({
      budgetAmount: expected,
    });
  });

  it('accepts both ends of the range the API allows', () => {
    expect(budgetSchema.parse({ budgetAmount: '1' }).budgetAmount).toBe('1.00');
    expect(budgetSchema.parse({ budgetAmount: '999999' }).budgetAmount).toBe(
      '999999.00',
    );
  });

  it.each(['', '   '])('asks for a value when given %p', (text) => {
    expect(messageFor(text)).toBe('Informe o valor do teto.');
  });

  it('rejects text with no digits', () => {
    expect(messageFor('abc')).toBe('Informe um valor válido.');
  });

  it.each(['0,99', '0', '1000000', '999999,01'])(
    'rejects %p as outside R$ 1,00 to R$ 999.999,00',
    (text) => {
      expect(messageFor(text)).toBe(
        'O teto deve ficar entre R$ 1,00 e R$ 999.999,00.',
      );
    },
  );
});
