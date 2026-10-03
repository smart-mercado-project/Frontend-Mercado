import { credentialsSchema } from '@/utils/validation/credentials.schema';

const VALID_PASSWORD = 'abcd1234';

function parse(email: string, password: string) {
  return credentialsSchema.safeParse({ email, password });
}

function messages(result: ReturnType<typeof parse>): string[] {
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe('Registration client-side validation', () => {
  describe('AC01 - accepts valid data (client side)', () => {
    it('AC01 - accepts a valid email and a valid password', () => {
      expect(parse('user@email.com', VALID_PASSWORD).success).toBe(true);
    });

    it('AC01 - trims surrounding spaces from the email', () => {
      const result = parse('  user@email.com  ', VALID_PASSWORD);
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.email).toBe('user@email.com');
    });
  });

  describe('AC02 - rejects invalid email format', () => {
    it.each([
      ['without @', 'useremail.com'],
      ['without domain', 'user@'],
      ['without local part', '@email.com'],
      ['without TLD', 'user@email'],
      ['with inner spaces', 'us er@email.com'],
    ])('AC02 - rejects email %s', (_label, email) => {
      const result = parse(email, VALID_PASSWORD);
      expect(result.success).toBe(false);
      expect(messages(result)).toContain('Enter a valid email address.');
    });
  });

  describe('AC04 - rejects weak password', () => {
    it('AC04 - rejects password with 7 characters (boundary)', () => {
      const result = parse('user@email.com', 'abc1234');
      expect(result.success).toBe(false);
      expect(messages(result)).toContain(
        'Password must be at least 8 characters.',
      );
    });

    it('AC04 - accepts password with exactly 8 characters (boundary)', () => {
      expect(parse('user@email.com', 'abcd1234').success).toBe(true);
    });

    // Expected to FAIL until the password rule requires letters AND numbers
    // (see bug report). Do not weaken these tests to make them pass.
    it('AC04 - rejects password with only letters', () => {
      expect(parse('user@email.com', 'abcdefgh').success).toBe(false);
    });

    it('AC04 - rejects password with only numbers', () => {
      expect(parse('user@email.com', '12345678').success).toBe(false);
    });
  });

  describe('AC05 - rejects empty required fields', () => {
    it('AC05 - rejects empty email', () => {
      const result = parse('', VALID_PASSWORD);
      expect(result.success).toBe(false);
      expect(messages(result)).toContain('Enter your email address.');
    });

    it('AC05 - rejects email with only spaces', () => {
      const result = parse('   ', VALID_PASSWORD);
      expect(result.success).toBe(false);
      expect(messages(result)).toContain('Enter your email address.');
    });

    it('AC05 - rejects empty password', () => {
      const result = parse('user@email.com', '');
      expect(result.success).toBe(false);
      expect(messages(result)).toContain('Enter your password.');
    });

    it('AC05 - rejects both fields empty', () => {
      const result = parse('', '');
      expect(result.success).toBe(false);
      expect(messages(result)).toEqual(
        expect.arrayContaining([
          'Enter your email address.',
          'Enter your password.',
        ]),
      );
    });
  });
});
