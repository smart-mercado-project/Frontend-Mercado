import { z } from 'zod';

export const SIGN_UP_MIN_PASSWORD_LENGTH = 12;
export const SIGN_UP_MAX_PASSWORD_LENGTH = 72;

export const SIGN_UP_CODE_LENGTH = 6;
/** The API's limits for the emailed code. */
export const SIGN_UP_CODE_VALIDITY_MINUTES = 10;
export const SIGN_UP_RESEND_INTERVAL_MS = 30_000;

// Limites provisórios, o Figma não os define.
export const SIGN_UP_BUDGET_MIN = 50;
export const SIGN_UP_BUDGET_MAX = 100000;
export const SIGN_UP_BUDGET_STEP = 50;
export const SIGN_UP_BUDGET_DEFAULT = 1200;
export const SIGN_UP_BUDGET_PRESETS = [600, 1000, 1500, 2000] as const;

export const signUpBudgetSchema = z.object({
  amount: z
    .number({ error: 'Informe o valor do teto.' })
    .int()
    .min(SIGN_UP_BUDGET_MIN, { error: 'O teto mínimo é R$ 50.' })
    .max(SIGN_UP_BUDGET_MAX, { error: 'O teto máximo é R$ 100000.' }),
});

export const signUpCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, {
    error: 'Informe os 6 dígitos do código.',
  }),
});

const emailSchema = z
  .string()
  .trim()
  .min(1, { error: 'Informe seu e-mail.' })
  .pipe(z.email({ error: 'Informe um e-mail válido.' }));

const passwordSchema = z
  .string()
  .min(1, { error: 'Crie uma senha.' })
  .min(SIGN_UP_MIN_PASSWORD_LENGTH, {
    error: `A senha deve ter pelo menos ${SIGN_UP_MIN_PASSWORD_LENGTH} caracteres.`,
  })
  .max(SIGN_UP_MAX_PASSWORD_LENGTH, {
    error: `A senha deve ter no máximo ${SIGN_UP_MAX_PASSWORD_LENGTH} caracteres.`,
  })
  .regex(/(?=.*[A-Za-z])(?=.*\d)/, {
    error: 'A senha deve combinar letras e números.',
  });

export const signUpAccessSchema = z
  .object({
    name: z.string().trim().min(1, { error: 'Informe seu nome completo.' }),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, { error: 'Confirme sua senha.' }),
    /** No account exists without this, so the form refuses to submit. */
    acceptedTerms: z.boolean().refine((accepted) => accepted, {
      error: 'Aceite os termos de uso e a política de privacidade.',
    }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: 'As senhas precisam ser idênticas.',
    path: ['confirmPassword'],
  });

export type SignUpAccessForm = z.output<typeof signUpAccessSchema>;
export type SignUpBudgetForm = z.output<typeof signUpBudgetSchema>;
export type SignUpCodeForm = z.output<typeof signUpCodeSchema>;
