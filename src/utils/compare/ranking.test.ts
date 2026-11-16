import {
  rankEntries,
  rateOf,
  type CompareEntry,
} from '@/utils/compare/ranking';

let next = 0;

const entry = (overrides: Partial<CompareEntry>): CompareEntry => ({
  id: `entry-${++next}`,
  name: 'Arroz',
  price: '',
  packageQuantity: '',
  packageUnit: '',
  origin: 'barcode',
  ...overrides,
});

const names = (rows: { entry: CompareEntry }[]) =>
  rows.map((row) => row.entry.name);

describe('rateOf', () => {
  it('rates a package by its own contents', () => {
    expect(
      rateOf(
        entry({ price: '25,90', packageQuantity: '5', packageUnit: 'KG' }),
      ),
    ).toEqual({ kind: 'rated', rate: 5.18, unitSymbol: 'kg' });
  });

  it('takes a price per kilo as the rate itself', () => {
    expect(rateOf(entry({ price: '7,50', priceUnit: 'KG' }))).toEqual({
      kind: 'rated',
      rate: 7.5,
      unitSymbol: 'kg',
    });
  });

  it.each([
    [{ name: ' ' }, 'name'],
    [{ price: '' }, 'price'],
    [{ price: '0' }, 'price'],
    [{ price: '9,90' }, 'content'],
    [
      { price: '9,90', packageQuantity: '2', packageUnit: 'PACKAGE' },
      'content',
    ],
  ] as const)('says %j misses its %s', (overrides, missing) => {
    expect(rateOf(entry({ packageQuantity: '1', ...overrides }))).toEqual({
      kind: 'missing',
      missing,
    });
  });
});

describe('rankEntries', () => {
  it('ranks grams against kilos as what they are', () => {
    // The old comparison rated every option in the cart line's unit, so a
    // kilo was read as a gram and never won.
    const { ranked } = rankEntries([
      entry({
        name: '500 g',
        price: '3,49',
        packageQuantity: '500',
        packageUnit: 'G',
      }),
      entry({
        name: '1 kg',
        price: '5,99',
        packageQuantity: '1',
        packageUnit: 'KG',
      }),
    ]);

    expect(names(ranked)).toEqual(['1 kg', '500 g']);
    expect(ranked[0].rate).toBeCloseTo(5.99);
    expect(ranked[1].rate).toBeCloseTo(6.98);
    expect(ranked[1].abovePercent).toBe(17);
  });

  it('ranks the shelf the shopper is looking at, cheapest first', () => {
    const ranking = rankEntries([
      entry({
        name: 'Camil 1 kg',
        price: '5,99',
        packageQuantity: '1',
        packageUnit: 'KG',
      }),
      entry({
        name: 'Tio João 5 kg',
        price: '25,90',
        packageQuantity: '5',
        packageUnit: 'KG',
      }),
      entry({
        name: 'Prato Fino 2 kg',
        price: '12,90',
        packageQuantity: '2',
        packageUnit: 'KG',
      }),
    ]);

    expect(ranking.unitSymbol).toBe('kg');
    expect(names(ranking.ranked)).toEqual([
      'Tio João 5 kg',
      'Camil 1 kg',
      'Prato Fino 2 kg',
    ]);
    expect(ranking.ranked.map((row) => row.abovePercent)).toEqual([0, 16, 25]);
  });

  it.each([
    ['UNIT', '14,40', '12', 1.2, 'un'],
    ['M', '18,90', '120', 0.1575, 'm'],
    ['WASH', '26,90', '40', 0.6725, 'lavagem'],
  ])('ranks %s by its own measure', (unit, price, quantity, rate, symbol) => {
    const { ranked } = rankEntries([
      entry({ price, packageQuantity: quantity, packageUnit: unit }),
    ]);

    expect(ranked[0].unitSymbol).toBe(symbol);
    expect(ranked[0].rate).toBeCloseTo(rate, 6);
  });

  it('keeps another measure apart, ranked by the first complete product', () => {
    const ranking = rankEntries([
      entry({ name: 'sem preço', packageQuantity: '1', packageUnit: 'KG' }),
      entry({
        name: 'rolos',
        price: '9,90',
        packageQuantity: '4',
        packageUnit: 'UNIT',
      }),
      entry({
        name: 'metros',
        price: '18,90',
        packageQuantity: '120',
        packageUnit: 'M',
      }),
    ]);

    expect(ranking.unitSymbol).toBe('un');
    expect(names(ranking.ranked)).toEqual(['rolos']);
    expect(names(ranking.otherMeasure)).toEqual(['metros']);
    expect(ranking.incomplete).toEqual([
      {
        entry: expect.objectContaining({ name: 'sem preço' }),
        missing: 'price',
      },
    ]);
  });

  it('keeps the order things came in when they cost the same', () => {
    const { ranked } = rankEntries([
      entry({
        name: 'primeiro',
        price: '10',
        packageQuantity: '1',
        packageUnit: 'KG',
      }),
      entry({
        name: 'segundo',
        price: '5',
        packageQuantity: '500',
        packageUnit: 'G',
      }),
    ]);

    expect(names(ranked)).toEqual(['primeiro', 'segundo']);
  });

  it('ranks rates under R$ 1 by the full value, not the rounded one', () => {
    // Both read R$ 0,07 per wash; the first is the cheaper one.
    const { ranked } = rankEntries([
      entry({
        name: '0,074',
        price: '2,96',
        packageQuantity: '40',
        packageUnit: 'WASH',
      }),
      entry({
        name: '0,066',
        price: '2,64',
        packageQuantity: '40',
        packageUnit: 'WASH',
      }),
    ]);

    expect(names(ranked)).toEqual(['0,066', '0,074']);
    expect(ranked[1].abovePercent).toBe(12);
  });

  it('has nothing to rank before a product is complete', () => {
    expect(rankEntries([entry({})])).toMatchObject({
      unitSymbol: null,
      ranked: [],
      otherMeasure: [],
    });
  });
});
