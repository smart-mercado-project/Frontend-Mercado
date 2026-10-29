import { credentialsSchema } from '@/utils/validation/credentials.schema';

describe('credentialsSchema', () => {
  it('aceita um par de credenciais válido', () => {
    const result = credentialsSchema.safeParse({
      email: 'usuario@mercado.com',
      password: 'senhaSegura123',
    });

    expect(result.success).toBe(true);
  });

  it('reporta erro de email e senha simultaneamente quando ambos são inválidos', () => {
    const result = credentialsSchema.safeParse({
      email: 'email-invalido',
      password: '123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toEqual(expect.arrayContaining(['email', 'password']));
    }
  });

  it('rejeita quando campos obrigatórios estão ausentes', () => {
    const result = credentialsSchema.safeParse({});

    expect(result.success).toBe(false);
  });
});
