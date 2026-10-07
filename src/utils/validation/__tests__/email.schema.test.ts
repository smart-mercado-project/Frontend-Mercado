import { emailSchema } from '@/utils/validation/email.schema';

describe('emailSchema', () => {
  it('aceita um e-mail válido', () => {
    const result = emailSchema.safeParse('usuario@mercado.com');

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe('usuario@mercado.com');
    }
  });

  it('remove espaços em branco nas extremidades antes de validar', () => {
    const result = emailSchema.safeParse('  usuario@mercado.com  ');

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe('usuario@mercado.com');
    }
  });

  it('rejeita string vazia com mensagem específica', () => {
    const result = emailSchema.safeParse('');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        'Enter your email address.',
      );
    }
  });

  it('rejeita string contendo apenas espaços', () => {
    const result = emailSchema.safeParse('   ');

    expect(result.success).toBe(false);
  });

  it.each([
    'usuario',
    'usuario@',
    '@mercado.com',
    'usuario@mercado',
    'usuario @mercado.com',
  ])('rejeita formato inválido: %s', (value: string) => {
    const result = emailSchema.safeParse(value);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        'Enter a valid email address.',
      );
    }
  });

  it('rejeita valores que não são string', () => {
    const result = emailSchema.safeParse(12345);

    expect(result.success).toBe(false);
  });
});
