import type { ZodType } from 'zod';

import {
  SIGN_UP_BUDGET_DEFAULT,
  SIGN_UP_BUDGET_MAX,
  SIGN_UP_BUDGET_MIN,
  SIGN_UP_BUDGET_PRESETS,
  signUpAccessSchema,
  signUpBudgetSchema,
  signUpCodeSchema,
} from '@/utils/validation/signUp.schema';

function messageFor(
  schema: ZodType,
  input: unknown,
  field: string,
): string | undefined {
  const result = schema.safeParse(input);

  if (result.success) return undefined;

  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe('signUpAccessSchema', () => {
  const valid = {
    name: '  Maria Souza  ',
    email: ' maria@email.com ',
    password: 'senhasegura123',
    confirmPassword: 'senhasegura123',
  };

  it('accepts a valid form and trims name and email', () => {
    expect(signUpAccessSchema.parse(valid)).toEqual({
      name: 'Maria Souza',
      email: 'maria@email.com',
      password: 'senhasegura123',
      confirmPassword: 'senhasegura123',
    });
  });

  it('asks for the name when blank', () => {
    expect(
      messageFor(signUpAccessSchema, { ...valid, name: '  ' }, 'name'),
    ).toBe('Informe seu nome completo.');
  });

  it('rejects a malformed email', () => {
    expect(
      messageFor(signUpAccessSchema, { ...valid, email: 'maria@' }, 'email'),
    ).toBe('Informe um e-mail válido.');
  });

  it('asks for a password when empty', () => {
    expect(
      messageFor(
        signUpAccessSchema,
        { ...valid, password: '', confirmPassword: '' },
        'password',
      ),
    ).toBe('Crie uma senha.');
  });

  it('requires at least 12 characters', () => {
    const password = 'abc12345678';

    expect(
      messageFor(
        signUpAccessSchema,
        { ...valid, password, confirmPassword: password },
        'password',
      ),
    ).toBe('A senha deve ter pelo menos 12 caracteres.');
  });

  it('accepts 72 characters and rejects 73', () => {
    const ok = `a1${'x'.repeat(70)}`;
    const tooLong = `a1${'x'.repeat(71)}`;

    expect(
      signUpAccessSchema.safeParse({
        ...valid,
        password: ok,
        confirmPassword: ok,
      }).success,
    ).toBe(true);
    expect(
      messageFor(
        signUpAccessSchema,
        { ...valid, password: tooLong, confirmPassword: tooLong },
        'password',
      ),
    ).toBe('A senha deve ter no máximo 72 caracteres.');
  });

  it.each(['somenteletrasaqui', '123456789012'])(
    'rejects %p for not mixing letters and numbers',
    (password) => {
      expect(
        messageFor(
          signUpAccessSchema,
          { ...valid, password, confirmPassword: password },
          'password',
        ),
      ).toBe('A senha deve combinar letras e números.');
    },
  );

  it('asks to confirm the password when blank', () => {
    expect(
      messageFor(
        signUpAccessSchema,
        { ...valid, confirmPassword: '' },
        'confirmPassword',
      ),
    ).toBeDefined();
  });

  it('reports a mismatch on the confirmation field', () => {
    expect(
      messageFor(
        signUpAccessSchema,
        { ...valid, confirmPassword: 'outrasenha123' },
        'confirmPassword',
      ),
    ).toBe('As senhas precisam ser idênticas.');
  });
});

describe('signUpBudgetSchema', () => {
  it('accepts both limits', () => {
    expect(
      signUpBudgetSchema.safeParse({ amount: SIGN_UP_BUDGET_MIN }).success,
    ).toBe(true);
    expect(
      signUpBudgetSchema.safeParse({ amount: SIGN_UP_BUDGET_MAX }).success,
    ).toBe(true);
  });

  it('rejects an amount under the minimum', () => {
    expect(
      messageFor(
        signUpBudgetSchema,
        { amount: SIGN_UP_BUDGET_MIN - 1 },
        'amount',
      ),
    ).toBe('O teto mínimo é R$ 50.');
  });

  it('rejects an amount over the maximum', () => {
    expect(
      messageFor(
        signUpBudgetSchema,
        { amount: SIGN_UP_BUDGET_MAX + 1 },
        'amount',
      ),
    ).toBe('O teto máximo é R$ 100000.');
  });

  it('rejects a missing or non-numeric amount', () => {
    expect(messageFor(signUpBudgetSchema, {}, 'amount')).toBe(
      'Informe o valor do teto.',
    );
    expect(messageFor(signUpBudgetSchema, { amount: '500' }, 'amount')).toBe(
      'Informe o valor do teto.',
    );
  });

  it('rejects a fractional amount', () => {
    expect(signUpBudgetSchema.safeParse({ amount: 100.5 }).success).toBe(false);
  });

  it('keeps the default and every preset inside the allowed range', () => {
    for (const amount of [SIGN_UP_BUDGET_DEFAULT, ...SIGN_UP_BUDGET_PRESETS]) {
      expect(signUpBudgetSchema.safeParse({ amount }).success).toBe(true);
    }
  });
});

describe('signUpCodeSchema', () => {
  it('accepts six digits', () => {
    expect(signUpCodeSchema.safeParse({ code: '482910' }).success).toBe(true);
  });

  it.each(['', '12345', '1234567', 'abcdef', '12 456'])(
    'rejects %p',
    (code) => {
      expect(messageFor(signUpCodeSchema, { code }, 'code')).toBe(
        'Informe os 6 dígitos do código.',
      );
    },
  );
});
