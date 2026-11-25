import { z } from 'zod';

import {
  exceedsDecimalScale,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';

/** Money is a 14,2 column in the API, so the ceiling carries two decimals. */
const MONEY_SCALE = 2;

/**
 * The ceiling the shopper sets for the trip. It never blocks the cart: it only
 * gives the summary something to measure against, which is what makes the
 * percentage and the remaining amount appear.
 */
export const budgetSchema = z.object({
  budgetAmount: z.string().transform((text, ctx) => {
    if (!text.trim()) {
      ctx.addIssue({ code: 'custom', message: 'Informe o valor do teto.' });

      return z.NEVER;
    }

    if (text.includes('-')) {
      ctx.addIssue({
        code: 'custom',
        message: 'O teto deve ficar entre R$ 1,00 e R$ 999.999,00.',
      });

      return z.NEVER;
    }

    if (exceedsDecimalScale(text, MONEY_SCALE)) {
      ctx.addIssue({
        code: 'custom',
        message: 'O teto deve ter no máximo 2 casas decimais.',
      });

      return z.NEVER;
    }

    const value = parseDecimalInput(text);

    if (value === null) {
      ctx.addIssue({ code: 'custom', message: 'Informe um valor válido.' });

      return z.NEVER;
    }

    if (value < 1 || value > 999999) {
      ctx.addIssue({
        code: 'custom',
        message: 'O teto deve ficar entre R$ 1,00 e R$ 999.999,00.',
      });

      return z.NEVER;
    }

    return toDecimalString(value, MONEY_SCALE);
  }),
});

export type BudgetInput = z.input<typeof budgetSchema>;
export type BudgetValues = z.output<typeof budgetSchema>;
