describe('env', () => {
  const original = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = original;
  });

  /** Loads the module fresh, since env.ts validates when it is first imported. */
  function loadEnv(value: string | undefined) {
    if (value === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = value;

    let loaded: typeof import('@/config/env') | undefined;

    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = require('@/config/env');
    });

    return loaded!.env;
  }

  it.each(['https://api.mercado.test', 'http://192.168.0.10:8080'])(
    'exposes the configured API url %p',
    (url) => {
      expect(loadEnv(url).apiUrl).toBe(url);
    },
  );

  it.each([
    ['is missing', undefined],
    ['is empty', ''],
    ['is not a URL', 'not a url'],
    ['is not HTTP(S)', 'ftp://files.mercado.test'],
  ])('refuses to start when the API url %s', (_, value) => {
    expect(() => loadEnv(value)).toThrow(
      'Set EXPO_PUBLIC_API_URL to a valid HTTP or HTTPS API URL',
    );
  });
});
