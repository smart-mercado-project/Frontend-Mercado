import { UNIT_IDS } from '@/services/domains/referenceData';
import {
  cartItemSchema,
  isSupportedIdentifier,
  productSearchSchema,
  type CartItemInput,
} from '@/utils/validation/cartItem.schema';

const validInput: CartItemInput = {
  nameSnapshot: 'Café torrado e moído',
  brandSnapshot: 'Pilão',
  variantSnapshot: 'Extraforte',
  packageQuantitySnapshot: '500',
  packageUnitIdSnapshot: UNIT_IDS.gram,
  quantity: '4',
  quantityUnitId: UNIT_IDS.package,
  priceAmount: '13,90',
};

const parse = (overrides: Partial<CartItemInput> = {}) =>
  cartItemSchema.safeParse({ ...validInput, ...overrides });

const messagesFor = (result: ReturnType<typeof parse>, field: string) =>
  result.success
    ? []
    : result.error.issues
        .filter((issue) => issue.path[0] === field)
        .map((issue) => issue.message);

describe('cartItemSchema', () => {
  it('emits the snapshot payload at the stored column scales', () => {
    const result = parse();

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      nameSnapshot: 'Café torrado e moído',
      brandSnapshot: 'Pilão',
      variantSnapshot: 'Extraforte',
      packageQuantitySnapshot: '500.000000',
      packageUnitIdSnapshot: UNIT_IDS.gram,
      quantity: '4.000000',
      quantityUnitId: UNIT_IDS.package,
      priceAmount: '13.90',
    });
  });

  it('emits decimals as strings, never floats', () => {
    const data = parse().data;

    expect(typeof data?.priceAmount).toBe('string');
    expect(typeof data?.quantity).toBe('string');
  });

  it('reads the comma a pt-BR keypad produces', () => {
    expect(parse({ priceAmount: '13,90' }).data?.priceAmount).toBe('13.90');
    expect(parse({ quantity: '0,738' }).data?.quantity).toBe('0.738000');
  });

  it('accepts a manual entry with no brand, variant or contents', () => {
    const result = parse({
      brandSnapshot: '',
      variantSnapshot: '',
      packageQuantitySnapshot: '',
      packageUnitIdSnapshot: null,
    });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      brandSnapshot: null,
      variantSnapshot: null,
      packageQuantitySnapshot: null,
      packageUnitIdSnapshot: null,
    });
  });

  describe('package contents', () => {
    it('rejects a quantity with no unit, which the database forbids', () => {
      const result = parse({ packageUnitIdSnapshot: null });

      expect(result.success).toBe(false);
      expect(messagesFor(result, 'packageQuantitySnapshot')).toContain(
        'Informe o conteúdo e a unidade juntos.',
      );
    });

    it('rejects a unit with no quantity', () => {
      const result = parse({ packageQuantitySnapshot: '' });

      expect(result.success).toBe(false);
    });

    it('rejects contents that are not a number', () => {
      expect(
        messagesFor(
          parse({ packageQuantitySnapshot: 'abc' }),
          'packageQuantitySnapshot',
        ),
      ).toEqual(['Informe um conteúdo válido.']);
    });

    it('rejects zero contents', () => {
      expect(
        messagesFor(
          parse({ packageQuantitySnapshot: '0' }),
          'packageQuantitySnapshot',
        ),
      ).toEqual(['O conteúdo deve ser maior que zero.']);
    });
  });

  describe('priceAmount', () => {
    it.each([
      ['', 'Informe o preço da prateleira.'],
      ['abc', 'Informe um preço válido.'],
      ['0', 'O preço deve ficar entre R$ 0,01 e R$ 99.999,00.'],
      ['100000', 'O preço deve ficar entre R$ 0,01 e R$ 99.999,00.'],
    ])('rejects %p with one message', (priceAmount, message) => {
      expect(messagesFor(parse({ priceAmount }), 'priceAmount')).toEqual([
        message,
      ]);
    });

    it('accepts the range boundaries', () => {
      expect(parse({ priceAmount: '0,01' }).data?.priceAmount).toBe('0.01');
      expect(parse({ priceAmount: '99999' }).data?.priceAmount).toBe(
        '99999.00',
      );
    });
  });

  describe('quantity', () => {
    it('accepts a weighed amount', () => {
      expect(parse({ quantity: '0,738' }).data?.quantity).toBe('0.738000');
    });

    it.each([['0'], ['10000']])('rejects %p', (quantity) => {
      expect(messagesFor(parse({ quantity }), 'quantity')).toEqual([
        'A quantidade deve ficar entre 0,001 e 9.999.',
      ]);
    });
  });

  it.each([[''], ['A']])('rejects the name %p', (nameSnapshot) => {
    expect(messagesFor(parse({ nameSnapshot }), 'nameSnapshot')).toEqual([
      'Informe o nome do produto.',
    ]);
  });

  it('requires a quantity unit', () => {
    expect(
      messagesFor(parse({ quantityUnitId: '' }), 'quantityUnitId'),
    ).toEqual(['Selecione a unidade.']);
  });
});

describe('isSupportedIdentifier', () => {
  it.each([
    ['78912345'],
    ['789123456789'],
    ['7891234567895'],
    ['78912345678901'],
  ])('accepts %p', (code) => {
    expect(isSupportedIdentifier(code)).toBe(true);
  });

  it.each([[''], ['12345'], ['1234567890'], ['123456789012345'], ['arroz']])(
    'rejects %p',
    (code) => {
      expect(isSupportedIdentifier(code)).toBe(false);
    },
  );
});

describe('productSearchSchema', () => {
  const search = (query: string) => productSearchSchema.safeParse({ query });
  const messages = (result: ReturnType<typeof search>) =>
    result.success ? [] : result.error.issues.map((issue) => issue.message);

  it('accepts a product name', () => {
    expect(search('arroz').data?.query).toBe('arroz');
  });

  it('accepts a usable code', () => {
    expect(search('7891234567895').data?.query).toBe('7891234567895');
  });

  it('reports one message for an empty query', () => {
    expect(messages(search('   '))).toEqual([
      'Informe um nome ou código de barras.',
    ]);
  });

  it('rejects digits that cannot be a supported code', () => {
    expect(messages(search('12345'))).toEqual([
      'O código de barras deve ter 8, 12, 13 ou 14 dígitos.',
    ]);
  });

  it('rejects a single character of text', () => {
    expect(messages(search('a'))).toEqual([
      'Informe ao menos dois caracteres para buscar.',
    ]);
  });
});
