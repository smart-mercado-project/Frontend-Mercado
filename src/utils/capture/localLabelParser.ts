import type {
  LabelKind,
  LabelLine,
  LabelPrice,
  LabelReading,
} from '@/services/domains/labelReading';
import { centsToAmount } from '@/utils/format/money';

/**
 * The reading the device makes before the API answers, or when it cannot:
 * money values, the tallest one as the product price, a per-kilo, per-litre
 * or per-unit price when one is marked, and the name and contents printed
 * above the price. No dictionaries and no checks, so abbreviations and brands
 * stay as printed, the result is never more than MEDIUM and always asks the
 * shopper to confirm. It follows the backend's rules for these parts (SPEC 6.3
 * and 6.10).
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

type Line = {
  /** As printed, for showing: accents and case kept. */
  raw: string;
  /** Normalized, for reading. */
  text: string;
  height: number;
  top: number;
  left: number;
};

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

const MEMBER = /\b(?:CLUBE|CARTAO|FIDELIDADE|APP|SOCIO|ASSINANTE)\b/;
const MULTIBUY =
  /\b(?:LEVE|PAGUE)\b|\bNA COMPRA DE\b|\b\d+\s?(?:UN|UNIDADES) POR\b/;
/** Words a label prints around a price, never a product name on their own. */
const LABEL_WORDS = new Set([
  'R$',
  'PRECO',
  'OFERTA',
  'PROMOCAO',
  'POR',
  'DE',
  'KG',
  'UN',
  'UND',
  'UNID',
  'CADA',
  'LEVE',
  'PAGUE',
  'CLUBE',
  'CARTAO',
  'APP',
  'LITRO',
  'O',
  'A',
  'NORMAL',
  'ATE',
  'VALIDADE',
  'VAREJO',
  'ATACADO',
]);
const CONNECTORS = new Set([
  'DE',
  'DA',
  'DO',
  'DAS',
  'DOS',
  'E',
  'COM',
  'SEM',
  'PARA',
  'EM',
]);
const CONTENT = /^(\d+(?:[.,]\d+)?)(KG|GR|G|ML|LT|L|UND|UN)$/;
const MULTIPACK = /^(\d+)X(\d+(?:[.,]\d+)?)(KG|GR|G|ML|LT|L)$/;
const MULTIPLIER = /^(\d+)X$/;
const NUMBER = /^\d+(?:[.,]\d+)?$/;
const UNIT_WORD = /^(KG|GR|G|ML|LT|L|UND|UN)$/;
const NOISE = /^(?:R\$|\$|\d{5,}|[\d.,/]+|[^\p{L}\d]+)$/u;

type Word = { raw: string; text: string };

const LETTER = /\p{L}/gu;
const letterCount = (text: string) => text.match(LETTER)?.length ?? 0;

/** A line that reads as part of a product name. */
function isNameLine(line: Line, money: readonly Money[]): boolean {
  const { text } = line;

  if (
    MEMBER.test(text) ||
    MULTIBUY.test(text) ||
    money.some((value) => value.line === line)
  ) {
    return false;
  }

  const letters = letterCount(text);
  const visible = text.replace(/\s/g, '').length;

  return (
    letters >= 3 &&
    letters / visible >= 0.6 &&
    !text.split(' ').every((word) => LABEL_WORDS.has(word))
  );
}

function wordsOf(line: Line): Word[] {
  const raw = line.raw.trim().split(/\s+/);
  const text = line.text.split(' ');

  return text.map((word, index) => ({
    raw: raw.length === text.length ? raw[index] : word,
    text: word,
  }));
}

const decimal = (printed: string) => Number(printed.replace(',', '.'));

function unitCode(printed: string): string {
  if (printed === 'GR') return 'G';
  if (printed === 'LT') return 'L';
  if (printed === 'UN' || printed === 'UND') return 'UNIT';

  return printed;
}

/** Portuguese title case; short words without a vowel read as codes. */
function displayName(words: readonly Word[]): string | undefined {
  const shown = words.map((word, index) => {
    const lower = word.raw.toLocaleLowerCase('pt-BR');

    if (index > 0 && CONNECTORS.has(word.text)) return lower;
    if (word.text.length <= 3 && !/[AEIOU]/.test(word.text)) {
      return word.raw.toLocaleUpperCase('pt-BR');
    }

    return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
  });
  const name = shown.join(' ').trim();

  return name.length < 2 ? undefined : name;
}

/**
 * The name and contents printed above the price: the first name line over
 * it, joined with the next one when that is the same size, with the contents
 * ('500ML', '2X100G', '5 KG') and the codes and numbers taken out.
 */
function productIn(
  lines: readonly Line[],
  money: readonly Money[],
  price: Line,
): LabelReading['product'] {
  const names = lines.filter((line) => isNameLine(line, money));
  const above = (line: Line) =>
    line.top + line.height / 2 < price.top + price.height / 2;
  const first = names.find(above) ?? names[0];

  if (!first) return undefined;

  const words = wordsOf(first);
  const next = lines[lines.indexOf(first) + 1];

  if (
    next &&
    names.includes(next) &&
    Math.abs(next.height - first.height) <= 0.15 * first.height &&
    above(next)
  ) {
    words.push(...wordsOf(next));
  }

  let quantity: number | undefined;
  let unit = '';
  let content: [number, number] | undefined;

  words.forEach((word, index) => {
    const multipack = word.text.match(MULTIPACK);
    const single = word.text.match(CONTENT);
    const following = words[index + 1]?.text ?? '';

    if (multipack) {
      quantity = decimal(multipack[1]) * decimal(multipack[2]);
      unit = unitCode(multipack[3]);
      content = [index, index + 1];
    } else if (single) {
      quantity = decimal(single[1]);
      unit = unitCode(single[2]);
      content = [index, index + 1];

      const times = index > 0 ? words[index - 1].text.match(MULTIPLIER) : null;

      if (times) {
        quantity *= decimal(times[1]);
        content = [index - 1, index + 1];
      }
    } else if (NUMBER.test(word.text) && UNIT_WORD.test(following)) {
      quantity = decimal(word.text);
      unit = unitCode(following);
      content = [index, index + 2];
    }
  });

  const counted = content && quantity !== undefined && quantity > 0;
  const named = words
    .filter(
      (_, index) => !(counted && index >= content![0] && index < content![1]),
    )
    .filter((word) => !NOISE.test(word.text));
  const name = displayName(named);

  if (!name) return undefined;

  return {
    name,
    ...(counted
      ? { packageContent: { quantity: String(quantity), unit } }
      : {}),
  };
}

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
      raw: line.text,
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

  const product = productIn(normalized, money, main.line);

  return {
    ...emptyReading(kind),
    confidence: 'MEDIUM',
    ...(product ? { product } : {}),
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
