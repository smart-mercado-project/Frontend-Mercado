import { UNIT_CODES } from '@/services/domains/referenceData';
import {
  cartItemSchema,
  isSupportedIdentifier,
  productSearchSchema,
  type CartItemInput,
} from '@/utils/validation/cartItem.schema';

const validInput: CartItemInput = {
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageQuantity: '500',
  packageUnit: UNIT_CODES.gram,
  quantity: '4',
  unit: UNIT_CODES.package,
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
  it('emits the payload the API accepts, at the column scales', () => {
    const result = parse();

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      name: 'Café torrado e moído',
      brand: 'Pilão',
      variant: 'Extraforte',
      packageQuantity: '500.000000',
      packageUnit: 'G',
      quantity: '4.000000',
      unit: 'PACKAGE',
      priceAmount: '13.90',
    });
  });

  it('carries units as codes, which is how the API names them', () => {
    const data = parse().data;

    expect(data?.unit).toBe('PACKAGE');
    expect(data?.packageUnit).toBe('G');
  });

  it('emits decimals as strings, never floats', () => {
    const data = parse().data;

    expect(typeof data?.priceAmount).toBe('string');
    expect(typeof data?.quantity).toBe('string');
  });

  it('reads the comma a pt-BR keypad produces', () => {
    expect(parse({ priceAmount: '13,90' }).data?.priceAmount).toBe('13.90');
  });

  it('drops optional text the shopper left empty', () => {
    const result = parse({
      brand: '',
      variant: '',
      packageQuantity: '',
      packageUnit: '',
    });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      brand: undefined,
      variant: undefined,
      packageQuantity: undefined,
      packageUnit: '',
    });
  });

  describe('package contents', () => {
    it('asks for the unit when only the quantity is given', () => {
      const result = parse({ packageUnit: '' });

      expect(result.success).toBe(false);
      expect(messagesFor(result, 'packageUnit')).toEqual([
        'Escolha a unidade.',
      ]);
      expect(messagesFor(result, 'packageQuantity')).toEqual([]);
    });

    it('asks for the quantity when only the unit is given', () => {
      const result = parse({ packageQuantity: '' });

      expect(result.success).toBe(false);
      expect(messagesFor(result, 'packageQuantity')).toEqual([
        'Informe o conteúdo.',
      ]);
    });

    it('names a missing unit in the same pass as other errors', () => {
      const result = parse({ name: '', priceAmount: '', packageUnit: '' });

      expect(messagesFor(result, 'name')).not.toEqual([]);
      expect(messagesFor(result, 'priceAmount')).not.toEqual([]);
      expect(messagesFor(result, 'packageUnit')).toEqual([
        'Escolha a unidade.',
      ]);
    });

    it('still asks for the unit when the contents fail to parse', () => {
      expect(
        messagesFor(
          parse({ packageQuantity: 'abc', packageUnit: '' }),
          'packageUnit',
        ),
      ).toEqual(['Escolha a unidade.']);
    });

    it('rejects contents that are not a number', () => {
      expect(
        messagesFor(parse({ packageQuantity: 'abc' }), 'packageQuantity'),
      ).toEqual(['Informe um conteúdo válido.']);
    });

    it('rejects zero contents', () => {
      expect(
        messagesFor(parse({ packageQuantity: '0' }), 'packageQuantity'),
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

    it('rejects a negative amount instead of reading it as positive', () => {
      expect(
        messagesFor(parse({ priceAmount: '-13,90' }), 'priceAmount'),
      ).toEqual(['O preço deve ficar entre R$ 0,01 e R$ 99.999,00.']);
    });

    it('rejects prices with more than two meaningful decimal places', () => {
      expect(
        messagesFor(parse({ priceAmount: '1,005' }), 'priceAmount'),
      ).toEqual(['O preço deve ter no máximo 2 casas decimais.']);
    });

    it('allows extra trailing zeroes without changing the amount', () => {
      expect(parse({ priceAmount: '13,9000' }).data?.priceAmount).toBe('13.90');
    });
  });

  describe('quantity', () => {
    const weighed = {
      unit: UNIT_CODES.kilogram,
      packageQuantity: '',
      packageUnit: '',
    };

    it('counts packages in whole numbers from 1 to 999', () => {
      expect(parse({ quantity: '2' }).data?.quantity).toBe('2.000000');
    });

    it.each([['0'], ['1000'], ['1,5']])('rejects %p packages', (quantity) => {
      expect(messagesFor(parse({ quantity }), 'quantity')).toEqual([
        'Informe quantas embalagens, de 1 a 999.',
      ]);
    });

    it('rejects a negative count instead of reading it as positive', () => {
      expect(messagesFor(parse({ quantity: '-2' }), 'quantity')).toEqual([
        'Informe uma quantidade válida.',
      ]);
    });

    it('accepts a weight in kilos, with the comma of a pt-BR keypad', () => {
      expect(parse({ ...weighed, quantity: '0,738' }).data?.quantity).toBe(
        '0.738000',
      );
    });

    it.each([['0'], ['1000'], ['0,0005']])(
      'rejects the weight %p',
      (quantity) => {
        expect(
          messagesFor(parse({ ...weighed, quantity }), 'quantity'),
        ).toEqual(['O peso deve ficar entre 0,001 e 999,999 kg.']);
      },
    );

    it('asks for no contents when weighed', () => {
      expect(
        parse({ ...weighed, quantity: '1', packageQuantity: '500' }).success,
      ).toBe(true);
    });

    it('asks for the weight by its name', () => {
      expect(
        messagesFor(parse({ ...weighed, quantity: '' }), 'quantity'),
      ).toEqual(['Informe o peso.']);
    });

    it('keeps the old range for a line saved in another unit', () => {
      expect(
        parse({ unit: UNIT_CODES.litre, quantity: '1,5' }).data?.quantity,
      ).toBe('1.500000');
      expect(
        messagesFor(
          parse({ unit: UNIT_CODES.litre, quantity: '10000' }),
          'quantity',
        ),
      ).toEqual(['A quantidade deve ficar entre 0,001 e 9.999.']);
    });
  });

  it('rejects package contents beyond the API quantity scale', () => {
    expect(
      messagesFor(parse({ packageQuantity: '500,0000005' }), 'packageQuantity'),
    ).toEqual(['O conteúdo deve ter no máximo 6 casas decimais.']);
  });

  it.each([[''], ['A']])('rejects the name %p', (name) => {
    expect(messagesFor(parse({ name }), 'name')).toEqual([
      'Informe o nome do produto.',
    ]);
  });

  it('requires a quantity unit', () => {
    expect(messagesFor(parse({ unit: '' }), 'unit')).toEqual([
      'Selecione a unidade.',
    ]);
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
