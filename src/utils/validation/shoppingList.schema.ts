import { z } from 'zod';

import { parseDecimalInput, toDecimalString } from '@/utils/format/number';

export const shoppingListNameSchema = z
  .string()
  .trim()
  .max(60, { error: 'O nome pode ter no máximo 60 caracteres.' });

const SHOPPING_LIST_UNITS = ['G', 'KG', 'ML', 'L', 'UNIT', 'PACKAGE'] as const;

export const shoppingListItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Informe o nome do item.' })
    .max(200, { error: 'O nome pode ter no máximo 200 caracteres.' }),
  quantity: z.string().transform((text, ctx) => {
    if (text.trim().startsWith('-')) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe uma quantidade maior que zero.',
      });

      return z.NEVER;
    }

    const value = parseDecimalInput(text);

    if (value === null || value <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe uma quantidade maior que zero.',
      });

      return z.NEVER;
    }

    if (value > 999999) {
      ctx.addIssue({
        code: 'custom',
        message: 'A quantidade máxima é 999999.',
      });

      return z.NEVER;
    }

    return toDecimalString(value, 6);
  }),
  unit: z.enum(SHOPPING_LIST_UNITS, {
    error: 'Selecione uma unidade válida.',
  }),
  category: z.string().trim().nullable().optional(),
});

export type ShoppingListItemInput = z.input<typeof shoppingListItemSchema>;
export type ShoppingListItemValues = z.output<typeof shoppingListItemSchema>;
