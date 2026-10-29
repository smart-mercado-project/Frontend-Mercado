import { loginSchema } from '@/utils/validation/auth.schema';

const valid = { email: 'maria@email.com', password: 'x', remember: false };

function messageFor(input: unknown, field: string): string | undefined {
  const result = loginSchema.safeParse(input);

  if (result.success) return undefined;

  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe('loginSchema', () => {
  it('accepts a valid login and trims the email', () => {
    expect(
      loginSchema.parse({
        ...valid,
        email: '  maria@email.com ',
        remember: true,
      }),
    ).toEqual({ email: 'maria@email.com', password: 'x', remember: true });
  });

  it('asks for the email when blank', () => {
    expect(messageFor({ ...valid, email: '   ' }, 'email')).toBe(
      'Informe seu e-mail.',
    );
  });

  it('rejects a malformed email', () => {
    expect(messageFor({ ...valid, email: 'maria@' }, 'email')).toBe(
      'Informe um e-mail válido.',
    );
  });

  it('asks for the password when empty', () => {
    expect(messageFor({ ...valid, password: '' }, 'password')).toBe(
      'Informe sua senha.',
    );
  });

  it('does not enforce a password length at login', () => {
    expect(loginSchema.safeParse({ ...valid, password: 'a' }).success).toBe(
      true,
    );
  });

  it('requires the remember flag to be a boolean', () => {
    expect(
      loginSchema.safeParse({ ...valid, remember: undefined }).success,
    ).toBe(false);
  });
});
