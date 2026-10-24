import { z } from 'zod';

/**
 * Recovery copy is Portuguese because the Figma screens are, so these schemas
 * carry their own messages instead of reusing the English shared ones.
 */
export const recoveryEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Informe seu e-mail cadastrado.' })
    .pipe(z.email({ error: 'Informe um e-mail válido.' })),
});

export const RECOVERY_CODE_LENGTH = 6;

export const recoveryCodeSchema = z.object({
  code: z.string().regex(new RegExp(`^\d{${RECOVERY_CODE_LENGTH}}$`), {
    error: `Informe os ${RECOVERY_CODE_LENGTH} dígitos do código.`,
  }),
});

/**
 * US001 asks for letters and numbers; the API refuses anything under 12
 * characters, so a shorter password here would only earn a 400 on reset.
 * Kept equal to the sign-up rule, since it is the same password.
 */
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 72;

const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, {
    error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  })
  .max(MAX_PASSWORD_LENGTH, {
    error: `A senha deve ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`,
  })
  .regex(/(?=.*[A-Za-z])(?=.*\d)/, {
    error: 'A senha deve combinar letras e números.',
  });

export const newPasswordFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: 'As senhas precisam ser idênticas.',
    path: ['confirmPassword'],
  });

export type RecoveryEmailForm = z.output<typeof recoveryEmailSchema>;
export type RecoveryCodeForm = z.output<typeof recoveryCodeSchema>;
export type NewPasswordForm = z.output<typeof newPasswordFormSchema>;

export function hasMinimumLength(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function hasLettersAndNumbers(password: string): boolean {
  return /(?=.*[A-Za-z])(?=.*\d)/.test(password);
}

export function passwordsMatch(
  password: string,
  confirmPassword: string,
): boolean {
  return password.length > 0 && password === confirmPassword;
}

/** mario.jorge@email.com -> ma***e@email.com */
export function maskEmail(email: string): string {
  const atIndex = email.lastIndexOf('@');
  if (atIndex <= 0) return email;

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);

  if (local.length <= 3) return `${local.slice(0, 1)}***${domain}`;

  return `${local.slice(0, 2)}***${local.slice(-1)}${domain}`;
}
