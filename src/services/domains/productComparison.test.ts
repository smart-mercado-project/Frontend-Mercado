import {
  compareProducts,
  listComparisonGroups,
  listPriceObservations,
  recordPriceObservation,
  type ComparisonResult,
} from '@/services/domains/productComparison';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const mockApi = jest.mocked(api);

const result: ComparisonResult = {
  comparisonGroupName: 'Price per kilogram',
  comparisonUnit: 'KG',
  referenceSkuId: 'sku-a',
  referenceNormalizedPrice: { amount: '27.80', unit: 'KG' },
  items: [
    {
      skuId: 'sku-a',
      name: 'Café torrado e moído',
      reference: true,
      status: 'COMPARABLE',
      normalizedPrice: { amount: '27.80', unit: 'KG' },
    },
    {
      skuId: 'sku-b',
      name: 'Café torrado e moído',
      reference: false,
      status: 'MISSING_OBSERVATION',
      message: 'Sem preço registrado.',
    },
  ],
};

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.post.mockResolvedValue({ data: result });
});

describe('compareProducts', () => {
  it('asks for the products the caller named', async () => {
    await compareProducts({ skuIds: ['sku-a', 'sku-b'] });

    expect(mockApi.post).toHaveBeenCalledWith('/api/comparisons', {
      skuIds: ['sku-a', 'sku-b'],
    });
  });

  it('carries the reference the shopper chose to measure against', async () => {
    await compareProducts({
      skuIds: ['sku-a', 'sku-b'],
      referenceSkuId: 'sku-b',
      comparisonUnit: 'KG',
    });

    expect(mockApi.post).toHaveBeenCalledWith('/api/comparisons', {
      skuIds: ['sku-a', 'sku-b'],
      referenceSkuId: 'sku-b',
      comparisonUnit: 'KG',
    });
  });

  /**
   * A product with no price the shopper has seen cannot be ranked, and the
   * API says so per product instead of dropping it. The screen has to be able
   * to tell that apart from a cheap one.
   */
  it('keeps a product the comparison could not rank, and why', async () => {
    const answer = await compareProducts({ skuIds: ['sku-a', 'sku-b'] });

    expect(answer.items).toHaveLength(2);
    expect(answer.items[1].status).toBe('MISSING_OBSERVATION');
    expect(answer.items[1].normalizedPrice).toBeUndefined();
  });
});

describe('listComparisonGroups', () => {
  it('unwraps the bases a comparison can be made on', async () => {
    mockApi.get.mockResolvedValue({
      data: { items: [{ id: 'g1', name: 'Price per kilogram', unit: 'KG' }] },
    });

    await expect(listComparisonGroups()).resolves.toEqual([
      { id: 'g1', name: 'Price per kilogram', unit: 'KG' },
    ]);
  });
});

describe('price observations', () => {
  it('records a shelf price against the product it belongs to', async () => {
    mockApi.post.mockResolvedValue({ data: { id: 'obs-1' } });

    await recordPriceObservation({ skuId: 'sku-a', amount: '13.90' });

    expect(mockApi.post).toHaveBeenCalledWith('/api/price-observations', {
      skuId: 'sku-a',
      amount: '13.90',
    });
  });

  it('asks only for the product it was given', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await listPriceObservations('sku-a');

    expect(mockApi.get).toHaveBeenCalledWith('/api/price-observations', {
      params: { skuId: 'sku-a' },
    });
  });

  it('asks for every product when none is named', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await listPriceObservations();

    expect(mockApi.get).toHaveBeenCalledWith('/api/price-observations', {
      params: undefined,
    });
  });
});
