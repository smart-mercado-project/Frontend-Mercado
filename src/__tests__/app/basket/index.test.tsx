import { fireEvent, render, screen } from '@testing-library/react-native';

import BasketScreen from '@/app/basket/index';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import { getActiveSession } from '@/services/domains/shopping';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush }),
  useFocusEffect: (callback: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');

    useEffect(callback, [callback]);
  },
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

jest.mock('@/services/domains/shopping', () => ({
  getActiveSession: jest.fn(),
  removeCartItem: jest.fn(),
  startSession: jest.fn(),
  updateBudget: jest.fn(),
  updateCartItem: jest.fn(),
}));

const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);
const mockGetActiveSession = jest.mocked(getActiveSession);

const session = {
  id: 'session-1',
  budgetAmount: null,
  items: [
    {
      id: 'item-1',
      name: 'Café torrado e moído',
      brand: 'Pilão',
      variant: 'Extraforte',
      packageContent: { quantity: '500.000000', unit: 'G' },
      quantity: '1.000000',
      unit: 'PACKAGE',
      priceAmount: '13.90',
      priceUnit: 'PACKAGE',
      totalAmount: '13.90',
    },
  ],
  summary: { itemCount: 1, totalAmount: '13.90', overBudget: false },
} as unknown as Awaited<ReturnType<typeof getActiveSession>>;

describe('BasketScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListMeasurementUnits.mockResolvedValue([
      { code: 'G', symbol: 'g', dimension: 'MASS' },
      { code: 'PACKAGE', symbol: 'pacote', dimension: 'PACKAGE_COUNT' },
    ]);
  });

  it('offers both ways in from the empty cart itself', async () => {
    mockGetActiveSession.mockResolvedValue(null);

    await render(<BasketScreen />);

    await fireEvent.press(
      await screen.findByLabelText('Adicionar o primeiro produto'),
    );
    expect(mockPush).toHaveBeenCalledWith('/basket/add-item');

    await fireEvent.press(screen.getByLabelText('Trazer de uma lista'));
    expect(mockPush).toHaveBeenCalledWith('/lists');
  });

  it('hides a checkout there is nothing to check out', async () => {
    mockGetActiveSession.mockResolvedValue(null);

    await render(<BasketScreen />);

    await screen.findByText('Seu carrinho está vazio');
    expect(screen.queryByText('Finalizar compra')).toBeNull();
  });

  /**
   * Adding is what a shopper repeats all trip, so it cannot wait at the end of
   * a list that keeps growing.
   */
  it('keeps adding in reach once the cart has items', async () => {
    mockGetActiveSession.mockResolvedValue(session);

    await render(<BasketScreen />);

    await fireEvent.press(await screen.findByLabelText('Adicionar produto'));

    expect(mockPush).toHaveBeenCalledWith('/basket/add-item');
  });

  /**
   * There is no endpoint that closes a trip and no review screen to close it
   * on, so the control says so rather than answering a tap with nothing.
   */
  it('admits that finishing is not ready instead of going quiet', async () => {
    mockGetActiveSession.mockResolvedValue(session);

    await render(<BasketScreen />);

    expect(
      await screen.findByLabelText('Finalizar compra: ainda não disponível'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Finalizar compra')).toBeNull();
  });
});
