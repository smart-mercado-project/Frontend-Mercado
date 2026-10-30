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

/**
 * The API mails 32 random bytes as URL-safe Base64 and takes that same string
 * back on reset, so the code is pasted, never typed from memory. Checking its
 * shape here only catches an empty or obviously truncated paste; whether the
 * code is real, spent or expired is the server's answer to give.
 */
const RECOVERY_CODE_MIN_LENGTH = 20;

export const recoveryCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, { error: 'Cole o código que enviamos para o seu e-mail.' })
    .min(RECOVERY_CODE_MIN_LENGTH, {
      error: 'O código parece incompleto. Cole o código inteiro do e-mail.',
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

/**
 * The code and the new password travel to the API in a single call, so they
 * are asked for on a single screen and validated as one form.
 */
export const resetPasswordFormSchema = z
  .object({
    code: recoveryCodeSchema.shape.code,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    error: 'As senhas precisam ser idênticas.',
    path: ['confirmPassword'],
  });

export type RecoveryEmailForm = z.output<typeof recoveryEmailSchema>;
export type ResetPasswordForm = z.output<typeof resetPasswordFormSchema>;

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
