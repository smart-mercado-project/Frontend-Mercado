import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/services/storage/tokenStorage';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockSecureStore = jest.mocked(SecureStore);
const original = Platform.OS;

/** The platform is read per call, so a case only has to say which one. */
function runningOn(os: typeof Platform.OS) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
}

describe('tokenStorage', () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => runningOn(original));

  /**
   * expo-secure-store is native only: on web the call lands on a stub and
   * throws, which used to take sign-in down with it.
   */
  it('never reaches for the keychain on web', async () => {
    runningOn('web');

    await saveRefreshToken('token');
    await getRefreshToken();
    await clearRefreshToken();

    expect(mockSecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(mockSecureStore.getItemAsync).not.toHaveBeenCalled();
    expect(mockSecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('keeps the token where it belongs on a device', async () => {
    runningOn('ios');

    await saveRefreshToken('token');

    expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
      'refresh_token',
      'token',
    );
  });

  it('reads the token back from the keychain on a device', async () => {
    runningOn('ios');
    mockSecureStore.getItemAsync.mockResolvedValue('stored');

    await expect(getRefreshToken()).resolves.toBe('stored');
  });

  it('clears the keychain on sign-out from a device', async () => {
    runningOn('ios');

    await clearRefreshToken();

    expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith(
      'refresh_token',
    );
  });
});
