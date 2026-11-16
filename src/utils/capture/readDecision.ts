import type { LabelReading } from '@/services/domains/labelReading';
import type { ProduceGuess, ProduceUnit } from '@/services/domains/produce';

/** What one photo said, gathered from both readings of it. */
export type ReadInput = {
  /** The text reading, when the photo had any and it could be read. */
  reading?: LabelReading;
  /** The label was framed for a product already on screen. */
  forProduct?: boolean;
  /** The code printed in the photo names a catalog product. */
  catalogProduct?: boolean;
  /** The produce model's top answer, when it ran. */
  guess?: ProduceGuess | null;
  /** The model's "not found" class and preselection threshold. */
  notFoundLabel?: string;
  preselect?: number;
};

/** A produce item the card is filled with. */
export type ProduceChoice = {
  slug: string;
  /** The species the model saw, when the identity came from the photo. */
  species?: string;
  /** The name the sign or the list gave, if any. */
  name?: string;
  price?: string;
  unit?: ProduceUnit;
};

/**
 * Where the photo goes:
 * - `label`: the shelf-label flow (a catalog product, or a label to fill the form);
 * - `produce`: the produce card, `from` the photo or the sign;
 * - `signLine`: a sign whose name the API did not match, as a manual line;
 * - `signForm`: a sign without a name, to the form with its price;
 * - `nothing`: nothing usable was read.
 */
export type ReadDecision =
  | { kind: 'label' }
  | { kind: 'produce'; from: 'camera' | 'sign'; produce: ProduceChoice }
  | { kind: 'signLine'; name: string; price?: string; unit?: ProduceUnit }
  | { kind: 'signForm'; price?: string }
  | { kind: 'nothing' };

/** The price the reading chose, if it chose one. */
function selectedPrice(reading: LabelReading | undefined): string | undefined {
  return reading?.prices.find((option) => option.selected)?.amount;
}

/** KG or UNIT from a sign; a sign priced per litre says nothing usable. */
function signUnit(reading: LabelReading | undefined): ProduceUnit | undefined {
  const unit = reading?.unitPrice?.unit;

  return unit === 'KG' || unit === 'UNIT' ? unit : undefined;
}

function usable(reading: LabelReading | undefined): reading is LabelReading {
  return reading !== undefined && reading.confidence !== 'NONE';
}

/**
 * A shelf label the API recognized as one, with something that names a
 * product. A reading done on the device without the API cannot tell a label
 * from a sign, so it never wins over the photo.
 */
function isProductLabel(reading: LabelReading | undefined): boolean {
  if (!usable(reading)) return false;
  if (reading.kind !== 'SHELF_LABEL' || reading.interpreter === 'LOCAL') {
    return false;
  }

  const product = reading.product;

  return Boolean(
    reading.gtin || product?.name || product?.brand || product?.packageContent,
  );
}

/** A reading that holds a produce sign's price: the API said so, or it could not tell. */
function isSignLike(reading: LabelReading | undefined): boolean {
  return (
    usable(reading) &&
    (reading.kind === 'PRODUCE_SIGN' || reading.interpreter === 'LOCAL')
  );
}

/**
 * Whether the text alone decides the photo, whatever the produce model says: a
 * label framed for a product on screen, a code that names a catalog product,
 * or a shelf label that names a product. The answer then need not wait for
 * the model.
 */
export function settledByText(
  input: Pick<ReadInput, 'reading' | 'forProduct' | 'catalogProduct'>,
): boolean {
  return Boolean(
    input.forProduct || input.catalogProduct || isProductLabel(input.reading),
  );
}

/**
 * Decides what one photo was, in order: a catalog product or a shelf label;
 * produce the model recognized; a produce sign alone; or nothing.
 *
 * When the photo and the sign name different species, the photo wins: the
 * sign may belong to the next crate. When they agree, the sign's variety
 * (`tomate-italiano`) is kept.
 */
export function decideRead(input: ReadInput): ReadDecision {
  const { reading, guess } = input;

  if (settledByText(input)) return { kind: 'label' };

  const recognized =
    guess &&
    guess.label !== (input.notFoundLabel ?? 'other') &&
    guess.probability >= (input.preselect ?? 1);

  if (recognized) {
    const sign = isSignLike(reading) ? reading : undefined;
    const match = sign?.produceMatch;
    const sameSpecies = match?.species === guess.label;

    return {
      kind: 'produce',
      from: 'camera',
      produce: {
        slug: sameSpecies ? match.slug : guess.label,
        species: guess.label,
        name: sameSpecies ? match.name : undefined,
        price: selectedPrice(sign),
        unit: signUnit(sign),
      },
    };
  }

  if (usable(reading) && reading.kind === 'PRODUCE_SIGN') {
    const price = selectedPrice(reading);
    const unit = signUnit(reading);

    if (reading.produceMatch) {
      return {
        kind: 'produce',
        from: 'sign',
        produce: {
          slug: reading.produceMatch.slug,
          name: reading.produceMatch.name,
          price,
          unit,
        },
      };
    }

    const name = reading.product?.name;

    return name
      ? { kind: 'signLine', name, price, unit }
      : { kind: 'signForm', price };
  }

  if (usable(reading)) return { kind: 'label' };

  return { kind: 'nothing' };
}
