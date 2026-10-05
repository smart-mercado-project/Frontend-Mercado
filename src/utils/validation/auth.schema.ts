import { z } from 'zod';

const authEmailSchema = z
  .string()
  .trim()
  .min(1, { error: 'Informe seu e-mail.' })
  .pipe(z.email({ error: 'Informe um e-mail válido.' }));

export const loginSchema = z.object({
  email: authEmailSchema,
  password: z.string().min(1, { error: 'Informe sua senha.' }),
  remember: z.boolean(),
});

export type LoginValues = z.output<typeof loginSchema>;
