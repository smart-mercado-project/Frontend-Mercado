import type { ZodType } from 'zod';

import {
  RECOVERY_CODE_LENGTH,
  hasLettersAndNumbers,
  hasMinimumLength,
  maskEmail,
  newPasswordFormSchema,
  passwordsMatch,
  recoveryCodeSchema,
  recoveryEmailSchema,
} from '@/utils/validation/passwordRecovery.schema';

function messageFor(
  schema: ZodType,
  input: unknown,
  field: string,
): string | undefined {
  const result = schema.safeParse(input);

  if (result.success) return undefined;

  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe('recoveryEmailSchema', () => {
  it('trims a valid email', () => {
    expect(recoveryEmailSchema.parse({ email: ' a@b.com ' })).toEqual({
      email: 'a@b.com',
    });
  });

  it('asks for the registered email when blank', () => {
    expect(messageFor(recoveryEmailSchema, { email: ' ' }, 'email')).toBe(
      'Informe seu e-mail cadastrado.',
    );
  });

  it('rejects a malformed email', () => {
    expect(messageFor(recoveryEmailSchema, { email: 'a@' }, 'email')).toBe(
      'Informe um e-mail válido.',
    );
  });
});

describe('recoveryCodeSchema', () => {
  it('uses a six-digit code', () => {
    expect(RECOVERY_CODE_LENGTH).toBe(6);
  });

  // A regression guard: the pattern is built inside a template literal, where
  // an unescaped \d silently becomes a literal "d" and rejects real codes.
  it('accepts a code made of six digits', () => {
    expect(recoveryCodeSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(recoveryCodeSchema.safeParse({ code: '000000' }).success).toBe(true);
  });

  it.each(['12345', '1234567', 'abcdef', 'dddddd', '12 456', ''])(
    'rejects %p',
    (code) => {
      expect(messageFor(recoveryCodeSchema, { code }, 'code')).toBe(
        'Informe os 6 dígitos do código.',
      );
    },
  );
});

describe('newPasswordFormSchema', () => {
  const valid = { password: 'senha1234', confirmPassword: 'senha1234' };

  it('accepts a matching password with letters and numbers', () => {
    expect(newPasswordFormSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects fewer than 8 characters', () => {
    expect(
      messageFor(
        newPasswordFormSchema,
        { password: 'ab1', confirmPassword: 'ab1' },
        'password',
      ),
    ).toBe('A senha deve ter pelo menos 8 caracteres.');
  });

  it.each(['somenteletras', '12345678'])(
    'rejects %p for not mixing letters and numbers',
    (password) => {
      expect(
        messageFor(
          newPasswordFormSchema,
          { password, confirmPassword: password },
          'password',
        ),
      ).toBe('A senha deve combinar letras e números.');
    },
  );

  it('reports a mismatch on the confirmation field', () => {
    expect(
      messageFor(
        newPasswordFormSchema,
        { ...valid, confirmPassword: 'outra1234' },
        'confirmPassword',
      ),
    ).toBe('As senhas precisam ser idênticas.');
  });
});

describe('password rule helpers', () => {
  it('hasMinimumLength switches at 8 characters', () => {
    expect(hasMinimumLength('1234567')).toBe(false);
    expect(hasMinimumLength('12345678')).toBe(true);
  });

  it('hasLettersAndNumbers needs both kinds', () => {
    expect(hasLettersAndNumbers('abc')).toBe(false);
    expect(hasLettersAndNumbers('123')).toBe(false);
    expect(hasLettersAndNumbers('abc123')).toBe(true);
  });

  it('passwordsMatch is false for two empty strings', () => {
    expect(passwordsMatch('', '')).toBe(false);
    expect(passwordsMatch('abc123', 'abc123')).toBe(true);
    expect(passwordsMatch('abc123', 'abc124')).toBe(false);
  });
});

describe('maskEmail', () => {
  it('keeps two characters, hides the rest of the name and keeps the last', () => {
    expect(maskEmail('mario.jorge@email.com')).toBe('ma***e@email.com');
  });

  it('keeps only the first character of a short name', () => {
    expect(maskEmail('ana@email.com')).toBe('a***@email.com');
  });

  it('returns the text untouched when there is no usable local part', () => {
    expect(maskEmail('sem-arroba')).toBe('sem-arroba');
    expect(maskEmail('@email.com')).toBe('@email.com');
  });
});
