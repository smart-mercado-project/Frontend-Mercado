import { searchSkus } from '@/services/domains/catalog';
import {
  listAlternatives,
  substituteCartItem,
} from '@/services/domains/comparison';
import { compareProducts } from '@/services/domains/productComparison';
import type { ComparisonResult } from '@/services/domains/productComparison';
import type { CartItem } from '@/services/domains/shopping';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({ api: { post: jest.fn() } }));
jest.mock('@/services/domains/catalog', () => ({ searchSkus: jest.fn() }));
jest.mock('@/services/domains/productComparison', () => ({
  compareProducts: jest.fn(),
}));

const mockApi = jest.mocked(api);
const mockSearchSkus = jest.mocked(searchSkus);
const mockCompareProducts = jest.mocked(compareProducts);

const item: CartItem = {
  id: 'item-1',
  skuId: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500.000000', unit: 'G' },
  quantity: '3.000000',
  unit: 'PACKAGE',
  priceAmount: '13.90',
  lineTotal: '41.70',
  comparablePrice: { amount: '27.80', unit: 'KG' },
  addedAt: '2026-10-18T10:00:00Z',
  updatedAt: '2026-10-18T10:00:00Z',
};

const found = (...ids: string[]) =>
  ids.map((id) => ({ id, name: 'Café torrado e moído' })) as Awaited<
    ReturnType<typeof searchSkus>
  >;

function comparison(
  items: ComparisonResult['items'],
  referenceAmount = '27.80',
): ComparisonResult {
  return {
    comparisonUnit: 'KG',
    referenceSkuId: 'sku-cafe',
    referenceNormalizedPrice: { amount: referenceAmount, unit: 'KG' },
    items,
  };
}

beforeEach(() => {
  jest.resetAllMocks();
  mockSearchSkus.mockResolvedValue(found('sku-cafe', 'sku-outro'));
  mockCompareProducts.mockResolvedValue(comparison([]));
});

describe('listAlternatives', () => {
  /**
   * Catalog search demands every word match, so searching the whole name
   * finds the line and nothing else. The kind of product is what has
   * alternatives.
   */
  it('looks for the kind of product, not for the line itself', async () => {
    await listAlternatives(item);

    expect(mockSearchSkus).toHaveBeenCalledWith('Café');
  });

  it('skips a leading word too short to mean anything', async () => {
    await listAlternatives({ ...item, name: 'Do Arroz Integral' });

    expect(mockSearchSkus).toHaveBeenCalledWith('Arroz');
  });

  /** The line is the thing being measured against, never an option to pick. */
  it('compares the candidates against the line, which is the reference', async () => {
    await listAlternatives(item);

    expect(mockCompareProducts).toHaveBeenCalledWith({
      skuIds: ['sku-cafe', 'sku-outro'],
      referenceSkuId: 'sku-cafe',
    });
  });

  it('never offers the shopper the product already in the cart', async () => {
    mockCompareProducts.mockResolvedValue(
      comparison([
        {
          skuId: 'sku-cafe',
          name: 'Café torrado e moído',
          reference: true,
          status: 'COMPARABLE',
          normalizedPrice: { amount: '27.80', unit: 'KG' },
        },
        {
          skuId: 'sku-outro',
          name: 'Café da casa',
          reference: false,
          status: 'COMPARABLE',
          normalizedPrice: { amount: '22.80', unit: 'KG' },
        },
      ]),
    );

    const options = await listAlternatives(item);

    expect(options.map((option) => option.skuId)).toEqual(['sku-outro']);
  });

  it('measures the saving against the reference, by the common unit', async () => {
    mockCompareProducts.mockResolvedValue(
      comparison([
        {
          skuId: 'sku-outro',
          name: 'Café da casa',
          reference: false,
          status: 'COMPARABLE',
          normalizedPrice: { amount: '22.24', unit: 'KG' },
          observedPrice: {
            amount: '11.12',
            basisQuantity: '1',
            unit: 'PACKAGE',
            observedAt: '2026-10-20T10:00:00Z',
          },
        },
      ]),
    );

    const [option] = await listAlternatives(item);

    expect(option.comparablePrice).toEqual({ amount: '22.24', unit: 'KG' });
    expect(option.comparableDifference).toEqual({
      amount: '-5.56',
      percent: -20,
    });
    expect(option.price?.amount).toBe('11.12');
  });

  /**
   * A product this shopper has never priced is still on the shelf in front of
   * them, and the screen lets them type what it costs. Dropping it would hide
   * half the aisle; ranking it first would be a lie.
   */
  it('keeps a product with no price yet, and ranks it last', async () => {
    mockCompareProducts.mockResolvedValue(
      comparison([
        {
          skuId: 'sku-sem-preco',
          name: 'Café sem preço',
          reference: false,
          status: 'MISSING_OBSERVATION',
          message: 'Sem preço registrado.',
        },
        {
          skuId: 'sku-outro',
          name: 'Café da casa',
          reference: false,
          status: 'COMPARABLE',
          normalizedPrice: { amount: '22.80', unit: 'KG' },
        },
      ]),
    );

    const options = await listAlternatives(item);

    expect(options.map((option) => option.skuId)).toEqual([
      'sku-outro',
      'sku-sem-preco',
    ]);
    expect(options[1].price).toBeUndefined();
  });

  it('leaves out what cannot be measured on the same basis', async () => {
    mockCompareProducts.mockResolvedValue(
      comparison([
        {
          skuId: 'sku-liquido',
          name: 'Café líquido',
          reference: false,
          status: 'INCOMPATIBLE_UNIT',
          message: 'Unidades incompatíveis.',
        },
      ]),
    );

    await expect(listAlternatives(item)).resolves.toEqual([]);
  });

  it('asks the API nothing when the catalog knows no other product', async () => {
    mockSearchSkus.mockResolvedValue(found('sku-cafe'));

    await expect(listAlternatives(item)).resolves.toEqual([]);
    expect(mockCompareProducts).not.toHaveBeenCalled();
  });
});

describe('substituteCartItem', () => {
  const alternative = {
    id: 'sku-outro',
    skuId: 'sku-outro',
    name: 'Café da casa',
    brand: 'Marca própria',
    unit: 'PACKAGE',
    comparablePrice: { amount: '22.80', unit: 'KG' },
  };

  beforeEach(() =>
    mockApi.post.mockResolvedValue({ data: { id: 'session-1' } }),
  );

  it('replaces the line through the API the backend already exposes', async () => {
    await substituteCartItem('session-1', item, alternative, '11.40');

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cart-items/item-1/substitutions',
      expect.objectContaining({
        replacement: expect.objectContaining({
          name: 'Café da casa',
          brand: 'Marca própria',
          priceAmount: '11.40',
        }),
      }),
    );
  });

  /**
   * The price that reaches the cart is the one confirmed at the shelf, not an
   * observation that may be weeks old.
   */
  it('sends the price the shopper confirmed, not the one on record', async () => {
    await substituteCartItem(
      'session-1',
      item,
      { ...alternative, price: { amount: '9.99', observedAt: '2026-01-01' } },
      '11.40',
    );

    const sent = mockApi.post.mock.calls[0][1] as {
      replacement: { priceAmount: string };
    };

    expect(sent.replacement.priceAmount).toBe('11.40');
  });

  it('records the swap as the shopper choice, with a typed price', async () => {
    await substituteCartItem('session-1', item, alternative, '11.40');

    const sent = mockApi.post.mock.calls[0][1] as {
      replacement: { entryMethod: string; priceSource: string };
    };

    expect(sent.replacement.entryMethod).toBe('MANUAL');
    expect(sent.replacement.priceSource).toBe('MANUAL');
  });

  it('keeps how much the shopper is buying: only the product changes', async () => {
    await substituteCartItem('session-1', item, alternative, '11.40');

    const sent = mockApi.post.mock.calls[0][1] as {
      replacement: { quantity: string; unit: string };
    };

    expect(sent.replacement.quantity).toBe('3.000000');
    expect(sent.replacement.unit).toBe('PACKAGE');
  });

  it('returns the session the API answered, totals included', async () => {
    const session = { id: 'session-1', summary: { totalAmount: '34.20' } };
    mockApi.post.mockResolvedValue({ data: session });

    await expect(
      substituteCartItem('session-1', item, alternative, '11.40'),
    ).resolves.toBe(session);
  });
});
