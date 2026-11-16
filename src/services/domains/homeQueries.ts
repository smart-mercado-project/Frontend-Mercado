import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  cancelSession,
  getActiveSession,
  listRecentPurchases,
  startSession,
  type StartSessionInput,
} from '@/services/domains/shopping';
import { listShoppingLists } from '@/services/domains/shoppingLists';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';
import { comparisonStore } from '@/stores/comparisonStore';

// Keys are specific to Home so they never collide with other screens' caches.
export const homeActiveSessionKey = ['home', 'active-session'] as const;
const homeListsKey = ['home', 'planned-lists'] as const;
export const homeRecentPurchasesKey = ['home', 'recent-purchases'] as const;

/** How many purchases Home lists; the full history is a screen of its own. */
export const RECENT_PURCHASES = 3;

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

/** The last few purchases, for Home to show what was spent lately. */
export function useRecentPurchases() {
  return useQuery({
    queryKey: homeRecentPurchasesKey,
    queryFn: () => listRecentPurchases(RECENT_PURCHASES),
    retry: 1,
  });
}

/** Gives up on the open trip; Home goes back to planning the next one. */
export function useCancelSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => cancelSession(sessionId),
    onSuccess: () => {
      queryClient.setQueryData(homeActiveSessionKey, null);
      // A comparison belongs to the purchase that just ended.
      comparisonStore.clear();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: homeActiveSessionKey });
    },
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
