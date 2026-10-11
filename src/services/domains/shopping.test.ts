import { UNIT_IDS } from '@/services/domains/referenceData';
import {
  PACKAGE_PRICE_BASIS,
  addCartItem,
  getActiveSession,
  type AddCartItemInput,
} from '@/services/domains/shopping';

const SESSION_ID = '40000000-0000-0000-0000-000000000001';

const input: AddCartItemInput = {
  skuId: '20000000-0000-0000-0000-000000000001',
  nameSnapshot: 'Café torrado e moído',
  brandSnapshot: 'Pilão',
  variantSnapshot: 'Extraforte',
  packageQuantitySnapshot: '500.000000',
  packageUnitIdSnapshot: UNIT_IDS.gram,
  quantity: '4.000000',
  quantityUnitId: UNIT_IDS.package,
  priceAmount: '13.90',
  ...PACKAGE_PRICE_BASIS,
};

describe('getActiveSession', () => {
  it('returns the session the cart lines belong to', async () => {
    const session = await getActiveSession();

    expect(session).toMatchObject({ id: SESSION_ID, status: 'ACTIVE' });
  });

  it('carries the budget as a decimal string and its currency', async () => {
    const session = await getActiveSession();

    expect(session?.budgetAmount).toBe('400.00');
    expect(session?.currency).toBe('BRL');
  });
});

describe('addCartItem', () => {
  it('returns an active line in the session', async () => {
    const item = await addCartItem(SESSION_ID, input);

    expect(item).toMatchObject({
      shoppingSessionId: SESSION_ID,
      status: 'ACTIVE',
      version: 0,
    });
    expect(item.id).toEqual(expect.any(String));
  });

  it('echoes the snapshots the shopper confirmed', async () => {
    const item = await addCartItem(SESSION_ID, input);

    expect(item).toMatchObject({
      nameSnapshot: 'Café torrado e moído',
      brandSnapshot: 'Pilão',
      variantSnapshot: 'Extraforte',
      packageQuantitySnapshot: '500.000000',
      packageUnitIdSnapshot: UNIT_IDS.gram,
    });
  });

  it('states the price basis, so the amount is not ambiguous', async () => {
    const item = await addCartItem(SESSION_ID, input);

    // 13.90 for 1 PACKAGE, not 13.90 per kilo.
    expect(item.priceAmount).toBe('13.90');
    expect(item.priceBasisQuantity).toBe('1');
    expect(item.priceBasisUnitId).toBe(UNIT_IDS.package);
  });

  it('accepts a line with no SKU, which is the unknown-code path', async () => {
    const item = await addCartItem(SESSION_ID, {
      ...input,
      skuId: null,
      brandSnapshot: null,
      variantSnapshot: null,
      packageQuantitySnapshot: null,
      packageUnitIdSnapshot: null,
    });

    expect(item.skuId).toBeNull();
    expect(item.nameSnapshot).toBe('Café torrado e moído');
  });

  it('accepts a weighed line priced per kilo', async () => {
    const item = await addCartItem(SESSION_ID, {
      ...input,
      skuId: '20000000-0000-0000-0000-000000000003',
      nameSnapshot: 'Banana prata',
      packageQuantitySnapshot: null,
      packageUnitIdSnapshot: null,
      quantity: '0.738000',
      quantityUnitId: UNIT_IDS.kilogram,
      priceAmount: '6.99',
      priceBasisQuantity: '1',
      priceBasisUnitId: UNIT_IDS.kilogram,
    });

    expect(item.quantity).toBe('0.738000');
    expect(item.priceBasisUnitId).toBe(UNIT_IDS.kilogram);
  });

  it('keeps every decimal as a string, never a float', async () => {
    const item = await addCartItem(SESSION_ID, input);

    for (const value of [
      item.quantity,
      item.priceAmount,
      item.priceBasisQuantity,
      item.packageQuantitySnapshot,
    ]) {
      expect(typeof value).toBe('string');
    }
  });
});
