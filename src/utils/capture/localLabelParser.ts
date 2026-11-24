import type {
  LabelKind,
  LabelLine,
  LabelPrice,
  LabelReading,
} from '@/services/domains/labelReading';
import { centsToAmount } from '@/utils/format/money';

/**
 * The reading the device makes on its own when the API cannot answer: money
 * values, the tallest one as the product price, and a per-kilo, per-litre or
 * per-unit price when one is marked. No dictionaries and no checks, so the
 * result is never more than MEDIUM and always asks the shopper to confirm.
 * It follows the backend's rules for these parts (SPEC 6.3 and 6.10).
 */
export const LOCAL_PARSER_VERSION = 'local-1';

const MAX_CENTS = 999_999;

/** OCR mistakes inside numbers, fixed only in tokens that already hold a digit. */
const DIGIT_LOOKALIKES: Record<string, string> = {
  O: '0',
  I: '1',
  S: '5',
  B: '8',
};

type Line = { text: string; height: number; top: number; left: number };

type Money = {
  cents: number;
  line: Line;
  /** What follows the value on its line, up to the next value. */
  after: string;
};

type UnitMarker = { unit: 'KG' | 'L' | 'UNIT'; per100: boolean };

const UNIT_MARKERS: [RegExp, UnitMarker][] = [
  [/^\s*(\/|POR|CADA)?\s?100\s?G\b/, { unit: 'KG', per100: true }],
  [/^\s*(\/|POR|CADA)?\s?100\s?ML\b/, { unit: 'L', per100: true }],
  [/^\s*(\/\s?|O\s|POR\s)?KG\b/, { unit: 'KG', per100: false }],
  [/^\s*(\/\s?|O\s|POR\s)?(LT|LITRO|L)\b/, { unit: 'L', per100: false }],
  [
    /^\s*(\/\s?|A\s|POR\s)?(UNIDADE|UNID|UND|UN|CADA)\b/,
    { unit: 'UNIT', per100: false },
  ],
];

/** A lookalike letter touching a digit or a decimal separator next to one. */
const LOOKALIKE_IN_NUMBER = /(?<=[\d][.,]?)[OISB]|[OISB](?=[.,]?\d)/g;

/** OCR's readings of 'R$' right before a money value: 'RS 12,49', 'AS9.99'. */
const MISREAD_SYMBOL =
  /\b(?:R[S5]|AS)(?=\s?\d{1,4}(?:\.\d{3})*[,.]\d{2}(?!\d))/g;

/**
 * Uppercase, accents removed, spaces collapsed, 'R$' misread as 'RS', 'R5' or
 * 'AS' before a value put back, and OCR's letters-for-digits fixed inside
 * numbers ('1O,9O' → '10,90'). Only letters touching a digit change, so a
 * marker glued to a price keeps reading as a word: '1,99/LITRO' stays a price
 * per litre, and 'BIS' stays a brand.
 */
export function normalizeLabelText(text: string): string {
  let normalized = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    // Before the digit fix, which would turn 'RS12.49' into 'R512.49'.
    .replace(MISREAD_SYMBOL, 'R$');

  // Each pass can make the next letter touch a digit: '5OO' → '50O' → '500'.
  for (let previous = ''; previous !== normalized;) {
    previous = normalized;
    normalized = normalized.replace(
      LOOKALIKE_IN_NUMBER,
      (letter) => DIGIT_LOOKALIKES[letter],
    );
  }

  return normalized;
}

const WITH_SYMBOL = /R\$\s?(\d{1,4}(?:\.\d{3})*)[,.](\d{2})(?!\d)/g;
const ALONE = /^(\d{1,4})[,.](\d{2})$/;

function moneyIn(line: Line): Money[] {
  const found: { cents: number; start: number; end: number }[] = [];

  for (const match of line.text.matchAll(WITH_SYMBOL)) {
    const cents = Number(match[1].replace(/\./g, '')) * 100 + Number(match[2]);

    found.push({
      cents,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  if (found.length === 0) {
    const alone = line.text.match(ALONE);

    if (alone) {
      found.push({
        cents: Number(alone[1]) * 100 + Number(alone[2]),
        start: 0,
        end: line.text.length,
      });
    }
  }

  return found
    .filter((money) => money.cents > 0 && money.cents <= MAX_CENTS)
    .map((money, index, all) => ({
      cents: money.cents,
      line,
      after: line.text.slice(money.end, all[index + 1]?.start),
    }));
}

function unitMarker(after: string): UnitMarker | null {
  for (const [pattern, marker] of UNIT_MARKERS) {
    if (pattern.test(after)) return marker;
  }

  return null;
}

const tallestFirst = (a: Money, b: Money) => b.line.height - a.line.height;

function emptyReading(kind: LabelKind): LabelReading {
  return {
    kind,
    interpreter: 'LOCAL',
    interpreterVersion: LOCAL_PARSER_VERSION,
    confidence: 'NONE',
    prices: [],
    priceConsistency: 'UNKNOWN',
    warnings: [],
  };
}

export function parseLabelLocally(
  kind: LabelKind,
  lines: readonly LabelLine[],
): LabelReading {
  const normalized: Line[] = lines
    .map((line) => ({
      text: normalizeLabelText(line.text),
      height: line.box.height,
      top: line.box.top,
      left: line.box.left,
    }))
    .filter((line) => line.text.length > 0)
    .sort((a, b) => a.top - b.top || a.left - b.left);

  const money = normalized.flatMap(moneyIn);
  const unitPrices: { money: Money; marker: UnitMarker }[] = [];
  const productPrices: Money[] = [];

  for (const value of money) {
    const marker = unitMarker(value.after);

    if (marker) unitPrices.push({ money: value, marker });
    else productPrices.push(value);
  }

  productPrices.sort(tallestFirst);
  unitPrices.sort((a, b) => tallestFirst(a.money, b.money));

  // A sign shows the price per kilo or unit itself, so its tallest marked
  // value is the price when nothing else is.
  const [main, ...others] =
    productPrices.length > 0 || kind === 'SHELF_LABEL'
      ? productPrices
      : unitPrices.map((unit) => unit.money);

  if (!main) return emptyReading(kind);

  const unit = unitPrices[0];
  // A value printed twice is one choice, not two chips.
  const choices = [...new Set(others.map((other) => other.cents))].filter(
    (cents) => cents !== main.cents,
  );
  const prices: LabelPrice[] = [
    { amount: centsToAmount(main.cents), type: 'REGULAR', selected: true },
    ...choices.map((cents) => ({
      amount: centsToAmount(cents),
      type: 'REGULAR' as const,
      selected: false,
    })),
  ];

  return {
    ...emptyReading(kind),
    confidence: 'MEDIUM',
    prices,
    unitPrice: unit
      ? {
          amount: centsToAmount(
            unit.marker.per100 ? unit.money.cents * 10 : unit.money.cents,
          ),
          unit: unit.marker.unit,
        }
      : undefined,
  };
}
