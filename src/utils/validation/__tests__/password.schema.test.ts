import { passwordSchema } from '@/utils/validation/password.schema';

describe('passwordSchema', () => {
  it('aceita senha com 8 ou mais caracteres contendo letras e números', () => {
    const result = passwordSchema.safeParse('1234567a');

    expect(result.success).toBe(true);
  });

  it('rejeita string vazia com a mensagem de campo obrigatório', () => {
    const result = passwordSchema.safeParse('');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Enter your password.');
    }
  });

  it('rejeita senha com menos de 8 caracteres com mensagem específica', () => {
    const result = passwordSchema.safeParse('123456a');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        'Password must be at least 8 characters.',
      );
    }
  });

  it('aceita senha exatamente no limite mínimo (8 caracteres)', () => {
    const result = passwordSchema.safeParse('abcd1234');

    expect(result.success).toBe(true);
  });

  it('aceita senhas longas sem limite superior definido', () => {
    const longPassword = 'a1'.repeat(50);
    const result = passwordSchema.safeParse(longPassword);

    expect(result.success).toBe(true);
  });
});
