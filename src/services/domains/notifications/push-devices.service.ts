import { api } from '@/services/http/api';

/** Links this device's FCM token to the signed-in account, and unlinks it. */
export const pushDevicesService = {
  async register(token: string): Promise<void> {
    // Only Android builds exist; the backend takes the platform in upper case.
    await api.post('/api/me/push-devices', { token, platform: 'ANDROID' });
  },

  async unregister(token: string): Promise<void> {
    // Short timeout: sign-out waits on this before /logout, and offline it
    // would otherwise hang for the client's full 15 s.
    await api.delete(`/api/me/push-devices/${encodeURIComponent(token)}`, {
      timeout: 3_000,
    });
  },
};
