import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';

import AddCartItemScreen from '@/app/basket/add-item';
import { listItemHistory } from '@/services/domains/itemHistory';
import {
  addCartItem,
  getActiveSession,
  startSession,
} from '@/services/domains/shopping';
import { listMeasurementUnits } from '@/services/domains/referenceData';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  // Focused while mounted: leaving the screen is unmounting it.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/services/domains/itemHistory', () => ({
  listItemHistory: jest.fn(),
}));

jest.mock('@/services/domains/referenceData', () => ({
  listMeasurementUnits: jest.fn(),
  UNIT_CODES: {
    gram: 'G',
    kilogram: 'KG',
    millilitre: 'ML',
    litre: 'L',
    unit: 'UNIT',
    package: 'PACKAGE',
  },
}));

jest.mock('@/services/domains/catalog', () => ({
  lookUpBarcode: jest.fn(),
  searchSkus: jest.fn(),
}));

jest.mock('@/services/domains/shopping', () => ({
  addCartItem: jest.fn(),
  getActiveSession: jest.fn(),
  startSession: jest.fn(),
}));

const mockListItemHistory = jest.mocked(listItemHistory);
const mockAddCartItem = jest.mocked(addCartItem);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockStartSession = jest.mocked(startSession);
const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);
const historyEntry = {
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

describe('AddCartItemScreen product history', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockListMeasurementUnits.mockResolvedValue([
      { code: 'G', symbol: 'g', dimension: 'MASS' },
      { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
    ]);
    mockGetActiveSession.mockResolvedValue(null);
    mockStartSession.mockResolvedValue({ id: 'session-1' } as Awaited<
      ReturnType<typeof startSession>
    >);
    // Every cart change answers with the whole session, not the line.
    mockAddCartItem.mockResolvedValue({
      id: 'session-1',
      items: [],
      summary: { itemCount: 1, totalAmount: '12.50', overBudget: false },
    } as unknown as Awaited<ReturnType<typeof addCartItem>>);
    mockListItemHistory.mockResolvedValue([historyEntry]);
  });

  it('offers a history pick for confirmation instead of adding it', async () => {
    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await screen.findByText('Histórico de produtos');
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );

    // The last price is a suggestion, labelled as the old one, and nothing
    // reaches the basket until the shopper confirms it.
    expect(screen.getByLabelText('Preço na prateleira').props.value).toBe(
      '12,50',
    );
    expect(screen.getByText(/Confira na prateleira/)).toBeTruthy();
    expect(mockAddCartItem).not.toHaveBeenCalled();
  });

  it('adds the history pick once the price is confirmed', async () => {
    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({
        skuId: 'sku-cafe',
        name: historyEntry.name,
        priceAmount: '12.50',
        quantity: '1.000000',
      }),
    );
  });

  it('keeps the quantity the shopper stepped up', async () => {
    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Aumentar quantidade'));
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({ quantity: '2.000000' }),
    );
  });

  it('confirms the quick add in place, without asking where to go next', async () => {
    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    // The button promised to keep reading, so the screen says what landed and
    // stays where it is. Twenty items would otherwise mean twenty modals.
    expect(
      await screen.findByText('Café torrado e moído entrou no carrinho'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Ver carrinho')).toBeTruthy();
    expect(screen.queryByText('Item adicionado')).toBeNull();
  });

  it('refuses to add without a price, keeping what was typed', async () => {
    mockListItemHistory.mockResolvedValue([
      {
        ...historyEntry,
        lastPrice: { ...historyEntry.lastPrice, amount: '0' },
      },
    ]);

    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Do histórico'));
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );
    await fireEvent.press(screen.getByLabelText('Adicionar e continuar lendo'));

    expect(mockAddCartItem).not.toHaveBeenCalled();
    expect(screen.getByText(/Confirme o preço da prateleira/)).toBeTruthy();
  });

  it('leaves Do histórico out when nothing was bought before', async () => {
    mockListItemHistory.mockResolvedValue([]);

    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await waitFor(() =>
      expect(screen.queryByLabelText('Do histórico')).toBeNull(),
    );
    expect(screen.getByLabelText('Adicionar manualmente')).toBeTruthy();
  });

  it('keeps Do histórico while the history fails to load', async () => {
    mockListItemHistory.mockRejectedValue(new Error('offline'));

    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await waitFor(() => expect(mockListItemHistory).toHaveBeenCalled());
    // Lets the rejection land before looking.
    await act(async () => {});
    expect(screen.getByLabelText('Do histórico')).toBeTruthy();
  });
});
