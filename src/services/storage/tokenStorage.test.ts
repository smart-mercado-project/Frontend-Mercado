import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockSecureStore = jest.mocked(SecureStore);

/**
 * The platform is read when the module loads, so each case loads its own copy
 * of it.
 */
function loadFor(platform: 'web' | 'ios') {
  let loaded!: typeof import('@/services/storage/tokenStorage');

  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: platform } }));
    // The platform is read at module load, so this copy has to be required
    // inside the isolated registry rather than imported at the top.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('@/services/storage/tokenStorage');
  });

  return loaded;
}

describe('tokenStorage', () => {
  beforeEach(() => jest.clearAllMocks());

  /**
   * expo-secure-store is native only: on web the call lands on a stub and
   * throws, which used to take sign-in down with it.
   */
  it('never reaches for the keychain on web', async () => {
    const storage = loadFor('web');

    await storage.saveRefreshToken('token');
    await storage.getRefreshToken();
    await storage.clearRefreshToken();

    expect(mockSecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(mockSecureStore.getItemAsync).not.toHaveBeenCalled();
    expect(mockSecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('keeps the token where it belongs on a device', async () => {
    const storage = loadFor('ios');

    await storage.saveRefreshToken('token');

    expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
      'refresh_token',
      'token',
    );
  });
});
