import type { CartItem } from '@/services/domains/shopping';
import {
  entryFromCartItem,
  lineForEntry,
  observationsFor,
  packageKey,
} from '@/utils/compare/entries';
import type { CompareEntry } from '@/utils/compare/ranking';

const cartRice: CartItem = {
  id: 'line-1',
  skuId: 'sku-camil',
  name: 'Arroz Camil',
  brand: 'Camil',
  packageContent: { quantity: '1.000000', unit: 'KG' },
  quantity: '2.000000',
  unit: 'PACKAGE',
  priceAmount: '5.99',
  priceUnit: 'PACKAGE',
  lineTotal: '11.98',
  addedAt: '2026-11-15T10:00:00Z',
  updatedAt: '2026-11-15T10:00:00Z',
};

const catalogRice: CompareEntry = {
  id: 'e1',
  skuId: 'sku-tio-joao',
  name: 'Arroz Tio João',
  price: '25,90',
  packageQuantity: '5',
  packageUnit: 'KG',
  catalogPackage: packageKey({ packageQuantity: '5', packageUnit: 'KG' }),
  origin: 'barcode',
};

describe('entryFromCartItem', () => {
  it('puts the cart line in as the product already in the cart', () => {
    expect(entryFromCartItem(cartRice, 'e0')).toMatchObject({
      id: 'e0',
      skuId: 'sku-camil',
      name: 'Arroz Camil',
      price: '5,99',
      packageQuantity: '1',
      packageUnit: 'KG',
      priceUnit: undefined,
      inCart: true,
      origin: 'substitution',
    });
  });

  it('keeps a price by the kilo as the rate', () => {
    expect(
      entryFromCartItem(
        { ...cartRice, skuId: undefined, unit: 'KG', priceUnit: 'KG' },
        'e0',
      ).priceUnit,
    ).toBe('KG');
  });
});

describe('lineForEntry', () => {
  it('sends a catalog product by its SKU, one package, as read', () => {
    expect(
      lineForEntry(
        { ...catalogRice, readAmount: '25.90' },
        { listItemId: 'plan-1' },
      ),
    ).toEqual({
      skuId: 'sku-tio-joao',
      barcode: undefined,
      produceSlug: undefined,
      name: 'Arroz Tio João',
      brand: undefined,
      variant: undefined,
      packageContent: undefined,
      quantity: '1.000000',
      unit: 'PACKAGE',
      priceAmount: '25.90',
      priceUnit: 'PACKAGE',
      entryMethod: 'BARCODE',
      priceSource: 'SHELF_LABEL',
      sessionListItemId: 'plan-1',
    });
  });

  it('sends a catalog product corrected at the shelf as a typed line', () => {
    const line = lineForEntry({ ...catalogRice, packageQuantity: '4' });

    expect(line).toMatchObject({
      skuId: undefined,
      packageContent: { quantity: '4.000000', unit: 'KG' },
      entryMethod: 'MANUAL',
      priceSource: 'MANUAL',
    });
  });

  it('keeps an unknown code with a typed product', () => {
    expect(
      lineForEntry({
        ...catalogRice,
        skuId: undefined,
        catalogPackage: undefined,
        barcode: '7891234567895',
        origin: 'manual',
      }),
    ).toMatchObject({
      barcode: '7891234567895',
      packageContent: { quantity: '5.000000', unit: 'KG' },
      entryMethod: 'MANUAL',
    });
  });

  it('keeps how much of the replaced line was being bought', () => {
    expect(
      lineForEntry(catalogRice, { replacing: cartRice, listItemId: 'plan-1' }),
    ).toMatchObject({
      quantity: '2.000000',
      unit: 'PACKAGE',
      sessionListItemId: undefined,
    });
  });

  it('buys a price by the kilo as one kilo', () => {
    expect(
      lineForEntry({
        ...catalogRice,
        skuId: undefined,
        name: 'Tomate',
        price: '7,50',
        packageQuantity: '',
        packageUnit: '',
        priceUnit: 'KG',
        readAmount: '7.50',
        origin: 'produceSign',
      }),
    ).toMatchObject({
      quantity: '1.000000',
      unit: 'KG',
      priceUnit: 'KG',
      priceSource: 'PRODUCE_SIGN',
    });
  });

  it('sends nothing without a price', () => {
    expect(lineForEntry({ ...catalogRice, price: '' })).toBeNull();
  });
});

describe('observationsFor', () => {
  it('keeps the prices seen of catalog products, taken or not', () => {
    expect(
      observationsFor([
        catalogRice,
        { ...catalogRice, id: 'e2', skuId: 'sku-camil', price: '5,99' },
      ]),
    ).toEqual([
      { skuId: 'sku-tio-joao', amount: '25.90', unit: undefined },
      { skuId: 'sku-camil', amount: '5.99', unit: undefined },
    ]);
  });

  it.each([
    ['the cart line', { inCart: true }],
    ['a product with no SKU', { skuId: undefined }],
    ['a price not given', { price: '' }],
    [
      'a history price nobody confirmed',
      { priceHint: { observedAt: '', daysAgo: 3 } },
    ],
    ['contents corrected at the shelf', { packageQuantity: '4' }],
  ])('leaves out %s', (_name, overrides) => {
    expect(observationsFor([{ ...catalogRice, ...overrides }])).toEqual([]);
  });
});
