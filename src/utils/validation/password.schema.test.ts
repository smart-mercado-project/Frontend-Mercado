import { passwordSchema } from '@/utils/validation/password.schema';

function firstMessage(password: string): string | undefined {
  const result = passwordSchema.safeParse(password);

  return result.success ? undefined : result.error.issues[0].message;
}

describe('passwordSchema (regras de letra e número)', () => {
  it('accepts 8 characters with letters and numbers', () => {
    expect(passwordSchema.safeParse('abcd1234').success).toBe(true);
  });

  it('does not trim, since spaces are part of a password', () => {
    expect(passwordSchema.parse('  abc123  ')).toBe('  abc123  ');
  });

  it('asks for a password when empty', () => {
    expect(firstMessage('')).toBe('Enter your password.');
  });

  it('rejects 7 characters with the minimum-length message', () => {
    expect(firstMessage('abc1234')).toBe(
      'Password must be at least 8 characters.',
    );
  });

  it('requires at least one letter', () => {
    expect(firstMessage('12345678')).toBe(
      'Password must contain at least one letter.',
    );
  });

  it('requires at least one number', () => {
    expect(firstMessage('abcdefgh')).toBe(
      'Password must contain at least one number.',
    );
  });
});
