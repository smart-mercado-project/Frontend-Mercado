import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { AxiosError, AxiosHeaders } from 'axios';

import ReviewScreen from '@/app/basket/review';
import { listMeasurementUnits } from '@/services/domains/referenceData';
import type {
  PurchaseResponse,
  ShoppingSession,
} from '@/services/domains/shopping';
import { api } from '@/services/http/api';

const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');

  return {
    // Outside a navigator the screen is always focused, so this runs the
    // effect the way the first focus would.
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(effect, [effect]),
    useRouter: () => ({ back: mockBack, replace: mockReplace }),
  };
});

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

jest.mock('@/services/domains/referenceData', () => ({
  ...jest.requireActual('@/services/domains/referenceData'),
  listMeasurementUnits: jest.fn(),
}));

const mockApi = jest.mocked(api);
const mockUnits = jest.mocked(listMeasurementUnits);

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

async function renderReview(loaded: ShoppingSession | null = session()) {
  mockApi.get.mockResolvedValue({ data: loaded });

  await render(<ReviewScreen />);
}

const finishButton = () => screen.getByLabelText('Finalizar compra');

describe('ReviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
    mockApi.get.mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK', undefined, {}),
    );
    await render(<ReviewScreen />);

    expect(await screen.findByText(/Sem conexão com o servidor/)).toBeTruthy();

    mockApi.get.mockResolvedValue({ data: session() });
    await fireEvent.press(screen.getByLabelText('Tentar novamente'));

    expect(await screen.findByText('Arroz agulhinha')).toBeTruthy();
  });
});
