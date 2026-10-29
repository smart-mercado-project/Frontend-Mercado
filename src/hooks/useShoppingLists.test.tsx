import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import {
  SHOPPING_LISTS_KEY,
  useDeleteShoppingList,
  useSaveShoppingList,
  useShoppingLists,
} from '@/hooks/useShoppingLists';
import {
  deleteShoppingList,
  listShoppingLists,
  saveShoppingList,
  type ShoppingList,
} from '@/services/domains/shoppingLists';

jest.mock('@/services/domains/shoppingLists', () => ({
  listShoppingLists: jest.fn(),
  saveShoppingList: jest.fn(),
  deleteShoppingList: jest.fn(),
}));

const mockList = jest.mocked(listShoppingLists);
const mockSave = jest.mocked(saveShoppingList);
const mockDelete = jest.mocked(deleteShoppingList);

const list: ShoppingList = {
  id: 'list-1',
  name: 'Feira',
  items: [],
  createdAt: '2026-10-06T10:00:00Z',
  updatedAt: '2026-10-13T10:00:00Z',
  lastUsedAt: null,
};

function setup() {
  // gcTime Infinity: no garbage-collection timers left running after the test.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  return { queryClient, wrapper };
}

beforeEach(() => jest.resetAllMocks());

describe('useShoppingLists', () => {
  it('loads the lists under the shared query key', async () => {
    mockList.mockResolvedValue([list]);
    const { queryClient, wrapper } = setup();

    const { result } = await renderHook(() => useShoppingLists(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([list]);
    expect(queryClient.getQueryData(SHOPPING_LISTS_KEY)).toEqual([list]);
  });

  it('exposes a failed load as an error', async () => {
    mockList.mockRejectedValue(new Error('offline'));
    const { wrapper } = setup();

    const { result } = await renderHook(() => useShoppingLists(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useSaveShoppingList', () => {
  it('saves and then invalidates the lists', async () => {
    mockSave.mockResolvedValue(list);
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const { result } = await renderHook(() => useSaveShoppingList(), {
      wrapper,
    });
    const input = { name: 'Feira', items: [] };

    await act(async () => {
      await result.current.mutateAsync(input);
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockSave).toHaveBeenCalledWith(input);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SHOPPING_LISTS_KEY });
  });

  it('does not invalidate when the save fails', async () => {
    mockSave.mockRejectedValue(new Error('boom'));
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const { result } = await renderHook(() => useSaveShoppingList(), {
      wrapper,
    });

    await act(async () => {
      await expect(result.current.mutateAsync({ items: [] })).rejects.toThrow(
        'boom',
      );
    });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('useDeleteShoppingList', () => {
  it('deletes by id and then invalidates the lists', async () => {
    mockDelete.mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const { result } = await renderHook(() => useDeleteShoppingList(), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync('list-1');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockDelete).toHaveBeenCalledWith('list-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SHOPPING_LISTS_KEY });
  });
});
