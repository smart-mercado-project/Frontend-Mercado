import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { AxiosError, AxiosHeaders } from 'axios';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import BasketScreen from '@/app/basket/index';
import { comparisonStore } from '@/stores/comparisonStore';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import {
  getActiveSession,
  updateChecklistStatus,
  type ShoppingSession,
} from '@/services/domains/shopping';
import {
  getSessionChangeCounts,
  listUnsyncedChanges,
} from '@/services/offline/shoppingRepository';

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
  updateChecklistStatus: jest.fn(),
}));

jest.mock('@/services/offline/shoppingRepository', () => ({
  ...jest.requireActual('@/services/offline/shoppingRepository'),
  getSessionChangeCounts: jest.fn().mockResolvedValue({
    pending: 0,
    notSynced: 0,
  }),
  listUnsyncedChanges: jest.fn().mockResolvedValue([]),
  retryUnsynced: jest.fn().mockResolvedValue(undefined),
  discardChange: jest.fn().mockResolvedValue(undefined),
}));

// The queue is off in these tests; each case below sets what the offline
// runtime would report.
let mockOfflineView: {
  status: import('@/services/offline/offlineRuntime').OfflineStatus | null;
  justSynced: boolean;
} = { status: null, justSynced: false };

jest.mock('@/hooks/useOfflineStatus', () => ({
  useOfflineStatus: () => mockOfflineView,
}));

const mockListMeasurementUnits = jest.mocked(listMeasurementUnits);
const mockGetActiveSession = jest.mocked(getActiveSession);
const mockUpdateChecklistStatus = jest.mocked(updateChecklistStatus);
const mockGetSessionChangeCounts = jest.mocked(getSessionChangeCounts);
const mockListUnsyncedChanges = jest.mocked(listUnsyncedChanges);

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
    mockGetSessionChangeCounts.mockResolvedValue({
      pending: 0,
      notSynced: 0,
    });
    mockListUnsyncedChanges.mockResolvedValue([]);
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

  it('takes the shopper to review the purchase before finishing', async () => {
    mockGetActiveSession.mockResolvedValue(session);

    await render(<BasketScreen />);

    await fireEvent.press(await screen.findByLabelText('Finalizar compra'));

    expect(mockPush).toHaveBeenCalledWith('/basket/review');
  });

  describe('without a connection', () => {
    afterEach(() => {
      mockOfflineView = { status: null, justSynced: false };
    });

    it('says the changes go later and waits for the signal to finish', async () => {
      mockGetActiveSession.mockResolvedValue(session);
      mockOfflineView = {
        status: {
          connectivity: 'offline',
          pending: 2,
          notSynced: 0,
          syncing: false,
        },
        justSynced: false,
      };

      await render(<BasketScreen />);

      expect(
        await screen.findByText(/suas alterações serão enviadas depois/),
      ).toBeTruthy();
      expect(
        screen.getByText('Para finalizar a compra, é preciso estar conectado.'),
      ).toBeTruthy();

      await fireEvent.press(screen.getByLabelText('Finalizar compra'));

      expect(mockPush).not.toHaveBeenCalledWith('/basket/review');
    });

    it('waits for queued changes to arrive before finishing', async () => {
      mockGetActiveSession.mockResolvedValue(session);
      mockGetSessionChangeCounts.mockResolvedValue({
        pending: 1,
        notSynced: 0,
      });
      mockOfflineView = {
        status: {
          connectivity: 'online',
          pending: 1,
          notSynced: 0,
          syncing: true,
        },
        justSynced: false,
      };

      await render(<BasketScreen />);

      expect(
        await screen.findByText('Sincronizando 1 alteração…'),
      ).toBeTruthy();
      expect(
        screen.getByText(
          'Aguarde o envio das alterações para finalizar a compra.',
        ),
      ).toBeTruthy();

      await fireEvent.press(screen.getByLabelText('Finalizar compra'));

      expect(mockPush).not.toHaveBeenCalledWith('/basket/review');
    });

    it('blocks finishing and opens resolution for refused session changes', async () => {
      mockGetActiveSession.mockResolvedValue(session);
      mockGetSessionChangeCounts.mockResolvedValue({
        pending: 0,
        notSynced: 1,
      });
      mockListUnsyncedChanges.mockResolvedValue([
        { opId: 'op-1', description: 'Adicionar Leite' },
      ]);

      await render(<BasketScreen />);

      expect(
        await screen.findByText(
          'Revise as alterações não aceitas para finalizar a compra.',
        ),
      ).toBeTruthy();
      expect(
        screen.getByLabelText('Finalizar compra').props.accessibilityState,
      ).toMatchObject({ disabled: true });

      await fireEvent.press(
        screen.getByText('Revisar alterações não aceitas'),
      );

      expect(await screen.findByText('Alterações não aceitas')).toBeTruthy();
      expect(screen.getByText('Adicionar Leite')).toBeTruthy();
      expect(mockListUnsyncedChanges).toHaveBeenCalledWith('session-1');
    });
  });

  it('keeps its actions clear of the navigation bar', async () => {
    mockGetActiveSession.mockResolvedValue(session);

    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 360, height: 800 },
          insets: { top: 30, right: 0, bottom: 24, left: 0 },
        }}
      >
        <BasketScreen />
      </SafeAreaProvider>,
    );

    expect(await screen.findByTestId('basket-actions')).toHaveStyle({
      paddingBottom: 40,
    });
  });
});

describe('BasketScreen with the list the purchase started from', () => {
  const fromList = {
    ...session,
    shoppingListName: 'Compras da semana',
    items: [
      {
        ...(session as ShoppingSession).items[0],
        id: 'item-1',
        sessionListItemId: 'coffee',
      },
    ],
    checklist: [
      {
        id: 'coffee',
        name: 'Café torrado',
        plannedQuantity: '1.000000',
        plannedUnit: 'PACKAGE',
        status: 'PENDING',
        activeCartItemIds: ['item-1'],
      },
      {
        id: 'soap',
        name: 'Sabão em pó',
        plannedQuantity: '2.000000',
        plannedUnit: 'KG',
        status: 'PENDING',
        activeCartItemIds: [],
      },
    ],
  } as unknown as ShoppingSession;

  beforeEach(() => {
    mockListMeasurementUnits.mockResolvedValue([]);
    mockGetActiveSession.mockResolvedValue(fromList);
  });

  it('shows how much of the list is picked up, and opens it', async () => {
    await render(<BasketScreen />);

    await fireEvent.press(
      await screen.findByLabelText('Lista: 0 de 2 coletados'),
    );

    expect(screen.getByText('Checklist • Compras da semana')).toBeTruthy();
    expect(screen.getByText('1 de 2 itens no carrinho')).toBeTruthy();
    expect(screen.getByText('No carrinho')).toBeTruthy();
    expect(screen.getByText('Pendente')).toBeTruthy();
  });

  it('tags the lines bought for the list', async () => {
    await render(<BasketScreen />);

    expect(await screen.findByText('da lista')).toBeTruthy();
  });

  it('marks an item at once and keeps what the server answers', async () => {
    const checked = {
      ...fromList,
      checklist: fromList.checklist?.map((item) =>
        item.id === 'coffee' ? { ...item, status: 'CHECKED' as const } : item,
      ),
    };
    mockUpdateChecklistStatus.mockResolvedValue(checked);

    await render(<BasketScreen />);
    await fireEvent.press(
      await screen.findByLabelText('Lista: 0 de 2 coletados'),
    );
    await fireEvent.press(screen.getByLabelText('Café torrado: coletado'));

    expect(mockUpdateChecklistStatus).toHaveBeenCalledWith(
      'session-1',
      'coffee',
      'CHECKED',
    );
    expect(await screen.findByText('Coletado')).toBeTruthy();
    expect(screen.getByLabelText('Lista: 1 de 2 coletados')).toBeTruthy();
  });

  it('puts the mark back and says why when the server refuses it', async () => {
    mockUpdateChecklistStatus.mockRejectedValue(
      new AxiosError(
        'Conflict',
        'ERR_BAD_REQUEST',
        undefined,
        {},
        {
          status: 409,
          statusText: '',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { code: 'CHECKLIST_ITEM_HAS_ACTIVE_CART_ITEMS' },
        },
      ),
    );

    await render(<BasketScreen />);
    await fireEvent.press(
      await screen.findByLabelText('Lista: 0 de 2 coletados'),
    );
    await fireEvent.press(screen.getByLabelText('Não vou levar Sabão em pó'));

    expect(
      await screen.findByText(/Remova-o do carrinho antes de pular/),
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Pulado')).toBeNull());
  });

  it('opens the add screen bound to the item', async () => {
    await render(<BasketScreen />);
    await fireEvent.press(
      await screen.findByLabelText('Lista: 0 de 2 coletados'),
    );
    await fireEvent.press(screen.getByLabelText('Adicionar Sabão em pó'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/basket/add-item',
      params: { listItem: 'soap' },
    });
  });

  describe('comparing a line', () => {
    beforeEach(() => mockPush.mockClear());
    afterEach(() => comparisonStore.clear());

    it('opens the comparison in the add screen, with the line first', async () => {
      mockGetActiveSession.mockResolvedValue(session);

      await render(<BasketScreen />);
      await fireEvent.press(
        await screen.findByLabelText('Comparar Café torrado e moído'),
      );

      expect(mockPush).toHaveBeenCalledWith('/basket/add-item');
      expect(comparisonStore.get()).toMatchObject({
        replacingItemId: 'item-1',
        entries: [expect.objectContaining({ inCart: true })],
      });
    });
  });
});
