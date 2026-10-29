import axios from 'axios';

import { env } from '@/config/env';
import {
  login,
  logout,
  refreshSession,
  register,
  registerAuthHandlers,
  restoreSession,
} from '@/services/domains/auth/auth.service';
import {
  api,
  clearAccessToken,
  setAccessToken,
  setRefreshHandler,
} from '@/services/http/api';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/services/storage/tokenStorage';

jest.mock('axios', () => ({
  __esModule: true,
  default: { post: jest.fn(), isAxiosError: jest.fn() },
}));

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
  setRefreshHandler: jest.fn(),
}));

jest.mock('@/services/storage/tokenStorage', () => ({
  saveRefreshToken: jest.fn(),
  getRefreshToken: jest.fn(),
  clearRefreshToken: jest.fn(),
}));

const mockAxios = jest.mocked(axios);
const mockApi = jest.mocked(api);
const mockSetAccess = jest.mocked(setAccessToken);
const mockClearAccess = jest.mocked(clearAccessToken);
const mockSetRefreshHandler = jest.mocked(setRefreshHandler);
const mockSaveRefresh = jest.mocked(saveRefreshToken);
const mockGetRefresh = jest.mocked(getRefreshToken);
const mockClearRefresh = jest.mocked(clearRefreshToken);

const tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };
const credentials = { email: 'maria@email.com', password: 'senha1234' };

/** The service only reads `isAxiosError` and `response.status`. */
const httpError = (status: number) => ({
  isAxiosError: true,
  response: { status },
});

beforeEach(() => {
  jest.resetAllMocks();
  mockSaveRefresh.mockResolvedValue(undefined);
  mockClearRefresh.mockResolvedValue(undefined);
  mockAxios.isAxiosError.mockImplementation(
    ((value: unknown) =>
      (value as { isAxiosError?: boolean } | null)?.isAxiosError ===
      true) as typeof axios.isAxiosError,
  );
});

describe('login', () => {
  it('posts the credentials and keeps the tokens in the right places', async () => {
    mockApi.post.mockResolvedValue({ data: tokens });

    await login(credentials);

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/authentication/login',
      credentials,
    );
    expect(mockSetAccess).toHaveBeenCalledWith('access-1');
    expect(mockSaveRefresh).toHaveBeenCalledWith('refresh-1');
  });

  it('stores nothing when the login is refused', async () => {
    mockApi.post.mockRejectedValue(httpError(401));

    await expect(login(credentials)).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(mockSetAccess).not.toHaveBeenCalled();
    expect(mockSaveRefresh).not.toHaveBeenCalled();
  });
});

describe('register', () => {
  it('posts to the register route and signs the shopper in', async () => {
    mockApi.post.mockResolvedValue({ data: tokens });

    await register(credentials);

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/authentication/register',
      credentials,
    );
    expect(mockSetAccess).toHaveBeenCalledWith('access-1');
    expect(mockSaveRefresh).toHaveBeenCalledWith('refresh-1');
  });
});

describe('logout', () => {
  it('revokes the refresh token on the server and clears both tokens', async () => {
    mockGetRefresh.mockResolvedValue('refresh-1');
    mockApi.post.mockResolvedValue({ data: undefined });

    await logout();

    expect(mockApi.post).toHaveBeenCalledWith('/api/authentication/logout', {
      refreshToken: 'refresh-1',
    });
    expect(mockClearAccess).toHaveBeenCalled();
    expect(mockClearRefresh).toHaveBeenCalled();
  });

  it('skips the request when there is no refresh token but still clears', async () => {
    mockGetRefresh.mockResolvedValue(null);

    await logout();

    expect(mockApi.post).not.toHaveBeenCalled();
    expect(mockClearAccess).toHaveBeenCalled();
    expect(mockClearRefresh).toHaveBeenCalled();
  });

  it('clears the local session even when the server call fails', async () => {
    mockGetRefresh.mockResolvedValue('refresh-1');
    mockApi.post.mockRejectedValue(new Error('Network Error'));

    await expect(logout()).rejects.toThrow('Network Error');

    expect(mockClearAccess).toHaveBeenCalled();
    expect(mockClearRefresh).toHaveBeenCalled();
  });
});

describe('refreshSession', () => {
  it('returns null without a request when no refresh token is stored', async () => {
    mockGetRefresh.mockResolvedValue(null);

    await expect(refreshSession()).resolves.toBeNull();
    expect(mockAxios.post).not.toHaveBeenCalled();
  });

  it('exchanges the refresh token and stores the rotated pair', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockResolvedValue({
      data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
    });

    await expect(refreshSession()).resolves.toBe('access-2');

    // Plain axios, so the interceptors cannot loop back into this refresh.
    expect(mockAxios.post).toHaveBeenCalledWith(
      `${env.apiUrl}/api/authentication/refresh`,
      { refreshToken: 'refresh-old' },
      { timeout: 15_000 },
    );
    expect(mockSetAccess).toHaveBeenCalledWith('access-2');
    expect(mockSaveRefresh).toHaveBeenCalledWith('refresh-2');
  });

  it('ends the session when the server answers 401', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockRejectedValue(httpError(401));

    await expect(refreshSession()).resolves.toBeNull();

    expect(mockClearAccess).toHaveBeenCalled();
    expect(mockClearRefresh).toHaveBeenCalled();
  });

  it('keeps the session on a network failure and rethrows', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockRejectedValue(new Error('Network Error'));

    await expect(refreshSession()).rejects.toThrow('Network Error');

    expect(mockClearAccess).not.toHaveBeenCalled();
    expect(mockClearRefresh).not.toHaveBeenCalled();
  });

  it('keeps the session on a non-401 server error', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockRejectedValue(httpError(500));

    await expect(refreshSession()).rejects.toMatchObject({
      response: { status: 500 },
    });
    expect(mockClearRefresh).not.toHaveBeenCalled();
  });

  it('runs a single refresh for concurrent callers', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockResolvedValue({
      data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
    });

    const results = await Promise.all([
      refreshSession(),
      refreshSession(),
      refreshSession(),
    ]);

    expect(results).toEqual(['access-2', 'access-2', 'access-2']);
    expect(mockAxios.post).toHaveBeenCalledTimes(1);
  });

  it('allows a new refresh once the previous one settled', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockResolvedValue({
      data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
    });

    await refreshSession();
    await refreshSession();

    expect(mockAxios.post).toHaveBeenCalledTimes(2);
  });
});

describe('restoreSession', () => {
  it('is true when the refresh produced an access token', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockResolvedValue({
      data: { accessToken: 'access-2', refreshToken: 'refresh-2' },
    });

    await expect(restoreSession()).resolves.toBe(true);
  });

  it('is false when there is no stored session', async () => {
    mockGetRefresh.mockResolvedValue(null);

    await expect(restoreSession()).resolves.toBe(false);
  });

  it('is false, without throwing, when the refresh fails', async () => {
    mockGetRefresh.mockResolvedValue('refresh-old');
    mockAxios.post.mockRejectedValue(new Error('Network Error'));

    await expect(restoreSession()).resolves.toBe(false);
  });
});

describe('registerAuthHandlers', () => {
  it('hands refreshSession to the HTTP client', () => {
    registerAuthHandlers();

    expect(mockSetRefreshHandler).toHaveBeenCalledWith(refreshSession);
  });
});
