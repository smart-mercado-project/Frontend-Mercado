import {
  hasValidCheckDigit,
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
