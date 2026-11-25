import { z } from 'zod';

import {
  exceedsDecimalScale,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';

/** Column scales the API carries: money is 14,2 and quantity is 18,6. */
const MONEY_SCALE = 2;
const QUANTITY_SCALE = 6;

type DecimalFieldOptions = {
  requiredError: string;
  invalidError: string;
  rangeError: string;
  precisionError: string;
  min: number;
  max: number;
  scale: number;
};

/**
 * Inputs hand over text, so each numeric field parses once and reports a single
 * message. The output is the decimal string the API carries, never a float.
 */
function decimalField({
  requiredError,
  invalidError,
  rangeError,
  precisionError,
  min,
  max,
  scale,
}: DecimalFieldOptions) {
  return z.string().transform((text, ctx) => {
    if (!text.trim()) {
      ctx.addIssue({ code: 'custom', message: requiredError });

      return z.NEVER;
    }

    if (text.includes('-')) {
      ctx.addIssue({ code: 'custom', message: rangeError });

      return z.NEVER;
    }

    if (exceedsDecimalScale(text, scale)) {
      ctx.addIssue({ code: 'custom', message: precisionError });

      return z.NEVER;
    }

    const value = parseDecimalInput(text);

    if (value === null) {
      ctx.addIssue({ code: 'custom', message: invalidError });

      return z.NEVER;
    }

    if (value < min || value > max) {
      ctx.addIssue({ code: 'custom', message: rangeError });

      return z.NEVER;
    }

    return toDecimalString(value, scale);
  });
}

/** Trimmed free text that becomes undefined when the shopper leaves it empty. */
function optionalText(max: number, maxError: string) {
  return z.string().transform((text, ctx) => {
    const trimmed = text.trim();

    if (!trimmed) return undefined;

    if (trimmed.length > max) {
      ctx.addIssue({ code: 'custom', message: maxError });

      return z.NEVER;
    }

    return trimmed;
  });
}

const BARCODE_LENGTHS = [8, 12, 13, 14];

/** True for the digit lengths GTIN-8, GTIN-12, GTIN-13 and GTIN-14 produce. */
export function isSupportedIdentifier(value: string): boolean {
  const digits = value.replace(/\D/g, '');

  return digits.length > 0 && BARCODE_LENGTHS.includes(digits.length);
}

/**
 * One search box serves both lookups: a run of digits is read as a barcode,
 * anything else searches the catalog by text.
 */
export const productSearchSchema = z.object({
  query: z.string().transform((text, ctx) => {
    const trimmed = text.trim();

    if (!trimmed) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe um nome ou código de barras.',
      });

      return z.NEVER;
    }

    const digitsOnly = /^[\d\s-]+$/.test(trimmed);

    if (digitsOnly && !isSupportedIdentifier(trimmed)) {
      ctx.addIssue({
        code: 'custom',
        message: 'O código de barras deve ter 8, 12, 13 ou 14 dígitos.',
      });

      return z.NEVER;
    }

    if (!digitsOnly && trimmed.length < 2) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe ao menos dois caracteres para buscar.',
      });

      return z.NEVER;
    }

    return trimmed;
  }),
});

/**
 * What the shopper confirms before a line enters the cart, shaped as the API's
 * add and update payloads. Units travel as codes, which is how the API
 * identifies them.
 *
 * Package contents are optional but paired: a quantity without its unit is not
 * a content. They are what lets the server derive a price per kilo.
 */
export const cartItemSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: 'Informe o nome do produto.' })
      .max(200, { error: 'Use no máximo 200 caracteres.' }),
    brand: optionalText(120, 'Use no máximo 120 caracteres na marca.'),
    variant: optionalText(160, 'Use no máximo 160 caracteres na variação.'),
    packageQuantity: z.string().transform((text, ctx) => {
      if (!text.trim()) return undefined;

      if (text.includes('-')) {
        ctx.addIssue({
          code: 'custom',
          message: 'O conteúdo deve ser maior que zero.',
        });

        return z.NEVER;
      }

      if (exceedsDecimalScale(text, QUANTITY_SCALE)) {
        ctx.addIssue({
          code: 'custom',
          message: 'O conteúdo deve ter no máximo 6 casas decimais.',
        });

        return z.NEVER;
      }

      const value = parseDecimalInput(text);

      if (value === null) {
        ctx.addIssue({
          code: 'custom',
          message: 'Informe um conteúdo válido.',
        });

        return z.NEVER;
      }

      if (value <= 0 || value > 999999) {
        ctx.addIssue({
          code: 'custom',
          message: 'O conteúdo deve ser maior que zero.',
        });

        return z.NEVER;
      }

      return toDecimalString(value, QUANTITY_SCALE);
    }),
    packageUnit: z.string(),
    quantity: decimalField({
      requiredError: 'Informe a quantidade.',
      invalidError: 'Informe uma quantidade válida.',
      rangeError: 'A quantidade deve ficar entre 0,001 e 9.999.',
      precisionError: 'A quantidade deve ter no máximo 6 casas decimais.',
      min: 0.001,
      max: 9999,
      scale: QUANTITY_SCALE,
    }),
    unit: z.string().min(1, { error: 'Selecione a unidade.' }),
    priceAmount: decimalField({
      requiredError: 'Informe o preço da prateleira.',
      invalidError: 'Informe um preço válido.',
      rangeError: 'O preço deve ficar entre R$ 0,01 e R$ 99.999,00.',
      precisionError: 'O preço deve ter no máximo 2 casas decimais.',
      min: 0.01,
      max: 99999,
      scale: MONEY_SCALE,
    }),
  })
  // Quantity and unit form one content; neither stands alone. The error goes
  // on the half that is missing, and runs even when other fields failed, so
  // one submit names everything left to fill in. Only truthiness is read, so
  // a quantity that failed to parse still counts as given.
  .superRefine(
    (values, ctx) => {
      if (values.packageQuantity && !values.packageUnit) {
        ctx.addIssue({
          code: 'custom',
          message: 'Escolha a unidade.',
          path: ['packageUnit'],
        });
      }
      if (!values.packageQuantity && values.packageUnit) {
        ctx.addIssue({
          code: 'custom',
          message: 'Informe o conteúdo.',
          path: ['packageQuantity'],
        });
      }
    },
    { when: () => true },
  );

export type ProductSearchValues = z.output<typeof productSearchSchema>;
export type CartItemInput = z.input<typeof cartItemSchema>;
export type CartItemValues = z.output<typeof cartItemSchema>;
