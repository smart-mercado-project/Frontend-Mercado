import { emailSchema } from '@/utils/validation/email.schema';

describe('emailSchema', () => {
  it('trims surrounding whitespace from a valid address', () => {
    expect(emailSchema.parse('  maria@email.com  ')).toBe('maria@email.com');
  });

  it.each(['', '   '])('asks for an address when given %p', (value) => {
    const result = emailSchema.safeParse(value);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Enter your email address.');
    }
  });

  it.each(['maria', 'maria@', '@email.com', 'maria@email'])(
    'rejects the malformed address %p',
    (value) => {
      const result = emailSchema.safeParse(value);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(
          'Enter a valid email address.',
        );
      }
    },
  );
});
