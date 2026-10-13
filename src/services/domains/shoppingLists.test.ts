import {
  buildDefaultListName,
  deleteShoppingList,
  listShoppingLists,
  resetShoppingListsMock,
  saveShoppingList,
} from '@/services/domains/shoppingLists';

const emptyItems: {
  name: string;
  category: string | null;
  quantity: string;
  unit: string;
}[] = [];

describe('shopping lists mock', () => {
  beforeEach(() => {
    resetShoppingListsMock();
  });

  it('creates and lists a new reusable plan', async () => {
    const created = await saveShoppingList({
      name: 'Lista nova',
      items: emptyItems,
    });
    const lists = await listShoppingLists();

    expect(created.name).toBe('Lista nova');
    expect(lists).toContainEqual(created);
  });

  it('uses the default name when the creation name is blank', async () => {
    const created = await saveShoppingList({ name: '  ', items: emptyItems });

    expect(created.name).toBe(buildDefaultListName());
  });

  it('uses the default name when an edited name is blank', async () => {
    const [list] = await listShoppingLists();
    const updated = await saveShoppingList({
      id: list.id,
      name: '',
      items: list.items,
    });

    expect(updated.name).toBe(buildDefaultListName());
  });

  it('replaces the name and items, assigning identifiers to new items', async () => {
    const [list] = await listShoppingLists();
    const updated = await saveShoppingList({
      id: list.id,
      name: 'Compras atualizadas',
      items: [
        {
          name: 'Tomate',
          category: 'Hortifruti',
          quantity: '2.000000',
          unit: 'KG',
        },
      ],
    });

    expect(updated.name).toBe('Compras atualizadas');
    expect(updated.items).toHaveLength(1);
    expect(updated.items[0]).toMatchObject({
      name: 'Tomate',
      category: 'Hortifruti',
      quantity: '2.000000',
      unit: 'KG',
    });
    expect(updated.items[0].id).toEqual(expect.any(String));
  });

  it('deletes a list and safely deletes it again', async () => {
    const [list] = await listShoppingLists();

    await deleteShoppingList(list.id);
    await deleteShoppingList(list.id);

    expect(await listShoppingLists()).not.toContainEqual(list);
  });

  it('returns copies that cannot mutate stored lists or items', async () => {
    const [list] = await listShoppingLists();

    list.name = 'Alterada fora do serviço';
    list.items[0].name = 'Item alterado fora do serviço';
    const [stored] = await listShoppingLists();

    expect(stored.name).not.toBe(list.name);
    expect(stored.items[0].name).not.toBe(list.items[0].name);
  });

  it('throws when replacing an unknown list', async () => {
    await expect(
      saveShoppingList({ id: 'missing', items: emptyItems }),
    ).rejects.toThrow('Lista não encontrada: missing');
  });

  it('sorts lists by most recently changed first', async () => {
    const lists = await listShoppingLists();

    expect(lists.map((list) => list.name)).toEqual([
      'Compras da semana',
      'Compras do mês',
    ]);
  });

  it('formats the default list name as DD/MM/YYYY', () => {
    expect(buildDefaultListName(new Date(2026, 0, 5))).toBe(
      'Compras - 05/01/2026',
    );
  });
});
