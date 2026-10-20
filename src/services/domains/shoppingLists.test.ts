import {
  buildDefaultListName,
  deleteShoppingList,
  listShoppingLists,
  saveShoppingList,
} from '@/services/domains/shoppingLists';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockApi = jest.mocked(api);

type ItemPayload = {
  id: string;
  name: string;
  plannedQuantity: string;
  plannedUnit: string;
  brand?: string | null;
  variant?: string | null;
  skuId?: string | null;
};

const itemResponse = (item: ItemPayload, position = 0) => ({
  id: item.id,
  skuId: item.skuId ?? null,
  name: item.name,
  brand: item.brand ?? null,
  variant: item.variant ?? null,
  packageContent: null,
  plannedQuantity: item.plannedQuantity,
  plannedUnit: item.plannedUnit,
  position,
  createdAt: '2026-10-13T10:00:00Z',
  updatedAt: '2026-10-13T10:00:00Z',
});

const listResponse = (
  items: ItemPayload[] = [],
  name = 'Compras da semana',
) => ({
  id: 'list-1',
  name,
  createdAt: '2026-10-06T10:00:00Z',
  updatedAt: '2026-10-13T10:00:00Z',
  lastUsedAt: null,
  itemCount: items.length,
  items: items.map((item, index) => itemResponse(item, index)),
});

const arroz: ItemPayload = {
  id: 'item-arroz',
  name: 'Arroz agulhinha',
  plannedQuantity: '2.000000',
  plannedUnit: 'KG',
};

/** The payload shape the editor hands over for an entry already saved. */
const savedArroz = {
  id: arroz.id,
  name: arroz.name,
  quantity: arroz.plannedQuantity,
  unit: arroz.plannedUnit,
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('listShoppingLists', () => {
  it('reads the owner’s lists and speaks the app’s own names', async () => {
    mockApi.get.mockResolvedValue({ data: [listResponse([arroz])] });

    const [list] = await listShoppingLists();

    expect(mockApi.get).toHaveBeenCalledWith('/api/shopping-lists');
    expect(list.name).toBe('Compras da semana');
    expect(list.items[0]).toMatchObject({
      id: 'item-arroz',
      name: 'Arroz agulhinha',
      quantity: '2.000000',
      unit: 'KG',
      position: 0,
    });
  });

  it('drops the nulls the API sends for what an entry does not have', async () => {
    mockApi.get.mockResolvedValue({ data: [listResponse([arroz])] });

    const [list] = await listShoppingLists();

    expect(list.items[0].brand).toBeUndefined();
    expect(list.items[0].skuId).toBeUndefined();
    expect(list.items[0].packageContent).toBeUndefined();
  });
});

describe('creating a list', () => {
  it('creates it by name and then adds each entry', async () => {
    mockApi.post
      .mockResolvedValueOnce({ data: listResponse([], 'Lista nova') })
      .mockResolvedValueOnce({ data: listResponse([arroz], 'Lista nova') });

    const created = await saveShoppingList({
      name: 'Lista nova',
      items: [{ name: 'Arroz agulhinha', quantity: '2.000000', unit: 'KG' }],
    });

    expect(mockApi.post).toHaveBeenNthCalledWith(1, '/api/shopping-lists', {
      name: 'Lista nova',
    });
    expect(mockApi.post).toHaveBeenNthCalledWith(
      2,
      '/api/shopping-lists/list-1/items',
      {
        skuId: undefined,
        name: 'Arroz agulhinha',
        brand: undefined,
        variant: undefined,
        plannedQuantity: '2.000000',
        plannedUnit: 'KG',
      },
    );
    expect(created.items).toHaveLength(1);
  });

  it('falls back to the dated name when the shopper leaves it blank', async () => {
    mockApi.post.mockResolvedValue({
      data: listResponse([], buildDefaultListName()),
    });

    await saveShoppingList({ name: '   ', items: [] });

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-lists', {
      name: buildDefaultListName(),
    });
  });
});

describe('editing a list', () => {
  const tomate = {
    name: 'Tomate',
    quantity: '1.000000',
    unit: 'KG',
  };

  beforeEach(() => {
    mockApi.get.mockResolvedValue({ data: listResponse([arroz]) });
    mockApi.post.mockResolvedValue({ data: listResponse([arroz]) });
    mockApi.put.mockResolvedValue({ data: listResponse([arroz]) });
    mockApi.patch.mockResolvedValue({ data: listResponse([arroz]) });
    mockApi.delete.mockResolvedValue({ data: listResponse([]) });
  });

  it('adds only what the draft gained', async () => {
    await saveShoppingList({
      id: 'list-1',
      name: 'Compras da semana',
      items: [savedArroz, tomate],
    });

    expect(mockApi.post).toHaveBeenCalledTimes(1);
    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-lists/list-1/items',
      expect.objectContaining({ name: 'Tomate' }),
    );
    expect(mockApi.put).not.toHaveBeenCalled();
    expect(mockApi.delete).not.toHaveBeenCalled();
  });

  it('removes what the draft dropped', async () => {
    await saveShoppingList({
      id: 'list-1',
      name: 'Compras da semana',
      items: [],
    });

    expect(mockApi.delete).toHaveBeenCalledWith(
      '/api/shopping-lists/list-1/items/item-arroz',
    );
    expect(mockApi.post).not.toHaveBeenCalled();
  });

  it('replaces an entry the shopper changed', async () => {
    await saveShoppingList({
      id: 'list-1',
      name: 'Compras da semana',
      items: [{ ...savedArroz, quantity: '5.000000' }],
    });

    expect(mockApi.put).toHaveBeenCalledWith(
      '/api/shopping-lists/list-1/items/item-arroz',
      expect.objectContaining({ plannedQuantity: '5.000000' }),
    );
  });

  it('leaves an untouched entry alone, since the API writes one at a time', async () => {
    await saveShoppingList({
      id: 'list-1',
      name: 'Compras da semana',
      items: [savedArroz],
    });

    expect(mockApi.put).not.toHaveBeenCalled();
    expect(mockApi.post).not.toHaveBeenCalled();
    expect(mockApi.delete).not.toHaveBeenCalled();
    expect(mockApi.patch).not.toHaveBeenCalled();
  });

  it('renames only when the name actually changed', async () => {
    await saveShoppingList({
      id: 'list-1',
      name: 'Outro nome',
      items: [savedArroz],
    });

    expect(mockApi.patch).toHaveBeenCalledWith('/api/shopping-lists/list-1', {
      name: 'Outro nome',
    });
  });
});

describe('deleteShoppingList', () => {
  it('asks the API to drop the list', async () => {
    mockApi.delete.mockResolvedValue({ data: undefined });

    await deleteShoppingList('list-1');

    expect(mockApi.delete).toHaveBeenCalledWith('/api/shopping-lists/list-1');
  });
});

describe('buildDefaultListName', () => {
  it('names a list after the day it was made', () => {
    expect(buildDefaultListName(new Date('2026-10-13T12:00:00Z'))).toBe(
      'Compras - 13/10/2026',
    );
  });
});
