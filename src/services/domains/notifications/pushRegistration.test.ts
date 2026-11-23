import * as Notifications from 'expo-notifications';

import { api } from '@/services/http/api';

import {
  startPushRegistration,
  stopPushRegistration,
  syncPushToken,
} from './pushRegistration';

const mockRemoveListener = jest.fn();
let mockTokenChanged: ((token: { data: unknown }) => void) | null = null;

jest.mock('expo-device', () => ({ isDevice: true }));

jest.mock('expo-notifications', () => ({
  addPushTokenListener: jest.fn((listener) => {
    mockTokenChanged = listener;
    return { remove: mockRemoveListener };
  }),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getDevicePushTokenAsync: jest.fn(() =>
    Promise.resolve({ type: 'android', data: 'fcm:token' }),
  ),
}));

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn(), delete: jest.fn() },
}));

const mockPost = jest.mocked(api.post);
const mockDelete = jest.mocked(api.delete);
const mockAddListener = jest.mocked(Notifications.addPushTokenListener);

// Lets the fire-and-forget send() started by the token listener finish.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('push registration', () => {
  beforeEach(async () => {
    // The module keeps who is signed in between calls; sign out to start clean.
    await stopPushRegistration();
    mockPost.mockReset().mockResolvedValue({ status: 204 });
    mockDelete.mockReset().mockResolvedValue({ status: 204 });
    mockRemoveListener.mockClear();
    mockAddListener.mockClear();
    mockTokenChanged = null;
  });

  it('sends the token once, in the shape the backend accepts', async () => {
    await startPushRegistration();
    await syncPushToken('fcm:token');

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/api/me/push-devices', {
      token: 'fcm:token',
      platform: 'ANDROID',
    });
  });

  it('sends a rotated token while signed in, and not after sign-out', async () => {
    await startPushRegistration();
    mockPost.mockClear();

    mockTokenChanged!({ data: 'fcm:rotated' });
    await settle();
    expect(mockPost).toHaveBeenCalledWith('/api/me/push-devices', {
      token: 'fcm:rotated',
      platform: 'ANDROID',
    });

    await stopPushRegistration();
    expect(mockRemoveListener).toHaveBeenCalled();

    mockPost.mockClear();
    mockTokenChanged!({ data: 'fcm:after' });
    await settle();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('does not stop sign-in when the backend refuses the token, and retries later', async () => {
    mockPost.mockRejectedValue(new Error('500'));

    await expect(startPushRegistration()).resolves.toBeUndefined();
    await expect(syncPushToken('fcm:token')).resolves.toBeUndefined();

    mockPost.mockClear().mockResolvedValue({ status: 204 });
    await syncPushToken('fcm:token');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('unlinks the device on sign-out, even when that request fails', async () => {
    await startPushRegistration();
    mockDelete.mockRejectedValue(new Error('offline'));

    await expect(stopPushRegistration()).resolves.toBeUndefined();
    expect(mockDelete).toHaveBeenCalledWith(
      '/api/me/push-devices/fcm%3Atoken',
      { timeout: 3_000 },
    );

    // Signed out: a token arriving later is not linked to the old account.
    await syncPushToken('fcm:token');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('unlinks a token whose registration finished after sign-out', async () => {
    let finishPost: (value: unknown) => void = () => {};
    mockPost.mockReturnValue(new Promise((resolve) => (finishPost = resolve)));

    const starting = startPushRegistration();
    await settle();
    await stopPushRegistration();
    expect(mockDelete).not.toHaveBeenCalled();

    finishPost({ status: 204 });
    await starting;
    expect(mockDelete).toHaveBeenCalledWith(
      '/api/me/push-devices/fcm%3Atoken',
      { timeout: 3_000 },
    );
  });
});
