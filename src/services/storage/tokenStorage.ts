import * as SecureStore from 'expo-secure-store';

const REFRESH_KEY = 'refresh_token';

export const saveRefreshToken = (token: string) =>
  SecureStore.setItemAsync(REFRESH_KEY, token);

export const getRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

export const clearRefreshToken = () => SecureStore.deleteItemAsync(REFRESH_KEY);
