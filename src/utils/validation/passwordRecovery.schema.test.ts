import {
  maskEmail,
  recoveryCodeSchema,
  resetPasswordFormSchema,
} from '@/utils/validation/passwordRecovery.schema';

/** 32 random bytes as URL-safe Base64, the shape the API mails. */
const EMAILED_CODE = 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFiY2RlZmdoaWpr';

const accepts = (code: string) =>
  recoveryCodeSchema.safeParse({ code }).success;

describe('recoveryCodeSchema', () => {
  it('accepts the code the API actually mails', () => {
    expect(accepts(EMAILED_CODE)).toBe(true);
  });

  it('accepts a code pasted with the whitespace an e-mail adds', () => {
    expect(accepts(`  ${EMAILED_CODE}\n`)).toBe(true);
  });

  it('refuses nothing at all', () => {
    expect(accepts('')).toBe(false);
    expect(accepts('   ')).toBe(false);
  });

  it('refuses a paste that stopped halfway', () => {
    expect(accepts('Zm9vYmFy')).toBe(false);
  });
});

describe('resetPasswordFormSchema', () => {
  const form = {
    code: EMAILED_CODE,
    password: 'senhaboademais1',
    confirmPassword: 'senhaboademais1',
  };

  it('takes the code and the new password together, as the API does', () => {
    expect(resetPasswordFormSchema.safeParse(form).success).toBe(true);
  });

  it('refuses a password the API would refuse anyway', () => {
    const parsed = resetPasswordFormSchema.safeParse({
      ...form,
      password: 'curta1',
      confirmPassword: 'curta1',
    });

    expect(parsed.success).toBe(false);
  });

  it('points a mismatch at the field the shopper must fix', () => {
    const parsed = resetPasswordFormSchema.safeParse({
      ...form,
      confirmPassword: 'outrasenha123',
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });
});

describe('maskEmail', () => {
  it('shows enough of the address to recognise it, and no more', () => {
    expect(maskEmail('mario.jorge@email.com')).toBe('ma***e@email.com');
  });

  it('leaves an address it cannot read alone', () => {
    expect(maskEmail('sem-arroba')).toBe('sem-arroba');
  });
});
