import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import {
  clearRefreshTokenOnWeb,
  getRefreshTokenOnWeb,
  saveRefreshTokenOnWeb,
} from '@/services/storage/webTokenStore';

const REFRESH_KEY = 'refresh_token';

/**
 * expo-secure-store is native only: on web every call lands on a stub and
 * throws, which took sign-in down as soon as the tokens came back.
 *
 * The branch is read here rather than left to a `.web.ts` file beside this
 * one, because the platform suffix only resolves for part of this project's
 * imports — it took and then stopped taking across a cache clear, and a
 * sign-in that works by luck of the resolver is worse than no sign-in. This
 * is explicit and it holds.
 */
const isWeb = () => Platform.OS === 'web';

export async function saveRefreshToken(token: string): Promise<void> {
  if (isWeb()) return saveRefreshTokenOnWeb(token);

  await SecureStore.setItemAsync(REFRESH_KEY, token);
}

export async function getRefreshToken(): Promise<string | null> {
  if (isWeb()) return getRefreshTokenOnWeb();

  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function clearRefreshToken(): Promise<void> {
  if (isWeb()) return clearRefreshTokenOnWeb();

  await SecureStore.deleteItemAsync(REFRESH_KEY);
}
