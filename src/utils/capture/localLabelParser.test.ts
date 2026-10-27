import type { LabelLine } from '@/services/domains/labelReading';
import {
  normalizeLabelText,
  parseLabelLocally,
} from '@/utils/capture/localLabelParser';

/** Lines top to bottom; the height is what marks the product price. */
const lines = (...rows: [string, number][]): LabelLine[] =>
  rows.map(([text, height], index) => ({
    text,
    box: { left: 10, top: index * 60, width: 300, height },
  }));

describe('normalizeLabelText', () => {
  it('fixes letters OCR reads for digits inside numbers', () => {
    expect(normalizeLabelText('R$ 1O,9O')).toBe('R$ 10,90');
    expect(normalizeLabelText('5OO G')).toBe('500 G');
  });

  it('leaves words alone, even next to a price', () => {
    expect(normalizeLabelText('Bis Lacta 126g')).toBe('BIS LACTA 126G');
    expect(normalizeLabelText('1,99/litro')).toBe('1,99/LITRO');
  });

  it('drops accents and collapses spaces', () => {
    expect(normalizeLabelText('  café   pilão ')).toBe('CAFE PILAO');
  });
});

describe('parseLabelLocally', () => {
  it('takes the tallest value as the price and the marked one as per kilo', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['CAFE PILAO TRAD 500G', 18],
        ['R$ 13,90', 44],
        ['R$ 27,80/KG', 14],
      ),
    );

    expect(reading).toMatchObject({
      interpreter: 'LOCAL',
      confidence: 'MEDIUM',
      priceConsistency: 'UNKNOWN',
      prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
      unitPrice: { amount: '27.80', unit: 'KG' },
    });
    expect(reading.product).toBeUndefined();
    expect(reading.gtin).toBeUndefined();
  });

  it('ignores a barcode and reads a price written without R$', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['7896089012019', 14], ['13,90', 40]),
    );

    expect(reading.prices).toEqual([
      { amount: '13.90', type: 'REGULAR', selected: true },
    ]);
  });

  it('turns a price per 100 g into a price per kilo', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['R$ 4,99', 40], ['R$ 0,99 100G', 14]),
    );

    expect(reading.prices[0].amount).toBe('4.99');
    expect(reading.unitPrice).toEqual({ amount: '9.90', unit: 'KG' });
  });

  it('gives a unit marker only to the value it follows', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['R$ 13,90 R$ 27,80/KG', 30]),
    );

    expect(reading.prices[0].amount).toBe('13.90');
    expect(reading.unitPrice).toEqual({ amount: '27.80', unit: 'KG' });
  });

  it('reads a price per litre written out', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['R$ 5,98', 40], ['R$ 1,99/LITRO', 14]),
    );

    expect(reading.unitPrice).toEqual({ amount: '1.99', unit: 'L' });
  });

  it('offers the other values as choices, without selecting them', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['R$ 13,90', 40], ['CLUBE R$ 12,49', 20]),
    );

    expect(reading.prices).toEqual([
      { amount: '13.90', type: 'REGULAR', selected: true },
      { amount: '12.49', type: 'REGULAR', selected: false },
    ]);
  });

  it('offers a value printed twice as one choice', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['R$ 13,90', 40],
        ['R$ 4,99', 20],
        ['R$ 4,99', 18],
        ['R$ 13,90', 16],
      ),
    );

    expect(reading.prices.map((option) => option.amount)).toEqual([
      '13.90',
      '4.99',
    ]);
  });

  it('reads a produce sign, whose price is the price per kilo', () => {
    const reading = parseLabelLocally(
      'PRODUCE_SIGN',
      lines(['TOMATE ITALIANO R$ 7,49 KG', 40]),
    );

    expect(reading.prices[0]).toMatchObject({ amount: '7.49', selected: true });
    expect(reading.unitPrice).toEqual({ amount: '7.49', unit: 'KG' });
  });

  it('answers NONE when there is no price, a date included', () => {
    expect(
      parseLabelLocally('SHELF_LABEL', lines(['VAL 26/10/26', 20])),
    ).toMatchObject({ confidence: 'NONE', prices: [] });
    expect(parseLabelLocally('SHELF_LABEL', [])).toMatchObject({
      confidence: 'NONE',
    });
  });
});
