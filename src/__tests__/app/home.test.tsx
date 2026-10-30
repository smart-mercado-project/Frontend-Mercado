import { AxiosError } from 'axios';
import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/(tabs)/home';
import { useActiveSession } from '@/services/domains/homeQueries';
import type { ShoppingSession } from '@/services/domains/shopping';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: () => undefined,
}));

jest.mock('@/services/domains/homeQueries', () => ({
  useActiveSession: jest.fn(),
  usePlannedLists: jest.fn(() => ({ data: [], isLoading: false })),
  useStartSession: jest.fn(() => ({
    mutate: jest.fn(),
    reset: jest.fn(),
    isPending: false,
    isError: false,
  })),
}));

const mockUseActiveSession = jest.mocked(useActiveSession);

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

describe('HomeScreen', () => {
  beforeEach(() => jest.clearAllMocks());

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

  /**
   * An invented purchase reads as real to whoever is being shown the app, so
   * the sample list stays off until an API answers for it.
   */
  it('never shows a purchase nobody made', async () => {
    state({ data: session });

    await render(<HomeScreen />);

    expect(screen.queryByText('Compras recentes')).toBeNull();
    expect(screen.queryByText('R$ 286,40')).toBeNull();
  });
});
