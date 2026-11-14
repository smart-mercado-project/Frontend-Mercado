import type { LabelReading } from '@/services/domains/labelReading';
import { decideRead, type ReadInput } from '@/utils/capture/readDecision';

function reading(overrides: Partial<LabelReading> = {}): LabelReading {
  return {
    kind: 'SHELF_LABEL',
    interpreter: 'RULES',
    interpreterVersion: 'rules-1',
    confidence: 'HIGH',
    prices: [{ amount: '6.99', type: 'REGULAR', selected: true }],
    priceConsistency: 'UNKNOWN',
    warnings: [],
    ...overrides,
  };
}

const sign = (overrides: Partial<LabelReading> = {}) =>
  reading({
    kind: 'PRODUCE_SIGN',
    unitPrice: { amount: '6.99', unit: 'KG' },
    product: { name: 'Tomate italiano' },
    ...overrides,
  });

const tomatoSign = sign({
  produceMatch: {
    slug: 'tomate-italiano',
    name: 'Tomate italiano',
    species: 'tomate',
  },
});

const model = { notFoundLabel: 'other', preselect: 0.2 };
const guess = (label: string, probability: number) => ({
  label,
  probability,
  modelVersion: 'produce-v1',
});

const decide = (input: ReadInput) => decideRead({ ...model, ...input });

describe('decideRead', () => {
  it('keeps the label flow for a catalog product, whatever the photo shows', () => {
    expect(
      decide({ catalogProduct: true, guess: guess('tomate', 0.9) }),
    ).toEqual({ kind: 'label' });
  });

  it('keeps the label flow for the label of a product on screen', () => {
    expect(
      decide({
        forProduct: true,
        reading: sign(),
        guess: guess('tomate', 0.9),
      }),
    ).toEqual({ kind: 'label' });
  });

  it('keeps the label flow for a shelf label that names a product', () => {
    expect(
      decide({
        reading: reading({ product: { name: 'Arroz', brand: 'Tio João' } }),
        guess: guess('batata', 0.4),
      }),
    ).toEqual({ kind: 'label' });
  });

  it('fills produce from the photo, with the price and unit of the sign', () => {
    expect(decide({ reading: sign(), guess: guess('tomate', 0.87) })).toEqual({
      kind: 'produce',
      from: 'camera',
      produce: {
        slug: 'tomate',
        species: 'tomate',
        name: undefined,
        price: '6.99',
        unit: 'KG',
      },
    });
  });

  it('fills produce from the photo alone, with no price', () => {
    expect(decide({ guess: guess('abacaxi', 0.2) })).toEqual({
      kind: 'produce',
      from: 'camera',
      produce: {
        slug: 'abacaxi',
        species: 'abacaxi',
        name: undefined,
        price: undefined,
        unit: undefined,
      },
    });
  });

  it('takes the variety from a sign of the same species', () => {
    const decision = decide({
      reading: tomatoSign,
      guess: guess('tomate', 0.6),
    });

    expect(decision).toMatchObject({
      kind: 'produce',
      from: 'camera',
      produce: {
        slug: 'tomate-italiano',
        species: 'tomate',
        name: 'Tomate italiano',
      },
    });
  });

  it('trusts the photo over a sign of another species', () => {
    const decision = decide({
      reading: tomatoSign,
      guess: guess('manga', 0.7),
    });

    expect(decision).toMatchObject({
      kind: 'produce',
      from: 'camera',
      produce: {
        slug: 'manga',
        species: 'manga',
        name: undefined,
        price: '6.99',
      },
    });
  });

  it('reads the sign price even when the API could not be reached', () => {
    const offline = reading({
      interpreter: 'LOCAL',
      product: { name: 'TOMATE' },
    });

    expect(
      decide({ reading: offline, guess: guess('tomate', 0.5) }),
    ).toMatchObject({
      kind: 'produce',
      produce: { slug: 'tomate', price: '6.99' },
    });
  });

  it('does not take a shelf label price for produce', () => {
    const label = reading({
      prices: [{ amount: '4.79', type: 'REGULAR', selected: true }],
    });

    expect(
      decide({ reading: label, guess: guess('batata', 0.9) }),
    ).toMatchObject({
      kind: 'produce',
      produce: { slug: 'batata', price: undefined },
    });
  });

  it('ignores "not found" and answers below the threshold', () => {
    expect(decide({ guess: guess('other', 0.95) })).toEqual({
      kind: 'nothing',
    });
    expect(decide({ guess: guess('tomate', 0.19) })).toEqual({
      kind: 'nothing',
    });
    expect(
      decide({ reading: tomatoSign, guess: guess('other', 0.9) }),
    ).toMatchObject({
      kind: 'produce',
      from: 'sign',
    });
  });

  it('fills produce from a sign the API matched', () => {
    expect(decide({ reading: tomatoSign })).toEqual({
      kind: 'produce',
      from: 'sign',
      produce: {
        slug: 'tomate-italiano',
        name: 'Tomate italiano',
        price: '6.99',
        unit: 'KG',
      },
    });
  });

  it('keeps an unmatched sign name as a manual line', () => {
    expect(
      decide({ reading: sign({ product: { name: 'Caqui rama forte' } }) }),
    ).toEqual({
      kind: 'signLine',
      name: 'Caqui rama forte',
      price: '6.99',
      unit: 'KG',
    });
  });

  it('sends a sign without a name to the form with its price', () => {
    expect(decide({ reading: sign({ product: undefined }) })).toEqual({
      kind: 'signForm',
      price: '6.99',
    });
  });

  it('keeps the label flow for a label without product details', () => {
    expect(decide({ reading: reading() })).toEqual({ kind: 'label' });
  });

  it('says nothing was read when nothing was', () => {
    expect(decide({})).toEqual({ kind: 'nothing' });
    expect(
      decide({ reading: reading({ confidence: 'NONE', prices: [] }) }),
    ).toEqual({
      kind: 'nothing',
    });
  });

  it('never preselects without the model thresholds', () => {
    expect(decideRead({ guess: guess('tomate', 0.99) })).toEqual({
      kind: 'nothing',
    });
  });
});
