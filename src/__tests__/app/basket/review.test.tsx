import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

import ReviewScreen from '@/app/basket/review';
import { homeActiveSessionKey } from '@/services/domains/homeQueries';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import type {
  PurchaseResponse,
  ShoppingSession,
} from '@/services/domains/shopping';
import {
  getSessionChangeCounts,
  listUnsyncedChanges,
} from '@/services/offline/shoppingRepository';
import { api } from '@/services/http/api';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');

  return {
    // Outside a navigator the screen is always focused, so this runs the
    // effect the way the first focus would.
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(effect, [effect]),
    useRouter: () => ({ back: mockBack, push: mockPush, replace: mockReplace }),
    // goBack reaches for the global router.
    router: {
      back: () => mockBack(),
      canGoBack: () => mockCanGoBack(),
      replace: (href: unknown) => mockReplace(href),
    },
  };
});

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

jest.mock('@/hooks/useOfflineStatus', () => ({
  useOfflineStatus: jest.fn(),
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

jest.mock('@/services/domains/referenceData', () => ({
  ...jest.requireActual('@/services/domains/referenceData'),
  listMeasurementUnits: jest.fn(),
}));

const mockApi = jest.mocked(api);
const mockUnits = jest.mocked(listMeasurementUnits);
const mockGetSessionChangeCounts = jest.mocked(getSessionChangeCounts);
const mockListUnsyncedChanges = jest.mocked(listUnsyncedChanges);

const session = (
  overrides: Partial<ShoppingSession> = {},
): ShoppingSession => ({
  id: 'session-1',
  status: 'ACTIVE',
  currency: 'BRL',
  budgetAmount: '300.00',
  startedAt: '2026-10-19T10:00:00Z',
  items: [
    {
      id: 'line-1',
      name: 'Arroz agulhinha',
      quantity: '1.000000',
      unit: 'PACKAGE',
      priceAmount: '28.90',
      lineTotal: '28.90',
      addedAt: '2026-10-19T10:05:00Z',
      updatedAt: '2026-10-19T10:05:00Z',
    },
    {
      id: 'line-2',
      name: 'Café torrado e moído',
      quantity: '2.000000',
      unit: 'PACKAGE',
      priceAmount: '13.90',
      lineTotal: '27.80',
      addedAt: '2026-10-19T10:06:00Z',
      updatedAt: '2026-10-19T10:06:00Z',
    },
  ],
  summary: {
    itemCount: 3,
    totalAmount: '56.70',
    remainingAmount: '243.30',
    budgetUsedPercent: 19,
    overBudget: false,
  },
  ...overrides,
});

const purchase: PurchaseResponse = {
  id: 'purchase-1',
  sessionId: 'session-1',
  completedAt: '2026-10-19T10:30:00Z',
  currency: 'BRL',
  budgetAmount: '300.00',
  totalAmount: '56.70',
  remainingAmount: '243.30',
  lineCount: 2,
};

function conflict(code: string) {
  return new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 409,
    statusText: 'Conflict',
    data: { code },
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

let queryClient: QueryClient;

async function renderReview(loaded: ShoppingSession | null = session()) {
  mockApi.get.mockResolvedValue({ data: loaded });
  queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });

  await render(
    <QueryClientProvider client={queryClient}>
      <ReviewScreen />
    </QueryClientProvider>,
  );
}

const finishButton = () => screen.getByLabelText('Finalizar compra');

describe('ReviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSessionChangeCounts.mockResolvedValue({
      pending: 0,
      notSynced: 0,
    });
    mockListUnsyncedChanges.mockResolvedValue([]);
    mockCanGoBack.mockReturnValue(true);
    mockUnits.mockResolvedValue([
      { code: 'PACKAGE', symbol: 'pct', dimension: 'PACKAGE_COUNT' },
    ]);
  });

  it('shows the active purchase with its lines and total', async () => {
    await renderReview();

    expect(await screen.findByText('Arroz agulhinha')).toBeTruthy();
    expect(screen.getByText('Café torrado e moído')).toBeTruthy();
    expect(screen.getByText('2 pct')).toBeTruthy();
    expect(screen.getByText(/27,80$/)).toBeTruthy();
    expect(screen.getByText(/56,70$/)).toBeTruthy();
    expect(screen.getByText(/^3 itens • teto de/)).toBeTruthy();
  });

  it('shows the purchase without a list as a plain cart summary', async () => {
    await renderReview();

    await screen.findByText('Itens da compra');
    expect(screen.queryByText('Checklist da lista')).toBeNull();
  });

  it('does not offer to finish an empty cart', async () => {
    await renderReview(session({ items: [] }));

    expect(await screen.findByText('Seu carrinho está vazio')).toBeTruthy();
    expect(screen.queryByLabelText('Finalizar compra')).toBeNull();
  });

  it('blocks finishing while session changes are still pending', async () => {
    mockGetSessionChangeCounts.mockResolvedValue({
      pending: 1,
      notSynced: 0,
    });
    await renderReview();

    await screen.findByText('Arroz agulhinha');

    expect(
      screen.getByText(
        'Aguarde o envio das alterações para finalizar a compra.',
      ),
    ).toBeTruthy();
    expect(finishButton().props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(mockApi.post).not.toHaveBeenCalled();
  });

  it('blocks finishing and opens resolution for refused session changes', async () => {
    mockGetSessionChangeCounts.mockResolvedValue({
      pending: 0,
      notSynced: 1,
    });
    mockListUnsyncedChanges.mockResolvedValue([
      { opId: 'op-1', description: 'Alterar Arroz' },
    ]);
    await renderReview();

    await screen.findByText('Arroz agulhinha');

    expect(finishButton().props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(
      screen.getByText('Revisar alterações não aceitas'),
    );

    expect(await screen.findByText('Alterações não aceitas')).toBeTruthy();
    expect(screen.getByText('Alterar Arroz')).toBeTruthy();
    expect(mockListUnsyncedChanges).toHaveBeenCalledWith('session-1');
    expect(mockApi.post).not.toHaveBeenCalled();
  });

  it('does not offer to finish when there is no active purchase', async () => {
    await renderReview(null);

    expect(await screen.findByText('Seu carrinho está vazio')).toBeTruthy();
    expect(screen.queryByLabelText('Finalizar compra')).toBeNull();
  });

  it('goes back to the cart to adjust items', async () => {
    await renderReview();

    await fireEvent.press(await screen.findByText('Voltar ao carrinho'));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('reaches the cart even when nothing is behind the screen', async () => {
    mockCanGoBack.mockReturnValue(false);
    await renderReview();

    await fireEvent.press(await screen.findByText('Voltar ao carrinho'));

    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/basket');
  });

  it('tells the home screen the purchase is no longer in progress', async () => {
    mockApi.post.mockResolvedValue({ status: 201, data: purchase });
    await renderReview();
    queryClient.setQueryData(homeActiveSessionKey, session());
    await screen.findByText('Arroz agulhinha');
    const invalidateQueries = jest.spyOn(queryClient, 'invalidateQueries');

    await fireEvent.press(finishButton());

    await waitFor(() =>
      expect(queryClient.getQueryData(homeActiveSessionKey)).toBeNull(),
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['history'],
    });
  });

  it('disables the button and sends once while finishing', async () => {
    mockApi.post.mockReturnValue(new Promise(() => undefined));
    await renderReview();
    await screen.findByText('Arroz agulhinha');

    await fireEvent.press(finishButton());
    await fireEvent.press(finishButton());

    expect(finishButton().props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });
    expect(mockApi.post).toHaveBeenCalledTimes(1);
    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/complete',
    );
  });

  it.each([201, 200])(
    'opens the recorded purchase when the server answers %i',
    async (status) => {
      mockApi.post.mockResolvedValue({ status, data: purchase });
      await renderReview();
      await screen.findByText('Arroz agulhinha');

      await fireEvent.press(finishButton());

      await waitFor(() =>
        expect(mockReplace).toHaveBeenCalledWith({
          pathname: '/basket/completed',
          params: {
            purchaseId: 'purchase-1',
            totalAmount: '56.70',
            budgetAmount: '300.00',
            remainingAmount: '243.30',
            lineCount: '2',
          },
        }),
      );
    },
  );

  it('leaves the ceiling out of the params when the trip had none', async () => {
    mockApi.post.mockResolvedValue({
      status: 201,
      data: { ...purchase, budgetAmount: null, remainingAmount: null },
    });
    await renderReview();
    await screen.findByText('Arroz agulhinha');

    await fireEvent.press(finishButton());

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        expect.objectContaining({
          params: expect.objectContaining({
            budgetAmount: undefined,
            remainingAmount: undefined,
          }),
        }),
      ),
    );
  });

  it.each([
    ['EMPTY_CART', 'Sua cesta está vazia. Adicione itens antes de finalizar.'],
    [
      'CATALOG_ITEM_UNAVAILABLE',
      'Um item do carrinho não está mais disponível. Volte ao carrinho e ajuste o item.',
    ],
  ])(
    'explains a %s conflict and lets the shopper retry',
    async (code, copy) => {
      mockApi.post.mockRejectedValue(conflict(code));
      await renderReview();
      await screen.findByText('Arroz agulhinha');

      await fireEvent.press(finishButton());

      expect(await screen.findByText(copy)).toBeTruthy();
      expect(finishButton().props.accessibilityState).toMatchObject({
        disabled: false,
      });
      expect(mockReplace).not.toHaveBeenCalled();
    },
  );

  it('sends the shopper home when the session is no longer active', async () => {
    mockApi.post.mockRejectedValue(conflict('SHOPPING_SESSION_NOT_ACTIVE'));
    await renderReview();
    await screen.findByText('Arroz agulhinha');

    await fireEvent.press(finishButton());

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/home'));
  });

  it('says when the server cannot be reached', async () => {
    mockApi.post.mockRejectedValue(
      new AxiosError('Network Error', 'ERR_NETWORK', undefined, {}),
    );
    await renderReview();
    await screen.findByText('Arroz agulhinha');

    await fireEvent.press(finishButton());

    expect(await screen.findByText(/Sem conexão com o servidor/)).toBeTruthy();
  });

  it('offers to retry when the purchase fails to load', async () => {
    // A one-off rejection wins over the answer renderReview sets up.
    mockApi.get.mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK', undefined, {}),
    );
    await renderReview();

    expect(await screen.findByText(/Sem conexão com o servidor/)).toBeTruthy();

    mockApi.get.mockResolvedValue({ data: session() });
    await fireEvent.press(screen.getByLabelText('Tentar novamente'));

    expect(await screen.findByText('Arroz agulhinha')).toBeTruthy();
  });

  describe('with the list the purchase started from', () => {
    const fromList = () =>
      session({
        shoppingListName: 'Compras da semana',
        items: [{ ...session().items[0], sessionListItemId: 'plan-rice' }],
        checklist: [
          {
            id: 'plan-rice',
            name: 'Arroz agulhinha',
            plannedQuantity: '1.000000',
            plannedUnit: 'PACKAGE',
            status: 'PENDING',
            activeCartItemIds: ['line-1'],
          },
          {
            id: 'plan-soap',
            name: 'Sabão em pó',
            plannedQuantity: '1.000000',
            plannedUnit: 'PACKAGE',
            status: 'PENDING',
            activeCartItemIds: [],
          },
          {
            id: 'plan-milk',
            name: 'Leite',
            plannedQuantity: '1.000000',
            plannedUnit: 'PACKAGE',
            status: 'SKIPPED',
            activeCartItemIds: [],
          },
        ],
      });

    it('says how much of the list is in the cart and what was left out', async () => {
      await renderReview(fromList());

      expect(
        await screen.findByText('1 de 2 itens da lista no carrinho'),
      ).toBeTruthy();
      expect(screen.getByText('Ficaram de fora')).toBeTruthy();
      expect(screen.getByText('Sabão em pó')).toBeTruthy();
      expect(screen.queryByText('Leite')).toBeNull();
      expect(finishButton()).toBeTruthy();
    });

    it('goes back to pick up an item left out', async () => {
      await renderReview(fromList());

      await fireEvent.press(
        await screen.findByLabelText('Pegar agora: Sabão em pó'),
      );

      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/basket/add-item',
        params: { listItem: 'plan-soap' },
      });
    });

    it('keeps a long list of what was left out short until asked', async () => {
      const many = Array.from({ length: 100 }, (_, index) => ({
        id: `plan-${index}`,
        name: `Item ${index + 1}`,
        plannedQuantity: '1.000000',
        plannedUnit: 'PACKAGE',
        status: 'PENDING' as const,
        activeCartItemIds: [],
      }));

      await renderReview(session({ checklist: many }));

      expect(await screen.findByText('Item 3')).toBeTruthy();
      expect(screen.queryByText('Item 4')).toBeNull();
      expect(finishButton()).toBeTruthy();

      await fireEvent.press(screen.getByText('Ver todos os 100 itens'));

      expect(screen.getByText('Item 100')).toBeTruthy();

      await fireEvent.press(screen.getByText('Ver menos'));

      expect(screen.queryByText('Item 4')).toBeNull();
    });

    it('says nothing of a list when the purchase has none', async () => {
      await renderReview();
      await screen.findByText('Arroz agulhinha');

      expect(screen.queryByText('Sua lista')).toBeNull();
    });
  });
});
