import {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import {
  api,
  clearAccessToken,
  hasAccessToken,
  setAccessToken,
  setRefreshHandler,
  setUnauthorizedHandler,
} from '@/services/http/api';

/** Answers like a server would, so interceptors see real response/error shapes. */
function respond(
  config: InternalAxiosRequestConfig,
  status: number,
): Promise<AxiosResponse> {
  const response = {
    data: {},
    status,
    statusText: String(status),
    headers: {},
    config,
  } as AxiosResponse;

  if (status < 400) return Promise.resolve(response);

  return Promise.reject(
    new AxiosError(
      `Request failed with status ${status}`,
      AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      response,
    ),
  );
}

/** The Authorization header each request carried when it left, by call order. */
let sent: unknown[];

const authorizationOf = (call: number) => sent[call];

let adapter: jest.Mock<Promise<AxiosResponse>, [InternalAxiosRequestConfig]>;
let originalAdapter: typeof api.defaults.adapter;

beforeEach(() => {
  originalAdapter = api.defaults.adapter;
  sent = [];
  adapter = jest.fn((config) => respond(config, 200));

  // The header is copied at call time because a retry reuses, and changes, the
  // very same config object, so reading it afterwards would show the new token.
  api.defaults.adapter = (config) => {
    sent.push(config.headers.get('Authorization'));

    return adapter(config);
  };

  clearAccessToken();
  setUnauthorizedHandler(undefined);
  setRefreshHandler(undefined);
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

describe('access token', () => {
  it('is absent until one is set', () => {
    expect(hasAccessToken()).toBe(false);
  });

  it('is present after setAccessToken and gone after clearAccessToken', () => {
    setAccessToken('abc');
    expect(hasAccessToken()).toBe(true);

    clearAccessToken();
    expect(hasAccessToken()).toBe(false);
  });

  it.each([[null], [''], ['   ']])('treats %p as no token', (value) => {
    setAccessToken('abc');
    setAccessToken(value);

    expect(hasAccessToken()).toBe(false);
  });
});

describe('request interceptor', () => {
  it('signs requests to the configured API with the bearer token', async () => {
    setAccessToken('  token-123  ');

    await api.get('/api/shopping-sessions/active');

    expect(authorizationOf(0)).toBe('Bearer token-123');
  });

  it('sends no Authorization header without a token', async () => {
    await api.get('/api/catalog/skus');

    expect(authorizationOf(0)).toBeUndefined();
  });

  it('never leaks the token to another origin', async () => {
    setAccessToken('token-123');

    await api.get('https://other.example.com/data');

    expect(authorizationOf(0)).toBeUndefined();
  });
});

describe('401 handling', () => {
  const unauthorized = (config: InternalAxiosRequestConfig) =>
    respond(config, 401);

  it('refreshes once and retries the request with the new token', async () => {
    setAccessToken('old');
    const refresh = jest.fn(async () => {
      setAccessToken('new');
      return 'new';
    });
    setRefreshHandler(refresh);
    adapter.mockImplementationOnce(unauthorized);

    const response = await api.get('/api/shopping-sessions/active');

    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(authorizationOf(0)).toBe('Bearer old');
    expect(authorizationOf(1)).toBe('Bearer new');
  });

  it('does not retry forever when the retried request is also 401', async () => {
    setAccessToken('old');
    const refresh = jest.fn(async () => 'new');
    setRefreshHandler(refresh);
    adapter.mockImplementation(unauthorized);

    await expect(
      api.get('/api/shopping-sessions/active'),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it('never refreshes for the authentication routes themselves', async () => {
    const refresh = jest.fn(async () => 'new');
    setRefreshHandler(refresh);
    adapter.mockImplementation(unauthorized);

    await expect(
      api.post('/api/authentication/login', {}),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(refresh).not.toHaveBeenCalled();
  });

  it('ends the session when the refresh reports it is over', async () => {
    setAccessToken('old');
    const onUnauthorized = jest.fn();
    setUnauthorizedHandler(onUnauthorized);
    setRefreshHandler(jest.fn(async () => null));
    adapter.mockImplementation(unauthorized);

    await expect(
      api.get('/api/shopping-sessions/active'),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(hasAccessToken()).toBe(false);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized.mock.calls[0][0]).toMatchObject({
      response: { status: 401 },
    });
  });

  it('keeps the session when the refresh fails on the network', async () => {
    setAccessToken('old');
    const onUnauthorized = jest.fn();
    setUnauthorizedHandler(onUnauthorized);
    setRefreshHandler(
      jest.fn(async () => Promise.reject(new Error('offline'))),
    );
    adapter.mockImplementation(unauthorized);

    await expect(
      api.get('/api/shopping-sessions/active'),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(hasAccessToken()).toBe(true);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('rejects with the original error when no refresh handler is set', async () => {
    adapter.mockImplementation(unauthorized);

    await expect(
      api.get('/api/shopping-sessions/active'),
    ).rejects.toMatchObject({ response: { status: 401 } });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('does not try to refresh for a 401 from another origin', async () => {
    const refresh = jest.fn(async () => 'new');
    setRefreshHandler(refresh);
    adapter.mockImplementation(unauthorized);

    await expect(
      api.get('https://other.example.com/data'),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not refresh for errors other than 401', async () => {
    const refresh = jest.fn(async () => 'new');
    setRefreshHandler(refresh);
    adapter.mockImplementation((config) => respond(config, 500));

    await expect(
      api.get('/api/shopping-sessions/active'),
    ).rejects.toMatchObject({ response: { status: 500 } });

    expect(refresh).not.toHaveBeenCalled();
  });
});
