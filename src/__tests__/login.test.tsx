import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import LoginScreen from '@/app/login';
import { login } from '@/services/domains/auth/auth.service';

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

jest.mock('@react-native-vector-icons/ionicons', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/services/domains/auth/auth.service', () => ({
  login: jest.fn(),
}));

const mockLogin = jest.mocked(login);

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <LoginScreen />
    </SafeAreaProvider>,
  );

/** What the screen reads from an axios failure: the flag and the response. */
const axiosError = (status?: number) =>
  Object.assign(new Error('request failed'), {
    isAxiosError: true,
    response: status === undefined ? undefined : { status },
  });

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
  await fireEvent.press(
    screen.getByRole('button', { name: 'Entrar no Mercadô' }),
  );
}

describe('LoginScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockPush.mockClear();
    mockLogin.mockReset();
  });

  it('signs in with the trimmed email and goes to the home tab', async () => {
    mockLogin.mockResolvedValue(undefined);
    await renderScreen();

    await fillAndSubmit(' maria@email.com ', 'qualquer');

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/home'));
    expect(mockLogin).toHaveBeenCalledWith({
      email: 'maria@email.com',
      password: 'qualquer',
    });
  });

  it('asks for both fields and does not call the API when empty', async () => {
    await renderScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Entrar no Mercadô' }),
    );

    expect(await screen.findByText('Informe seu e-mail.')).toBeTruthy();
    expect(screen.getByText('Informe sua senha.')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('rejects a malformed email before calling the API', async () => {
    await renderScreen();

    await fillAndSubmit('maria@', 'qualquer');

    expect(await screen.findByText('Informe um e-mail válido.')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('tells the shopper the credentials are wrong on a 401', async () => {
    mockLogin.mockRejectedValue(axiosError(401));
    await renderScreen();

    await fillAndSubmit('maria@email.com', 'errada');

    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('reports a missing connection when the server is unreachable', async () => {
    mockLogin.mockRejectedValue(axiosError());
    await renderScreen();

    await fillAndSubmit('maria@email.com', 'qualquer');

    expect(await screen.findByText('Sem conexão com o servidor.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('falls back to a generic message for any other failure', async () => {
    mockLogin.mockRejectedValue(axiosError(500));
    await renderScreen();

    await fillAndSubmit('maria@email.com', 'qualquer');

    expect(
      await screen.findByText('Não foi possível entrar. Tente novamente.'),
    ).toBeTruthy();
  });

  it('does not treat a non-HTTP error as a connection problem', async () => {
    mockLogin.mockRejectedValue(new Error('boom'));
    await renderScreen();

    await fillAndSubmit('maria@email.com', 'qualquer');

    expect(
      await screen.findByText('Não foi possível entrar. Tente novamente.'),
    ).toBeTruthy();
  });

  it('opens password recovery from the forgot-password link', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByText('Esqueceu a senha?'));

    expect(mockPush).toHaveBeenCalledWith('/forgot-password');
  });

  it('opens the sign-up screen from the mode switch', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Criar conta' }));

    expect(mockPush).toHaveBeenCalledWith('/sign-up');
  });
});
