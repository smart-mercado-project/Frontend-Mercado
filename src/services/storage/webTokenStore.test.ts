import {
  clearRefreshTokenOnWeb as clearRefreshToken,
  getRefreshTokenOnWeb as getRefreshToken,
  saveRefreshTokenOnWeb as saveRefreshToken,
} from '@/services/storage/webTokenStore';

const TOKEN = 'hW3-WPH_Zr_mb_MhK1CxjWsHjpM6t2Ng9GdS3rsTCv8';

/** The suite runs on the native test environment, which has no web storage. */
function fakeStorage(overrides: Partial<Storage> = {}): Storage {
  const values = new Map<string, string>();

  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
    key: () => null,
    get length() {
      return values.size;
    },
    ...overrides,
  } as Storage;
}

function install(storage: Storage | undefined) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
    writable: true,
  });
}

describe('tokenStorage on web', () => {
  beforeEach(async () => {
    install(fakeStorage());
    await clearRefreshToken();
  });

  it('keeps the token across a reload, which the keychain cannot do here', async () => {
    await saveRefreshToken(TOKEN);

    expect(await getRefreshToken()).toBe(TOKEN);
  });

  it('forgets the token on sign-out', async () => {
    await saveRefreshToken(TOKEN);
    await clearRefreshToken();

    expect(await getRefreshToken()).toBeNull();
  });

  /**
   * A private window refuses to persist. Signing in has to survive that: a
   * session that ends with the tab beats not signing in at all.
   */
  it('still signs the shopper in when the browser refuses to store', async () => {
    install(
      fakeStorage({
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      }),
    );

    await expect(saveRefreshToken(TOKEN)).resolves.toBeUndefined();
    expect(await getRefreshToken()).toBe(TOKEN);
  });

  it('survives a browser with no storage at all', async () => {
    install(undefined);

    await saveRefreshToken(TOKEN);

    expect(await getRefreshToken()).toBe(TOKEN);

    await clearRefreshToken();

    expect(await getRefreshToken()).toBeNull();
  });
});
