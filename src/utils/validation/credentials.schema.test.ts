import { credentialsSchema } from '@/utils/validation/credentials.schema';

describe('credentialsSchema', () => {
  it('accepts a valid pair and trims only the email', () => {
    expect(
      credentialsSchema.parse({
        email: ' maria@email.com ',
        password: 'senha1234',
      }),
    ).toEqual({ email: 'maria@email.com', password: 'senha1234' });
  });

  it('reports the email and password problems on their own fields', () => {
    const result = credentialsSchema.safeParse({
      email: 'invalido',
      password: '123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const firstByField: Record<string, string> = {};

      for (const issue of result.error.issues) {
        const field = String(issue.path[0]);

        firstByField[field] ??= issue.message;
      }

      expect(firstByField).toEqual({
        email: 'Enter a valid email address.',
        password: 'Password must be at least 8 characters.',
      });
    }
  });

  it('does not report password errors for a valid password', () => {
    const result = credentialsSchema.safeParse({
      email: 'invalido',
      password: 'senha1234',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual([
        'email',
      ]);
    }
  });
});
