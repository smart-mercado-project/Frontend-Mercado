import {
  entryMethodFor,
  priceSourceFor,
  type AddPath,
} from '@/utils/capture/itemOrigin';

describe('entryMethodFor', () => {
  it.each<[AddPath, string]>([
    ['barcode', 'BARCODE'],
    ['catalogSearch', 'CATALOG_SEARCH'],
    ['history', 'HISTORY'],
    ['shelfLabel', 'SHELF_LABEL'],
    ['manual', 'MANUAL'],
    ['substitution', 'MANUAL'],
  ])('records %s as %s', (path, method) => {
    expect(entryMethodFor(path)).toBe(method);
  });
});

describe('priceSourceFor', () => {
  it('is MANUAL when nothing was read', () => {
    expect(priceSourceFor('13,90')).toBe('MANUAL');
  });

  it('is SHELF_LABEL when the shopper kept a price the label gave', () => {
    expect(priceSourceFor('13,90', ['15.90', '13.90'])).toBe('SHELF_LABEL');
  });

  it('is MANUAL when the shopper typed a different price', () => {
    expect(priceSourceFor('13,80', ['13.90'])).toBe('MANUAL');
  });

  it('is MANUAL when the confirmed text is not a price', () => {
    expect(priceSourceFor('', ['13.90'])).toBe('MANUAL');
  });
});
