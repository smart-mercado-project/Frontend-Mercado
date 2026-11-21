import { signUpAccessSchema } from '@/utils/validation/signUp.schema';

const form = {
  name: 'Mário Jorge',
  email: 'mario@example.com',
  password: 'senhaboademais1',
  confirmPassword: 'senhaboademais1',
  acceptedTerms: true,
};

describe('signUpAccessSchema', () => {
  it('lets through a form that is filled and accepted', () => {
    expect(signUpAccessSchema.safeParse(form).success).toBe(true);
  });

  /**
   * No account exists without the acceptance, so the form is where it is
   * stopped: nothing is mailed and no pending registration is created.
   */
  it('refuses to go on without the acceptance', () => {
    const parsed = signUpAccessSchema.safeParse({
      ...form,
      acceptedTerms: false,
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path).toEqual(['acceptedTerms']);
    expect(parsed.error?.issues[0]?.message).toBe(
      'Aceite os termos de uso e a política de privacidade.',
    );
  });

  it('still refuses when the acceptance is simply absent', () => {
    const { acceptedTerms, ...withoutAcceptance } = form;
    void acceptedTerms;

    expect(signUpAccessSchema.safeParse(withoutAcceptance).success).toBe(false);
  });
});
