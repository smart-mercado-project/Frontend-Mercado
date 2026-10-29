import {
  lookUpBarcode,
  normalizeIdentifier,
  searchSkus,
  type CatalogSku,
} from '@/services/domains/catalog';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn() },
}));

const mockApi = jest.mocked(api);

const sku: CatalogSku = {
  id: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  packageContent: { quantity: '500.000000', unit: 'G' },
  sellingMode: 'FIXED_PACKAGE',
};

describe('normalizeIdentifier', () => {
  it('keeps only digits', () => {
    expect(normalizeIdentifier('789 1000-315.385')).toBe('7891000315385');
  });

  it('returns an empty string when there is no digit', () => {
    expect(normalizeIdentifier('abc')).toBe('');
  });
});

describe('lookUpBarcode', () => {
  beforeEach(() => mockApi.get.mockReset());

  it('sends the normalized barcode as a query param', async () => {
    mockApi.get.mockResolvedValue({ data: { found: true, sku } });

    await lookUpBarcode(' 7891000-315385 ');

    expect(mockApi.get).toHaveBeenCalledWith('/api/catalog/lookup', {
      params: { barcode: '7891000315385' },
    });
  });

  it('returns the presentation the catalog resolved', async () => {
    mockApi.get.mockResolvedValue({ data: { found: true, sku } });

    await expect(lookUpBarcode('7891000315385')).resolves.toEqual(sku);
  });

  it('returns null for an unknown code, which is not an error', async () => {
    mockApi.get.mockResolvedValue({ data: { found: false } });

    await expect(lookUpBarcode('0000000000000')).resolves.toBeNull();
  });

  it('returns null when the API says found but sends no presentation', async () => {
    mockApi.get.mockResolvedValue({ data: { found: true } });

    await expect(lookUpBarcode('7891000315385')).resolves.toBeNull();
  });

  it('lets a transport failure reach the caller', async () => {
    mockApi.get.mockRejectedValue(new Error('Network Error'));

    await expect(lookUpBarcode('7891000315385')).rejects.toThrow(
      'Network Error',
    );
  });
});

describe('searchSkus', () => {
  beforeEach(() => mockApi.get.mockReset());

  it('trims the query and returns the items', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [sku] } });

    await expect(searchSkus('  café  ')).resolves.toEqual([sku]);
    expect(mockApi.get).toHaveBeenCalledWith('/api/catalog/skus', {
      params: { q: 'café' },
    });
  });

  it('returns an empty list when nothing matches', async () => {
    mockApi.get.mockResolvedValue({ data: { items: [] } });

    await expect(searchSkus('zzz')).resolves.toEqual([]);
  });
});
