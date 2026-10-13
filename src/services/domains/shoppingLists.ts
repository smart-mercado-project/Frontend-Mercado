/**
 * MOCKED: Backend-Mercado has no shopping-list endpoint. `shoppingListId` and
 * `sessionListItemId` are reserved, and `SHOPPING_LISTS_NOT_SUPPORTED` exists.
 * The paths below are proposals only: GET/POST /api/shopping-lists and
 * PUT/DELETE /api/shopping-lists/{id}.
 */
const MOCKED = true;
const MOCK_DELAY_MS = 500;
const MOCK_SCENARIO: 'populated' | 'empty' | 'error' | 'slow' = 'populated'; // Change to test loading, empty, and error states; slow waits 3000 ms.

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export type ShoppingListItem = {
  id: string;
  name: string;
  category: string | null;
  quantity: string;
  unit: string;
};

export type ShoppingList = {
  id: string;
  name: string;
  items: ShoppingListItem[];
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
};

export type SaveShoppingListInput = {
  id?: string;
  name?: string;
  items: (Omit<ShoppingListItem, 'id'> & { id?: string })[];
};

type MockScenario = 'populated' | 'empty' | 'error' | 'slow';

const mockScenario = (): MockScenario => MOCK_SCENARIO;

function shouldSeedMockData(): boolean {
  const scenario = mockScenario();

  return MOCKED && scenario !== 'empty' && scenario !== 'error';
}

function copyList(list: ShoppingList): ShoppingList {
  return { ...list, items: list.items.map((item) => ({ ...item })) };
}

function createSeedLists(): ShoppingList[] {
  const now = new Date();
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'mock-shopping-list-week',
      name: 'Compras da semana',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(0),
      lastUsedAt: daysAgo(2),
      items: [
        {
          id: 'mock-shopping-list-week-item-1',
          name: 'Arroz agulhinha',
          category: 'Mercearia',
          quantity: '2.000000',
          unit: 'KG',
        },
        {
          id: 'mock-shopping-list-week-item-2',
          name: 'Café torrado',
          category: 'Mercearia',
          quantity: '1.000000',
          unit: 'KG',
        },
        {
          id: 'mock-shopping-list-week-item-3',
          name: 'Leite integral',
          category: 'Laticínios',
          quantity: '2.000000',
          unit: 'L',
        },
        {
          id: 'mock-shopping-list-week-item-4',
          name: 'Sabão em pó',
          category: 'Limpeza',
          quantity: '2.000000',
          unit: 'KG',
        },
      ],
    },
    {
      id: 'mock-shopping-list-month',
      name: 'Compras do mês',
      createdAt: daysAgo(30),
      updatedAt: daysAgo(1),
      lastUsedAt: null,
      items: [
        {
          id: 'mock-shopping-list-month-item-1',
          name: 'Feijão carioca',
          category: 'Mercearia',
          quantity: '2.000000',
          unit: 'KG',
        },
        {
          id: 'mock-shopping-list-month-item-2',
          name: 'Óleo de soja',
          category: 'Mercearia',
          quantity: '3.000000',
          unit: 'L',
        },
        {
          id: 'mock-shopping-list-month-item-3',
          name: 'Macarrão',
          category: 'Mercearia',
          quantity: '4.000000',
          unit: 'PACKAGE',
        },
        {
          id: 'mock-shopping-list-month-item-4',
          name: 'Detergente',
          category: 'Limpeza',
          quantity: '4.000000',
          unit: 'UNIT',
        },
        {
          id: 'mock-shopping-list-month-item-5',
          name: 'Papel higiênico',
          category: 'Higiene',
          quantity: '1.000000',
          unit: 'PACKAGE',
        },
      ],
    },
  ];
}

let mockLists: ShoppingList[] = shouldSeedMockData() ? createSeedLists() : [];
let nextMockId = 1;

async function prepareMockRequest(): Promise<void> {
  const scenario = mockScenario();
  await delay(scenario === 'slow' ? 3000 : MOCK_DELAY_MS);

  if (scenario === 'error') {
    throw new Error('Não foi possível acessar as listas simuladas.');
  }
}

/** Returns reusable plans, with the most recently changed list first. */
export async function listShoppingLists(): Promise<ShoppingList[]> {
  if (MOCKED) {
    await prepareMockRequest();

    return mockLists
      .slice()
      .sort(
        (left, right) =>
          new Date(right.updatedAt).getTime() -
          new Date(left.updatedAt).getTime(),
      )
      .map(copyList);
  }

  throw new Error('Listas de compras não suportadas.');
}

/** Creates a list or replaces its reusable name and planned items. */
export async function saveShoppingList(
  input: SaveShoppingListInput,
): Promise<ShoppingList> {
  if (MOCKED) {
    await prepareMockRequest();

    const now = new Date().toISOString();
    const name = input.name?.trim() || buildDefaultListName();
    const items = input.items.map((item) => ({
      ...item,
      id: item.id ?? `mock-shopping-list-item-${nextMockId++}`,
    }));

    if (input.id) {
      const index = mockLists.findIndex((list) => list.id === input.id);

      if (index < 0) {
        throw new Error(`Lista não encontrada: ${input.id}`);
      }

      const existing = mockLists[index];
      const updated: ShoppingList = {
        ...existing,
        name,
        items,
        updatedAt: now,
      };
      mockLists = mockLists.map((list, listIndex) =>
        listIndex === index ? updated : list,
      );

      return copyList(updated);
    }

    const created: ShoppingList = {
      id: `mock-shopping-list-${nextMockId++}`,
      name,
      items,
      createdAt: now,
      updatedAt: now,
      lastUsedAt: null,
    };
    mockLists = [...mockLists, created];

    return copyList(created);
  }

  return Promise.reject(new Error('Listas de compras não suportadas.'));
}

/** Deleting an already absent list is intentionally safe to retry. */
export async function deleteShoppingList(id: string): Promise<void> {
  if (MOCKED) {
    await prepareMockRequest();
    mockLists = mockLists.filter((list) => list.id !== id);

    return;
  }

  throw new Error('Listas de compras não suportadas.');
}

export function buildDefaultListName(now = new Date()): string {
  const date = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);

  return `Compras - ${date}`;
}

/** Restores fixture data and ID generation for isolated tests. */
export function resetShoppingListsMock(): void {
  mockLists = shouldSeedMockData() ? createSeedLists() : [];
  nextMockId = 1;
}
