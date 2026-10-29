import type { Quantity } from '@/services/domains/catalog';
import { api } from '@/services/http/api';

const BASE = '/api/shopping-lists';

/**
 * A planned entry. It carries no price and no barcode: a list is an intention,
 * and what a product costs is only known at the shelf.
 */
export type ShoppingListItem = {
  id: string;
  /** Set when the entry points at a catalog presentation. */
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  /** The API's `plannedQuantity`, which is how much the shopper plans to buy. */
  quantity: string;
  unit: string;
  /** Saved display order, which the API owns. */
  position: number;
};

export type ShoppingList = {
  id: string;
  name: string;
  items: ShoppingListItem[];
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
};

/** An entry as the editor hands it over: no id yet when it is new. */
export type PlannedItemInput = {
  id?: string;
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  quantity: string;
  unit: string;
};

export type SaveShoppingListInput = {
  id?: string;
  name?: string;
  items: PlannedItemInput[];
};

type ItemResponse = {
  id: string;
  skuId: string | null;
  name: string;
  brand: string | null;
  variant: string | null;
  packageContent: Quantity | null;
  plannedQuantity: string;
  plannedUnit: string;
  position: number;
  createdAt: string;
  updatedAt: string;
};

type ListResponse = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
  itemCount: number;
  items: ItemResponse[];
};

/** Payload of both the add and the replace item requests. */
type ItemRequest = {
  skuId?: string;
  name: string;
  brand?: string;
  variant?: string;
  plannedQuantity: string;
  plannedUnit: string;
};

const toItem = (item: ItemResponse): ShoppingListItem => ({
  id: item.id,
  skuId: item.skuId ?? undefined,
  name: item.name,
  brand: item.brand ?? undefined,
  variant: item.variant ?? undefined,
  packageContent: item.packageContent ?? undefined,
  quantity: item.plannedQuantity,
  unit: item.plannedUnit,
  position: item.position,
});

const toList = (list: ListResponse): ShoppingList => ({
  id: list.id,
  name: list.name,
  createdAt: list.createdAt,
  updatedAt: list.updatedAt,
  lastUsedAt: list.lastUsedAt,
  items: list.items.map(toItem),
});

const toItemRequest = (item: PlannedItemInput): ItemRequest => ({
  skuId: item.skuId,
  name: item.name,
  brand: item.brand,
  variant: item.variant,
  // The API takes the amount and its unit together or not at all.
  plannedQuantity: item.quantity,
  plannedUnit: item.unit,
});

/** True when the entry still holds what the server has, so it can be left be. */
function matchesSaved(item: PlannedItemInput, saved: ShoppingListItem) {
  return (
    item.name === saved.name &&
    (item.brand ?? undefined) === saved.brand &&
    (item.variant ?? undefined) === saved.variant &&
    (item.skuId ?? undefined) === saved.skuId &&
    item.quantity === saved.quantity &&
    item.unit === saved.unit
  );
}

/** The owner's lists, most recently changed first, as the API orders them. */
export async function listShoppingLists(): Promise<ShoppingList[]> {
  const { data } = await api.get<ListResponse[]>(BASE);

  return data.map(toList);
}

export async function getShoppingList(id: string): Promise<ShoppingList> {
  const { data } = await api.get<ListResponse>(`${BASE}/${id}`);

  return toList(data);
}

/**
 * Creates a list or brings an existing one in line with the draft.
 *
 * The API has no whole-list write: the name and each entry are their own
 * request, so this walks the difference between the draft and what is saved.
 * Every entry request answers with the whole list, so the last answer is the
 * current one. A request that fails partway leaves the earlier ones applied,
 * which the screen's refetch then shows.
 */
export async function saveShoppingList(
  input: SaveShoppingListInput,
): Promise<ShoppingList> {
  const name = input.name?.trim() || buildDefaultListName();

  if (!input.id) {
    const { data } = await api.post<ListResponse>(BASE, { name });
    let latest = data;

    for (const item of input.items) {
      const added = await api.post<ListResponse>(
        `${BASE}/${data.id}/items`,
        toItemRequest(item),
      );

      latest = added.data;
    }

    return toList(latest);
  }

  const listId = input.id;
  const saved = await getShoppingList(listId);
  let latest: ListResponse | null = null;

  if (saved.name !== name) {
    const renamed = await api.patch<ListResponse>(`${BASE}/${listId}`, {
      name,
    });

    latest = renamed.data;
  }

  const keptIds = new Set(
    input.items.map((item) => item.id).filter(Boolean) as string[],
  );

  for (const item of saved.items) {
    if (keptIds.has(item.id)) continue;

    const removed = await api.delete<ListResponse>(
      `${BASE}/${listId}/items/${item.id}`,
    );

    latest = removed.data;
  }

  for (const item of input.items) {
    const existing = item.id
      ? saved.items.find((candidate) => candidate.id === item.id)
      : undefined;

    if (!existing) {
      const added = await api.post<ListResponse>(
        `${BASE}/${listId}/items`,
        toItemRequest(item),
      );

      latest = added.data;
      continue;
    }

    if (matchesSaved(item, existing)) continue;

    const updated = await api.put<ListResponse>(
      `${BASE}/${listId}/items/${existing.id}`,
      toItemRequest(item),
    );

    latest = updated.data;
  }

  return latest ? toList(latest) : await getShoppingList(listId);
}

/** The API soft-deletes, so repeating this is safe. */
export async function deleteShoppingList(id: string): Promise<void> {
  await api.delete(`${BASE}/${id}`);
}

export function buildDefaultListName(now = new Date()): string {
  const date = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);

  return `Compras - ${date}`;
}
