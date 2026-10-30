import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getActiveSession,
  startSession,
  type StartSessionInput,
} from '@/services/domains/shopping';
import { listShoppingLists } from '@/services/domains/shoppingLists';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';

// Keys are specific to Home so they never collide with other screens' caches.
export const homeActiveSessionKey = ['home', 'active-session'] as const;
const homeListsKey = ['home', 'planned-lists'] as const;

/** The shopper's open trip, or null when there is none. */
export function useActiveSession() {
  return useQuery({
    queryKey: homeActiveSessionKey,
    queryFn: getActiveSession,
    retry: 1,
  });
}

/** Planned lists for the picker. Only loads while the sheet is open. */
export function usePlannedLists(enabled: boolean) {
  return useQuery({
    queryKey: homeListsKey,
    queryFn: listShoppingLists,
    enabled,
    retry: 1,
  });
}

export function useStartSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: StartSessionInput) => startSession(input),
    onSuccess: (session) => {
      queryClient.setQueryData(homeActiveSessionKey, session);
      void queryClient.invalidateQueries({ queryKey: homeActiveSessionKey });
    },
    onError: (error) => {
      // 409: a trip is already open, so Home should show it.
      const result = classifyRequestError(error);
      if (result.kind === 'http' && result.status === 409) {
        void queryClient.invalidateQueries({ queryKey: homeActiveSessionKey });
      }
    },
  });
}
