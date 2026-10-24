import type { MeasurementUnit } from '@/services/domains/referenceData';
import {
  describePackage,
  describeQuantity,
  unitSymbol,
} from '@/utils/format/measurement';

const UNITS: MeasurementUnit[] = [
  { code: 'G', symbol: 'g', dimension: 'MASS' },
  { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
];

describe('unitSymbol', () => {
  it('reads the code the API stores as the word on the label', () => {
    expect(unitSymbol('PACKAGE', UNITS)).toBe('pacote');
  });

  it('falls back to the code before the units load', () => {
    expect(unitSymbol('PACKAGE', [])).toBe('package');
  });
});

describe('describeQuantity', () => {
  it('drops the padding the API stores', () => {
    expect(describeQuantity('500.000000', 'G', UNITS)).toBe('500 g');
  });

  it('keeps the decimals that carry a value', () => {
    expect(describeQuantity('1.500000', 'G', UNITS)).toBe('1,5 g');
  });

  it('agrees in number with a unit written as a word', () => {
    expect(describeQuantity('2.000000', 'PACKAGE', UNITS)).toBe('2 pacotes');
    expect(describeQuantity('1.000000', 'PACKAGE', UNITS)).toBe('1 pacote');
  });

  it('leaves the abbreviations alone, since nobody writes 2 kgs', () => {
    expect(describeQuantity('2.000000', 'G', UNITS)).toBe('2 g');
  });

  it('never turns 500 into 5', () => {
    expect(describeQuantity('500', 'G', UNITS)).toBe('500 g');
  });
});

describe('describePackage', () => {
  it('describes the contents when the product has them', () => {
    expect(describePackage({ quantity: '500.000000', unit: 'G' }, UNITS)).toBe(
      '500 g',
    );
  });

  it('answers nothing for a product with no contents to describe', () => {
    expect(describePackage(undefined, UNITS)).toBeNull();
  });
});
