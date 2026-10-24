import { AxiosError, AxiosHeaders } from 'axios';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

import ForgotPasswordResetScreen from '@/app/(auth)/forgot-password/reset';
import {
  requestRecoveryCode,
  resetPassword,
} from '@/services/domains/passwordRecovery';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  // The factory runs before the const above is initialised, so the mock is
  // reached through a call, not captured by reference.
  router: {
    back: jest.fn(),
    replace: (href: string) => mockReplace(href),
  },
  useLocalSearchParams: () => ({ email: 'carlos@exemplo.com' }),
}));

jest.mock('@/services/domains/passwordRecovery', () => ({
  requestRecoveryCode: jest.fn(),
  resetPassword: jest.fn(),
}));

const mockResetPassword = jest.mocked(resetPassword);
const mockRequestRecoveryCode = jest.mocked(requestRecoveryCode);

/** 32 random bytes as URL-safe Base64, the shape the API mails. */
const EMAILED_CODE = 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFiY2RlZmdoaWpr';
const PASSWORD = 'senhaboademais1';

function rejectedWith(code: string): AxiosError {
  const error = new AxiosError('failed');

  error.response = {
    config: { headers: new AxiosHeaders() },
    data: { code },
    headers: {},
    status: 400,
    statusText: 'Bad Request',
  };

  return error;
}

async function fillForm(code = EMAILED_CODE) {
  await fireEvent.changeText(screen.getByLabelText('CÓDIGO DO E-MAIL'), code);
  await fireEvent.changeText(screen.getByLabelText('NOVA SENHA'), PASSWORD);
  await fireEvent.changeText(
    screen.getByLabelText('CONFIRMAR NOVA SENHA'),
    PASSWORD,
  );
  await fireEvent.press(screen.getByLabelText('Redefinir e Concluir'));
}

describe('ForgotPasswordResetScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockResetPassword.mockResolvedValue(undefined);
    mockRequestRecoveryCode.mockResolvedValue(undefined);
  });

  it('spends the pasted code on the new password in one call', async () => {
    await render(<ForgotPasswordResetScreen />);

    await fillForm();

    await waitFor(() =>
      expect(mockResetPassword).toHaveBeenCalledWith({
        email: 'carlos@exemplo.com',
        code: EMAILED_CODE,
        password: PASSWORD,
      }),
    );
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });

  it('accepts the code the API mails, which is no six-digit PIN', async () => {
    await render(<ForgotPasswordResetScreen />);

    await fillForm();

    await waitFor(() => expect(mockResetPassword).toHaveBeenCalledTimes(1));
  });

  /**
   * The API has no way to check a code on its own, so a spent one can only
   * surface here. It has to say so plainly and leave a way forward.
   */
  it('names a spent code and keeps the way out in reach', async () => {
    mockResetPassword.mockRejectedValue(rejectedWith('EXPIRED_RESET_TOKEN'));

    await render(<ForgotPasswordResetScreen />);

    await fillForm();

    expect(await screen.findByText(/Este código não vale mais/)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Reenviar código'));

    await waitFor(() =>
      expect(mockRequestRecoveryCode).toHaveBeenCalledWith({
        email: 'carlos@exemplo.com',
      }),
    );
    expect(await screen.findByText(/Enviamos um código novo/)).toBeTruthy();
  });

  it('refuses a paste that stopped halfway, before troubling the API', async () => {
    await render(<ForgotPasswordResetScreen />);

    await fillForm('Zm9vYmFy');

    expect(await screen.findByText(/código parece incompleto/)).toBeTruthy();
    expect(mockResetPassword).not.toHaveBeenCalled();
  });
});
