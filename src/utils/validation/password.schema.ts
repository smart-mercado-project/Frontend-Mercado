import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(1, { error: 'Enter your password.' })
  .pipe(
    z.string().min(8, { error: 'Password must be at least 8 characters.' }),
  );
