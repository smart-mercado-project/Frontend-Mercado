const TEST_UNIT = 'ca-app-pub-3940256099942544/6300978111';

/** The module reads __DEV__ and the environment when it loads. */
function load(dev: boolean, env: Record<string, string> = {}) {
  let module!: typeof import('@/services/ads/adUnits');

  jest.isolateModules(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    Object.assign(process.env, env);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('@/services/ads/adUnits');
  });

  return module;
}

describe('bannerUnitId', () => {
  const realDev = __DEV__;
  const realEnv = { ...process.env };

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = realDev;
    process.env = { ...realEnv };
  });

  /**
   * A development bundle asking for a real unit would serve live ads to
   * whoever ran the app from source and count their taps as revenue, which
   * is how an AdMob account gets suspended.
   */
  it('never asks for a real unit in development', () => {
    const { bannerUnitId } = load(true, {
      EXPO_PUBLIC_ADMOB_BANNER_HOME: 'ca-app-pub-real/111',
    });

    expect(bannerUnitId('home')).toBe(TEST_UNIT);
  });

  it('uses the unit the release build was given', () => {
    const { bannerUnitId } = load(false, {
      EXPO_PUBLIC_ADMOB_BANNER_HOME: 'ca-app-pub-real/111',
      EXPO_PUBLIC_ADMOB_BANNER_EMPTY_CART: 'ca-app-pub-real/222',
      EXPO_PUBLIC_ADMOB_BANNER_COMPLETED: 'ca-app-pub-real/333',
    });

    expect(bannerUnitId('home')).toBe('ca-app-pub-real/111');
    expect(bannerUnitId('emptyCart')).toBe('ca-app-pub-real/222');
    expect(bannerUnitId('purchaseCompleted')).toBe('ca-app-pub-real/333');
  });

  /**
   * A release built without the secrets, from a fork for instance, serves
   * test ads rather than charging someone else's inventory.
   */
  it('falls back to the test unit when a secret is missing', () => {
    const { bannerUnitId } = load(false, {
      EXPO_PUBLIC_ADMOB_BANNER_HOME: '',
      EXPO_PUBLIC_ADMOB_BANNER_EMPTY_CART: '',
      EXPO_PUBLIC_ADMOB_BANNER_COMPLETED: '',
    });

    expect(bannerUnitId('home')).toBe(TEST_UNIT);
  });
});
