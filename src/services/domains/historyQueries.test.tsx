import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { useHistorySummary } from '@/services/domains/historyQueries';
import { api } from '@/services/http/api';
import type { HistoryRange } from '@/utils/history/range';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn() },
}));

const mockApi = jest.mocked(api);

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });

  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

describe('useHistorySummary', () => {
  it('keeps the previous range on screen while the new one loads', async () => {
    let answerWeek: (value: { data: unknown }) => void = () => undefined;
    mockApi.get
      .mockResolvedValueOnce({ data: { totalSpent: '832.40' } })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answerWeek = resolve;
        }),
      );

    const hook = await renderHook(
      ({ range }: { range: HistoryRange }) => useHistorySummary(range),
      {
        initialProps: { range: { kind: 'preset', preset: '30D' } },
        wrapper: createWrapper(),
      },
    );
    await waitFor(() =>
      expect(hook.result.current.data).toEqual({ totalSpent: '832.40' }),
    );

    await hook.rerender({ range: { kind: 'preset', preset: '7D' } });

    expect(hook.result.current.isPending).toBe(false);
    expect(hook.result.current.isPlaceholderData).toBe(true);
    expect(hook.result.current.data).toEqual({ totalSpent: '832.40' });

    answerWeek({ data: { totalSpent: '120.00' } });
    await waitFor(() =>
      expect(hook.result.current.data).toEqual({ totalSpent: '120.00' }),
    );
    expect(hook.result.current.isPlaceholderData).toBe(false);
  });
});
