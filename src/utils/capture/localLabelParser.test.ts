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

const box = (top: number, height: number) => ({
  left: 10,
  top,
  width: 300,
  height,
});

describe('normalizeLabelText', () => {
  it('fixes letters OCR reads for digits inside numbers', () => {
    expect(normalizeLabelText('R$ 1O,9O')).toBe('R$ 10,90');
    expect(normalizeLabelText('5OO G')).toBe('500 G');
  });

  it('leaves words alone, even next to a price', () => {
    expect(normalizeLabelText('Bis Lacta 126g')).toBe('BIS LACTA 126G');
    expect(normalizeLabelText('1,99/litro')).toBe('1,99/LITRO');
  });

  it('reads RS, R5 and AS before a value as R$', () => {
    expect(normalizeLabelText('RS12.49')).toBe('R$12.49');
    expect(normalizeLabelText('RS 12,49')).toBe('R$ 12,49');
    expect(normalizeLabelText('AS9.99')).toBe('R$9.99');
    expect(normalizeLabelText('R5 9,99')).toBe('R$ 9,99');
  });

  it('keeps RS as a word when no value follows', () => {
    expect(normalizeLabelText('ARROZ RS')).toBe('ARROZ RS');
    expect(normalizeLabelText('RS')).toBe('RS');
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
    expect(reading.product).toEqual({
      name: 'Cafe Pilao Trad',
      packageContent: { quantity: '500', unit: 'G' },
    });
    expect(reading.gtin).toBeUndefined();
  });

  it('reads the name and the contents from the line above the price', () => {
    const reading = parseLabelLocally('SHELF_LABEL', [
      { text: 'ÁGUA MINERAL SEM GÁS 500ML', box: box(203, 66) },
      { text: 'R$1,39', box: box(295, 92) },
      { text: 'R$ 2,78 por LITRO', box: box(397, 45) },
      { text: 'UNID', box: box(346, 19) },
      { text: '07896371000038', box: box(358, 20) },
    ]);

    expect(reading.product).toEqual({
      name: 'Água Mineral sem Gás',
      packageContent: { quantity: '500', unit: 'ML' },
    });
  });

  it('keeps label words, dates and codes out of the name', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['ARROZ TIPO1 CAMIL 5KG FD6', 18],
        ['30/09/2015', 12],
        ['Varejo', 14],
        ['RS 12,49', 44],
        ['Atacado', 14],
        ['RS 9.99', 30],
        ['17896006711251', 12],
      ),
    );

    expect(reading.product).toEqual({
      name: 'Arroz Tipo1 Camil FD6',
      packageContent: { quantity: '5', unit: 'KG' },
    });
  });

  it('joins a name printed over two lines of the same size', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['BISCOITO AMANTEIGADO', 18],
        ['TRIPLO 2X100G', 17],
        ['R$ 4,79', 44],
      ),
    );

    expect(reading.product).toEqual({
      name: 'Biscoito Amanteigado Triplo',
      packageContent: { quantity: '200', unit: 'G' },
    });
  });

  it('reads no name from a label with only prices', () => {
    const reading = parseLabelLocally(
      'SHELF_LABEL',
      lines(['Varejo', 14], ['R$ 13,90', 44], ['CLUBE R$ 12,49', 18]),
    );

    expect(reading.product).toBeUndefined();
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

  it('reads the prices of a real label whose R$ came out as RS or AS', () => {
    const wholesale = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['ARROZ TIP01 CAMIL 5KG FD6', 18],
        ['SL02/60/0eE', 12],
        ['Varejo', 14],
        ['RS 12,49', 44],
        ['17896006711251', 10],
        ['Atacado', 14],
        ['AS9.99', 36],
        ['UN', 12],
        ['RS 59.94', 16],
        ['17896006711251 FD CI 6,00 UN.', 10],
        ['LEVE + PAGUE', 12],
      ),
    );
    const retail = parseLabelLocally(
      'SHELF_LABEL',
      lines(
        ['ARROZ TIPO1 CAMIL 5K', 18],
        ['30/09/2015', 12],
        ['Varejo', 14],
        ['RS12.49', 44],
        ['51', 10],
      ),
    );

    expect(wholesale.prices.map((option) => option.amount)).toEqual(
      expect.arrayContaining(['12.49', '9.99']),
    );
    expect(retail.prices).toEqual([
      { amount: '12.49', type: 'REGULAR', selected: true },
    ]);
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
