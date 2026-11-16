import {
  hasValidCheckDigit,
  isProductCode,
  pickLabelBarcode,
} from '@/utils/capture/photoBarcode';

describe('hasValidCheckDigit', () => {
  it.each(['7896213004576', '7891000100103', '96385074', '036000291452'])(
    'accepts %s',
    (code) => expect(hasValidCheckDigit(code)).toBe(true),
  );

  it.each(['7896213004577', '96385075', '12345', 'abc12345678'])(
    'rejects %s',
    (code) => expect(hasValidCheckDigit(code)).toBe(false),
  );
});

describe('isProductCode', () => {
  it.each([
    ['ean13', '7896213004576'],
    ['ean8', '96385074'],
    ['upc_a', '036000291452'],
  ])('takes a %s product code', (type, data) =>
    expect(isProductCode({ type, data })).toBe(true),
  );

  it.each([
    ['a variable-weight code (prefix 2)', 'ean13', '2000123004501'],
    ['an in-store code (prefix 02)', 'ean13', '0200000001230'],
    ['an in-store code (prefix 04)', 'ean13', '0400000001234'],
    ['a GTIN-8 starting with 0', 'ean8', '01234565'],
    ['a GTIN-8 starting with 2', 'ean8', '21234569'],
    ['a UPC-A in the store range', 'upc_a', '200012300451'],
    ['a wrong check digit', 'ean13', '7896213004577'],
    ['a store code in Code 128', 'code128', '7896213004576'],
    ['an ITF-14 case code', 'itf14', '17896213004573'],
  ])('leaves out %s', (_, type, data) =>
    expect(isProductCode({ type, data })).toBe(false),
  );
});

describe('pickLabelBarcode', () => {
  it('returns the one retail code in the frame', () => {
    expect(pickLabelBarcode([{ data: '7896213004576', type: 'ean13' }])).toBe(
      '7896213004576',
    );
  });

  it('counts the same code read twice as one', () => {
    expect(
      pickLabelBarcode([
        { data: '7896213004576', type: 'ean13' },
        { data: '7896213004576', type: 'ean13' },
      ]),
    ).toBe('7896213004576');
  });

  it('trusts neither of two different codes', () => {
    expect(
      pickLabelBarcode([
        { data: '7896213004576', type: 'ean13' },
        { data: '7891000100103', type: 'ean13' },
      ]),
    ).toBeUndefined();
  });

  it('ignores a misread code and other symbologies', () => {
    expect(
      pickLabelBarcode([
        { data: '7896213004577', type: 'ean13' },
        { data: 'LOTE-123', type: 'code128' },
      ]),
    ).toBeUndefined();
  });

  it('keeps a valid code next to an invalid one', () => {
    expect(
      pickLabelBarcode([
        { data: '7896213004577', type: 'ean13' },
        { data: '96385074', type: 'ean8' },
      ]),
    ).toBe('96385074');
  });

  it('returns nothing when there is no code', () => {
    expect(pickLabelBarcode([])).toBeUndefined();
  });
});
