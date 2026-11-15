import { useQuery } from '@tanstack/react-query';
import { listItemHistory } from '@/services/offline/shoppingRepository';

export function useItemHistory(query: string, enabled: boolean) {
  const result = useQuery({
    queryKey: ['item-history', query],
    queryFn: () => listItemHistory({ q: query }),
    enabled,
  });

  return {
    items: result.data ?? [],
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error,
    refetch: result.refetch,
  };
}
