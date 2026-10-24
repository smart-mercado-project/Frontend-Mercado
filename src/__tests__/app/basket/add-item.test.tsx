import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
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
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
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
    mockAddCartItem.mockResolvedValue({
      name: historyEntry.name,
    } as Awaited<ReturnType<typeof addCartItem>>);
    mockListItemHistory.mockResolvedValue([historyEntry]);
  });

  it('prefills history and adds only after form submission', async () => {
    await render(<AddCartItemScreen />, { wrapper: createWrapper() });

    await fireEvent.press(screen.getByLabelText('Histórico'));
    await screen.findByText('Histórico de produtos');
    await fireEvent.press(
      await screen.findByLabelText('Selecionar Café torrado e moído'),
    );

    expect(screen.getByDisplayValue('Café torrado e moído')).toBeTruthy();
    expect(screen.getByDisplayValue('Pilão')).toBeTruthy();
    expect(screen.getByDisplayValue('Extraforte')).toBeTruthy();
    expect(screen.getByDisplayValue('500')).toBeTruthy();
    expect(
      screen.getByLabelText('Preço por embalagem (R$) *').props.value,
    ).toBe('12,50');
    expect(mockAddCartItem).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Adicionar ao carrinho'));

    await waitFor(() => expect(mockAddCartItem).toHaveBeenCalledTimes(1));
    expect(mockAddCartItem).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({
        skuId: 'sku-cafe',
        name: historyEntry.name,
        priceAmount: '12.50',
      }),
    );
  });
});
