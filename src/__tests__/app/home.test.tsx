import { AxiosError } from 'axios';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import HomeScreen from '@/app/(tabs)/home';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { useProfile } from '@/hooks/useProfile';
import {
  useActiveSession,
  useCancelSession,
  useRecentPurchases,
} from '@/services/domains/homeQueries';
import type {
  PurchaseResponse,
  ShoppingSession,
} from '@/services/domains/shopping';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockSearchParams = jest.fn((): { start?: string } => ({}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: mockNavigate,
  }),
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => mockSearchParams(),
}));

jest.mock('@/services/domains/homeQueries', () => ({
  useActiveSession: jest.fn(),
  useCancelSession: jest.fn(),
  useRecentPurchases: jest.fn(),
  usePlannedLists: jest.fn(() => ({ data: [], isLoading: false })),
  useStartSession: jest.fn(() => ({
    mutate: jest.fn(),
    reset: jest.fn(),
    isPending: false,
    isError: false,
  })),
}));

jest.mock('@/hooks/useProfile', () => ({ useProfile: jest.fn() }));
jest.mock('@/hooks/useLabelReadingSupport', () => ({
  useLabelReadingSupport: jest.fn(),
}));

const mockUseActiveSession = jest.mocked(useActiveSession);
const mockUseCancelSession = jest.mocked(useCancelSession);
const mockUseRecentPurchases = jest.mocked(useRecentPurchases);
const mockUseProfile = jest.mocked(useProfile);
const mockSupport = jest.mocked(useLabelReadingSupport);
const mockCancel = jest.fn();

const session = {
  id: 'session-1',
  budgetAmount: '300.00',
  items: [],
  summary: {
    itemCount: 9,
    totalAmount: '144.50',
    remainingAmount: '155.50',
    budgetUsedPercent: 48,
    overBudget: false,
  },
} as unknown as ShoppingSession;

const purchase = (overrides: Partial<PurchaseResponse>): PurchaseResponse => ({
  id: 'purchase-1',
  sessionId: 'session-0',
  completedAt: '2026-10-27T15:00:00Z',
  currency: 'BRL',
  budgetAmount: '300.00',
  totalAmount: '286.40',
  remainingAmount: '13.60',
  lineCount: 12,
  ...overrides,
});

function state(overrides: Record<string, unknown>) {
  mockUseActiveSession.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useActiveSession>);
}

function profile(data?: { name?: string; defaultBudgetAmount?: string }) {
  mockUseProfile.mockReturnValue({
    data: data ? { email: 'mario@example.com', ...data } : undefined,
  } as unknown as ReturnType<typeof useProfile>);
}

function recent(data: PurchaseResponse[] = []) {
  mockUseRecentPurchases.mockReturnValue({
    data,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useRecentPurchases>);
}

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.mockReturnValue({});
    mockSupport.mockReturnValue({ available: true });
    mockUseCancelSession.mockReturnValue({
      mutate: mockCancel,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useCancelSession>);
    profile({ name: 'Mário Jorge', defaultBudgetAmount: '300.00' });
    recent();
  });

  /**
   * Home used to invent a purchase, so it could contradict the cart in the
   * same session. Every number here comes from the summary the API sends.
   */
  it('reports the purchase the API knows about, not one of its own', async () => {
    state({ data: session });

    await render(<HomeScreen />);

    expect(screen.getByText('R$ 144,50')).toBeTruthy();
    expect(screen.getByText('9 itens')).toBeTruthy();
    expect(screen.getByText('48% consumido')).toBeTruthy();
    expect(screen.getByText('R$ 155,50 restante')).toBeTruthy();
  });

  it('says how far past the ceiling the trip went', async () => {
    state({
      data: {
        ...session,
        summary: {
          ...session.summary,
          totalAmount: '320.00',
          remainingAmount: '-20.00',
          budgetUsedPercent: 107,
          overBudget: true,
        },
      },
    });

    await render(<HomeScreen />);

    expect(screen.getByText('R$ 20,00 acima do teto')).toBeTruthy();
  });

  it('offers to start one when there is no trip open', async () => {
    state({ data: null });

    await render(<HomeScreen />);

    expect(screen.getByText('Iniciar nova compra')).toBeTruthy();
  });

  it('holds the last known purchase when a refetch fails', async () => {
    state({ data: session, isError: true, error: new AxiosError('offline') });

    await render(<HomeScreen />);

    // Losing the connection is no reason to blank a total already on screen.
    expect(screen.getByText('R$ 144,50')).toBeTruthy();
    expect(
      screen.queryByText('Não foi possível carregar sua compra'),
    ).toBeNull();
  });

  it('asks to try again when there is nothing to show at all', async () => {
    state({ isError: true, error: new AxiosError('offline') });

    await render(<HomeScreen />);

    expect(
      screen.getByText('Não foi possível carregar sua compra'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Tentar novamente')).toBeTruthy();
  });

  it('never shows sample data: no invented name, offer or alerts', async () => {
    state({ data: null });
    profile();

    await render(<HomeScreen />);

    expect(screen.getByText('Olá!')).toBeTruthy();
    expect(screen.queryByText(/Carlos/)).toBeNull();
    expect(screen.queryByLabelText('Notificações')).toBeNull();
    expect(screen.queryByText('Compras recentes')).toBeNull();
  });

  it('carries the app’s mark in the header, as every screen does', async () => {
    state({ data: null });

    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Mercadô' })).toBeTruthy();
    // Decorative, so hidden from screen readers.
    expect(
      screen.getByTestId('svg-brand-basket', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('greets the shopper by the first name the profile holds', async () => {
    state({ data: null });

    await render(<HomeScreen />);

    expect(screen.getByText('Olá, Mário')).toBeTruthy();
  });

  describe('without a purchase open', () => {
    beforeEach(() => state({ data: null }));

    it('plans the next one from the default ceiling', async () => {
      await render(<HomeScreen />);

      expect(
        screen.getByText('Pronto para iniciar uma nova compra?'),
      ).toBeTruthy();
      expect(screen.getByText('Teto padrão:')).toBeTruthy();
      expect(screen.getByText('R$ 300,00')).toBeTruthy();

      await fireEvent.press(screen.getByLabelText('Definir ponto de partida'));

      expect(screen.getByDisplayValue('300,00')).toBeTruthy();
    });

    it('says when there is no default ceiling', async () => {
      profile({ name: 'Mário' });

      await render(<HomeScreen />);

      expect(screen.getByText('Sem teto padrão')).toBeTruthy();
    });

    it('offers planning, not scanning', async () => {
      await render(<HomeScreen />);

      for (const label of [
        'Começar por uma lista',
        'Histórico de compras',
        'Minhas listas',
        'Teto padrão',
      ]) {
        expect(screen.getByLabelText(label)).toBeTruthy();
      }
      expect(screen.queryByLabelText('Escanear produto')).toBeNull();
    });

    it('opens the history screen from the quick action', async () => {
      await render(<HomeScreen />);

      await fireEvent.press(screen.getByLabelText('Histórico de compras'));

      expect(mockPush).toHaveBeenCalledWith('/history');
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('takes the default ceiling to the profile', async () => {
      await render(<HomeScreen />);

      await fireEvent.press(screen.getByLabelText('Teto padrão'));

      expect(mockNavigate).toHaveBeenCalledWith('/settings');
    });

    it('opens the start sheet the tab bar asked for, once', async () => {
      mockSearchParams.mockReturnValue({ start: '1' });

      await render(<HomeScreen />);

      expect(screen.getByDisplayValue('300,00')).toBeTruthy();
    });
  });

  describe('with a purchase open', () => {
    beforeEach(() => state({ data: session }));

    it('leads back into it, with planning still at hand', async () => {
      await render(<HomeScreen />);

      expect(screen.getByText('Sua compra está em andamento.')).toBeTruthy();
      for (const label of [
        'Escanear produto',
        'Ler etiqueta',
        'Finalizar compra',
        'Minhas listas',
      ]) {
        expect(screen.getByLabelText(label)).toBeTruthy();
      }
    });

    it('goes to review to finish, and to the camera to read a label', async () => {
      await render(<HomeScreen />);

      await fireEvent.press(screen.getByLabelText('Finalizar compra'));
      await fireEvent.press(screen.getByLabelText('Ler etiqueta'));

      expect(mockPush).toHaveBeenCalledWith('/basket/review');
      // One button reads whatever the camera sees: nothing to frame first.
      expect(mockPush).toHaveBeenCalledWith('/basket/add-item');
    });

    it('offers the cart where labels cannot be read', async () => {
      mockSupport.mockReturnValue({ available: false, reason: 'expo-go' });

      await render(<HomeScreen />);

      expect(screen.queryByLabelText('Ler etiqueta')).toBeNull();
      expect(screen.getByLabelText('Ver carrinho')).toBeTruthy();
    });

    it('shows how much of its list is picked up', async () => {
      state({
        data: {
          ...session,
          checklist: [
            { id: 'a', status: 'CHECKED', activeCartItemIds: [] },
            { id: 'b', status: 'PENDING', activeCartItemIds: [] },
            { id: 'c', status: 'SKIPPED', activeCartItemIds: [] },
          ],
        },
      });

      await render(<HomeScreen />);

      expect(screen.getByText('Lista 1/2')).toBeTruthy();
    });

    it('cancels the purchase only after the shopper confirms', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

      await render(<HomeScreen />);
      await fireEvent.press(screen.getByLabelText('Cancelar compra'));

      expect(mockCancel).not.toHaveBeenCalled();

      const buttons = alert.mock.calls[0][2] ?? [];
      buttons.find((button) => button.style === 'destructive')?.onPress?.();

      expect(mockCancel).toHaveBeenCalledWith('session-1');
      alert.mockRestore();
    });
  });

  it('lists the recent purchases the API recorded, read only', async () => {
    state({ data: null });
    recent([
      purchase({}),
      purchase({
        id: 'purchase-2',
        completedAt: '2026-10-20T15:00:00Z',
        totalAmount: '320.00',
        remainingAmount: '-20.00',
        lineCount: 1,
      }),
    ]);

    await render(<HomeScreen />);

    expect(screen.getByText('Compras recentes')).toBeTruthy();
    expect(screen.getByText('27 out')).toBeTruthy();
    expect(screen.getByText('12 itens · dentro do teto')).toBeTruthy();
    expect(screen.getByText('R$ 286,40')).toBeTruthy();
    expect(screen.getByText('1 item · acima do teto')).toBeTruthy();
  });

  it('opens the history from beside the recent purchases', async () => {
    state({ data: null });
    recent([purchase({})]);

    await render(<HomeScreen />);
    await fireEvent.press(screen.getByText('Ver histórico'));

    expect(mockPush).toHaveBeenCalledWith('/history');
  });
});
