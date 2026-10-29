import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getProfile, updateDefaultBudget } from '@/services/domains/profile';

export const profileKey = ['profile', 'me'] as const;

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: getProfile,
    retry: 1,
  });
}

export function useUpdateDefaultBudget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (budgetAmount: string | null) =>
      updateDefaultBudget(budgetAmount),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKey, profile);
    },
  });
}
