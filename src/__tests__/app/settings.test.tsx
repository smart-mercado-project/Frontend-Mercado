import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { AxiosError } from 'axios';
import { Alert } from 'react-native';

import ProfileScreen from '@/app/(tabs)/settings';
import { useProfile, useUpdateDefaultBudget } from '@/hooks/useProfile';
import { logout } from '@/services/domains/auth/auth.service';
import { stopPushRegistration } from '@/services/domains/notifications/pushRegistration';
import {
  clearShopperData,
  countUnsentChanges,
} from '@/services/offline/shoppingRepository';
import type { Profile } from '@/services/domains/profile';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: mockNavigate,
    replace: mockReplace,
  }),
}));

jest.mock('@/hooks/useProfile', () => ({
  useProfile: jest.fn(),
  useUpdateDefaultBudget: jest.fn(),
}));

jest.mock('@/services/domains/auth/auth.service', () => ({
  logout: jest.fn(),
}));

jest.mock('@/services/domains/notifications/pushRegistration', () => ({
  startPushRegistration: jest.fn(),
  stopPushRegistration: jest.fn(),
}));

jest.mock('@/services/offline/shoppingRepository', () => ({
  clearShopperData: jest.fn(async () => undefined),
  countUnsentChanges: jest.fn(async () => 0),
}));

const mockClearShopperData = jest.mocked(clearShopperData);
const mockCountUnsentChanges = jest.mocked(countUnsentChanges);
const mockUseProfile = jest.mocked(useProfile);
const mockUseUpdate = jest.mocked(useUpdateDefaultBudget);
const mockLogout = jest.mocked(logout);
const mockStopPush = jest.mocked(stopPushRegistration);
const mockRefetch = jest.fn();

function profileState(overrides: Record<string, unknown>) {
  mockUseProfile.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
    refetch: mockRefetch,
    ...overrides,
  } as unknown as ReturnType<typeof useProfile>);
}

const mario: Profile = {
  name: 'Mario Jorge',
  email: 'mario.jorge@email.com',
  defaultBudgetAmount: '200.50',
};

let queryClient: QueryClient;

async function renderScreen() {
  queryClient = new QueryClient();

  await render(
    <QueryClientProvider client={queryClient}>
      <ProfileScreen />
    </QueryClientProvider>,
  );
}

/** Taps the destructive choice of the confirmation the screen raised. */
function confirmAlert(alert: jest.SpyInstance) {
  const buttons = (alert.mock.calls[0]?.[2] ?? []) as {
    style?: string;
    onPress?: () => void;
  }[];

  buttons.find((button) => button.style === 'destructive')?.onPress?.();
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUseUpdate.mockReturnValue({
    mutate: jest.fn(),
    reset: jest.fn(),
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useUpdateDefaultBudget>);
  mockLogout.mockResolvedValue();
  profileState({ data: mario });
});

describe('ProfileScreen', () => {
  it('shows who is signed in and their default ceiling', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Mario Jorge' })).toBeTruthy();
    expect(screen.getByText('mario.jorge@email.com')).toBeTruthy();
    expect(screen.getByText('R$ 200,50')).toBeTruthy();
  });

  it('offers to set a ceiling when there is none', async () => {
    profileState({ data: { ...mario, defaultBudgetAmount: undefined } });

    await renderScreen();

    expect(screen.getByLabelText('Definir teto padrão de gastos')).toBeTruthy();
    expect(screen.getByText('Definir')).toBeTruthy();
  });

  it('lets the address stand in for a missing name', async () => {
    profileState({ data: { ...mario, name: undefined } });

    await renderScreen();

    expect(
      screen.getByRole('header', { name: 'mario.jorge@email.com' }),
    ).toBeTruthy();
    expect(screen.getAllByText('mario.jorge@email.com')).toHaveLength(1);
  });

  it('edits the ceiling in its sheet', async () => {
    await renderScreen();

    await fireEvent.press(
      screen.getByLabelText('Teto padrão de gastos: R$ 200,50. Editar'),
    );

    expect(screen.getByText('Editar teto padrão')).toBeTruthy();
  });

  it('reads section titles as headings, as written', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Sua atividade' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Conta' })).toBeTruthy();
  });

  it('opens the lists and goes home from the header', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Minhas Listas'));
    await fireEvent.press(screen.getByLabelText('Voltar ao início'));

    expect(mockPush).toHaveBeenCalledWith('/lists');
    expect(mockNavigate).toHaveBeenCalledWith('/home');
  });

  it('opens the purchase history', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Histórico de Compras'));

    expect(mockPush).toHaveBeenCalledWith('/history');
  });

  it('signs out only after the shopper confirms, and forgets the account', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    const clear = jest.spyOn(queryClient, 'clear');

    await fireEvent.press(screen.getByLabelText('Sair da conta'));
    expect(mockLogout).not.toHaveBeenCalled();

    confirmAlert(alert);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    expect(mockLogout).toHaveBeenCalled();
    // The device is unlinked while the access token still signs the request.
    expect(mockStopPush.mock.invocationCallOrder[0]).toBeLessThan(
      mockLogout.mock.invocationCallOrder[0],
    );
    expect(clear).toHaveBeenCalled();
    alert.mockRestore();
  });

  it('leaves nothing of the shopper on the device after signing out', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockCountUnsentChanges.mockResolvedValue(0);
    mockClearShopperData.mockResolvedValue(undefined);
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Sair da conta'));
    expect(mockClearShopperData).not.toHaveBeenCalled();

    confirmAlert(alert);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    expect(mockClearShopperData).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  it.each([
    [
      1,
      'Uma alteração da sua compra ainda não foi enviada. Se você sair agora, ela será perdida.',
    ],
    [
      3,
      '3 alterações da sua compra ainda não foram enviadas. Se você sair agora, elas serão perdidas.',
    ],
  ])('warns that %p unsent changes would be lost', async (count, message) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockCountUnsentChanges.mockResolvedValue(count);
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Sair da conta'));

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'Sair da conta?',
        message,
        expect.any(Array),
      ),
    );
    alert.mockRestore();
  });

  it('leaves the account even when the server cannot be told', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockLogout.mockRejectedValue(new AxiosError('offline'));
    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Sair da conta'));
    confirmAlert(alert);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    alert.mockRestore();
  });

  it('waits for the profile without hiding the rest of the screen', async () => {
    profileState({ isPending: true });

    await renderScreen();

    expect(screen.getByLabelText('Carregando seu perfil')).toBeTruthy();
    expect(screen.getByLabelText('Minhas Listas')).toBeTruthy();
  });

  it('offers to try again when the profile does not load', async () => {
    profileState({ isError: true, error: new AxiosError('offline') });

    await renderScreen();

    await fireEvent.press(screen.getByLabelText('Tentar novamente'));

    expect(mockRefetch).toHaveBeenCalled();
    expect(screen.getByLabelText('Sair da conta')).toBeTruthy();
  });
});
