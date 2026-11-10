import { Platform } from 'react-native';

// OBS: tilpass importen til hvordan api.ts eksporterer axios-instansen din
import { api } from '../../http/api';

// Mock er på som standard. Sett EXPO_PUBLIC_PUSH_MOCK=false i .env når backend er klar.
const USE_MOCK = process.env.EXPO_PUBLIC_PUSH_MOCK !== 'false';

export const pushDevicesService = {
  async register(token: string): Promise<void> {
    const body = { token, platform: Platform.OS };
    if (USE_MOCK) {
      console.log('[mock] POST /api/me/push-devices', body);
      return;
    }
    await api.post('/api/me/push-devices', body);
  },

  async unregister(token: string): Promise<void> {
    if (USE_MOCK) {
      console.log('[mock] DELETE /api/me/push-devices/', token);
      return;
    }
    await api.delete(`/api/me/push-devices/${encodeURIComponent(token)}`);
  },
};
