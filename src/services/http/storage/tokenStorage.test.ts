import * as SecureStore from 'expo-secure-store';

import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/services/storage/tokenStorage';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(() => Promise.resolve()),
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

const mockStore = jest.mocked(SecureStore);

describe('tokenStorage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves the refresh token in the secure store', async () => {
    await saveRefreshToken('refresh-123');

    expect(mockStore.setItemAsync).toHaveBeenCalledWith(
      'refresh_token',
      'refresh-123',
    );
  });

  it('reads the refresh token back', async () => {
    mockStore.getItemAsync.mockResolvedValueOnce('refresh-123');

    await expect(getRefreshToken()).resolves.toBe('refresh-123');
    expect(mockStore.getItemAsync).toHaveBeenCalledWith('refresh_token');
  });

  it('returns null when nothing was saved', async () => {
    await expect(getRefreshToken()).resolves.toBeNull();
  });

  it('deletes the refresh token', async () => {
    await clearRefreshToken();

    expect(mockStore.deleteItemAsync).toHaveBeenCalledWith('refresh_token');
  });
});
