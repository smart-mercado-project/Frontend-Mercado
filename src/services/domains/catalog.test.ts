import {
  findSkuByIdentifier,
  normalizeIdentifier,
  searchSkus,
} from '@/services/domains/catalog';

describe('normalizeIdentifier', () => {
  it('pads to the canonical 14-digit form the backend deduplicates on', () => {
    expect(normalizeIdentifier('7891234567895')).toBe('07891234567895');
    expect(normalizeIdentifier('78912345')).toBe('00000078912345');
  });

  it('keeps a code that is already 14 digits', () => {
    expect(normalizeIdentifier('78912345678901')).toBe('78912345678901');
  });

  it('drops separators a shopper may type', () => {
    expect(normalizeIdentifier('789 1234 567895')).toBe('07891234567895');
    expect(normalizeIdentifier('789-1234-567895')).toBe('07891234567895');
  });

  it('returns an empty string when there are no digits', () => {
    expect(normalizeIdentifier('abc')).toBe('');
    expect(normalizeIdentifier('')).toBe('');
  });
});

describe('findSkuByIdentifier', () => {
  it('resolves a known code to a presentation', async () => {
    const sku = await findSkuByIdentifier('7891234567895');

    expect(sku).toMatchObject({
      productName: 'Café torrado e moído',
      brand: 'Pilão',
      variant: 'Extraforte',
      packageQuantity: '500',
      sellingMode: 'FIXED_PACKAGE',
      catalogStatus: 'CANONICAL',
    });
  });

  it('matches regardless of how the code was typed', async () => {
    const spaced = await findSkuByIdentifier('789 1234 567895');

    expect(spaced?.id).toBe('20000000-0000-0000-0000-000000000001');
  });

  it('keeps the identifier as received alongside its normalized form', async () => {
    const sku = await findSkuByIdentifier('7891234567895');

    expect(sku?.identifiers[0]).toEqual({
      type: 'GTIN_13',
      value: '7891234567895',
      normalizedValue: '07891234567895',
    });
  });

  it('answers null for an unknown code instead of throwing', async () => {
    await expect(findSkuByIdentifier('0000000000001')).resolves.toBeNull();
  });

  it('never carries a price, since price is a separate observation', async () => {
    const sku = await findSkuByIdentifier('7891234567895');

    expect(sku).not.toBeNull();
    expect(Object.keys(sku!)).not.toContain('price');
    expect(JSON.stringify(sku)).not.toMatch(/price/i);
  });

  it('pairs package contents with their unit, or omits both', async () => {
    const packaged = await findSkuByIdentifier('7891234567895');
    const loose = (await searchSkus('banana'))[0];

    expect(packaged?.packageQuantity).not.toBeNull();
    expect(packaged?.packageUnitId).not.toBeNull();
    expect(loose.packageQuantity).toBeNull();
    expect(loose.packageUnitId).toBeNull();
  });
});

describe('searchSkus', () => {
  it('matches on the product name', async () => {
    const results = await searchSkus('café');

    expect(results).toHaveLength(1);
    expect(results[0].brand).toBe('Pilão');
  });

  it('matches on the brand', async () => {
    const results = await searchSkus('piracanjuba');

    expect(results.map((sku) => sku.productName)).toEqual([
      'Leite integral UHT',
    ]);
  });

  it('ignores case and surrounding spaces', async () => {
    await expect(searchSkus('  LEITE  ')).resolves.toHaveLength(1);
  });

  it('returns an empty list when nothing matches', async () => {
    await expect(searchSkus('zzzz')).resolves.toEqual([]);
  });

  it('finds a presentation with no identifier, which only text can reach', async () => {
    const results = await searchSkus('banana');

    expect(results[0].identifiers).toEqual([]);
    expect(results[0].sellingMode).toBe('WEIGHT');
  });
});
