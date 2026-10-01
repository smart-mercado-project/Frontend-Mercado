import { z } from 'zod';

import { emailSchema } from '@/utils/validation/email.schema';
import { passwordSchema } from '@/utils/validation/password.schema';

export const credentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export type Credentials = z.output<typeof credentialsSchema>;
