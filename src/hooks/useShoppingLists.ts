import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteShoppingList,
  listShoppingLists,
  saveShoppingList,
  type SaveShoppingListInput,
} from '@/services/domains/shoppingLists';

export const SHOPPING_LISTS_KEY = ['shopping-lists'] as const;

export function useShoppingLists() {
  return useQuery({
    queryKey: SHOPPING_LISTS_KEY,
    queryFn: listShoppingLists,
  });
}

export function useSaveShoppingList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveShoppingListInput) => saveShoppingList(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SHOPPING_LISTS_KEY }),
  });
}

export function useDeleteShoppingList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteShoppingList(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: SHOPPING_LISTS_KEY }),
  });
}
