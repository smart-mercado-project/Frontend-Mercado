import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import { ProductHistorySheet } from '@/components/ui/basket/ProductHistorySheet';
import {
  listItemHistory,
  type ItemHistoryEntry,
} from '@/services/domains/itemHistory';

jest.mock('@/services/domains/itemHistory', () => ({
  listItemHistory: jest.fn(),
}));

const mockListItemHistory = jest.mocked(listItemHistory);
const historyEntry: ItemHistoryEntry = {
  skuId: 'sku-cafe',
  name: 'Café torrado e moído',
  brand: 'Pilão',
  variant: 'Extraforte',
  packageContent: { quantity: '500', unit: 'G' },
  lastPrice: {
    amount: '12.50',
    unit: 'PACKAGE',
    observedAt: '2026-10-12T10:00:00.000Z',
  },
  timesPurchased: 2,
  lastPurchasedAt: '2026-10-12T10:00:00.000Z',
};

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

async function renderSheet() {
  const handlers = {
    onClose: jest.fn(),
    onSelect: jest.fn(),
    onManualEntry: jest.fn(),
  };

  await render(<ProductHistorySheet visible {...handlers} />, {
    wrapper: createWrapper(),
  });

  return handlers;
}

describe('ProductHistorySheet', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockListItemHistory.mockResolvedValue([historyEntry]);
  });

  it('lists previous purchases and selects an entry', async () => {
    const { onSelect } = await renderSheet();

    expect(await screen.findByText('Café torrado e moído')).toBeTruthy();
    expect(screen.getByText(/Último preço pago:/)).toBeTruthy();
    expect(
      screen.getByText(/referência histórica, não é o preço atual/),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText('Selecionar Café torrado e moído'),
    );

    expect(onSelect).toHaveBeenCalledWith(historyEntry);
  });

  it('searches after the input debounce', async () => {
    await renderSheet();

    await fireEvent.changeText(
      screen.getByLabelText('Buscar no histórico'),
      'cafe',
    );

    await waitFor(() =>
      expect(mockListItemHistory).toHaveBeenCalledWith({ q: 'cafe' }),
    );
  });

  it('shows a loading indicator while the query is pending', async () => {
    mockListItemHistory.mockReturnValue(new Promise(() => {}));

    await renderSheet();

    expect(screen.getByTestId('history-loading')).toBeTruthy();
  });

  it('shows an empty state when there are no history entries', async () => {
    mockListItemHistory.mockResolvedValue([]);

    await renderSheet();

    expect(await screen.findByText('Seu histórico está vazio')).toBeTruthy();
  });

  it('shows an error and retries the history request', async () => {
    mockListItemHistory
      .mockRejectedValueOnce(new Error('request failed'))
      .mockResolvedValueOnce([]);

    await renderSheet();

    await fireEvent.press(await screen.findByText('Tentar de novo'));

    await waitFor(() => expect(mockListItemHistory).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Seu histórico está vazio')).toBeTruthy();
  });
});
