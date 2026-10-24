import {
  requestRecoveryCode,
  resetPassword,
} from '@/services/domains/passwordRecovery';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
}));

const mockApi = jest.mocked(api);

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.post.mockResolvedValue({ data: undefined });
});

describe('requestRecoveryCode', () => {
  it('asks the API the recovery the shopper requested', async () => {
    await requestRecoveryCode({ email: 'carlos@exemplo.com' });

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/authentication/forgot-password',
      { email: 'carlos@exemplo.com' },
    );
  });

  it('trims the address, since a stray space is not a different account', async () => {
    await requestRecoveryCode({ email: '  carlos@exemplo.com ' });

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/authentication/forgot-password',
      { email: 'carlos@exemplo.com' },
    );
  });

  it('stays quiet about whether the address exists', async () => {
    // The API answers 200 either way, so nothing here may tell them apart.
    await expect(
      requestRecoveryCode({ email: 'quem-nao-existe@exemplo.com' }),
    ).resolves.toBeUndefined();
  });
});

describe('resetPassword', () => {
  it('sends what the shopper typed as the token the API expects', async () => {
    await resetPassword({
      email: 'carlos@exemplo.com',
      code: 'tok_abc123',
      password: 'senhaboademais1',
    });

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/authentication/reset-password',
      { token: 'tok_abc123', newPassword: 'senhaboademais1' },
    );
  });

  it('never sends the email, which the reset endpoint does not take', async () => {
    await resetPassword({
      email: 'carlos@exemplo.com',
      code: 'tok_abc123',
      password: 'senhaboademais1',
    });

    const sent = mockApi.post.mock.calls[0][1] as Record<string, unknown>;

    expect(sent).not.toHaveProperty('email');
  });

  it('lets a rejected token reach the screen', async () => {
    mockApi.post.mockRejectedValue(new Error('400'));

    await expect(
      resetPassword({
        email: 'carlos@exemplo.com',
        code: 'expirado',
        password: 'senhaboademais1',
      }),
    ).rejects.toThrow();
  });
});
