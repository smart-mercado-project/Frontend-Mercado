import axios from 'axios';

import { env } from '@/config/env';
import {
  api,
  clearAccessToken,
  setAccessToken,
  setRefreshHandler,
} from '@/services/http/api';
import { claimDeviceData } from '@/services/offline/shoppingRepository';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/services/storage/tokenStorage';
import { tokenSubject } from '@/utils/auth/tokenSubject';

import type {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  VerifyRegistrationPayload,
} from './auth.types';

const AUTH_BASE = '/api/authentication';

async function applyTokens({ accessToken, refreshToken }: TokenResponse) {
  // Before the token is in use: if another account owns the offline data on
  // this device, it is cleared first, so its queue never goes out under this
  // token. A failure here must not block signing in.
  await claimDeviceData(tokenSubject(accessToken)).catch(() => undefined);
  setAccessToken(accessToken); // memória
  await saveRefreshToken(refreshToken); // cofre seguro
}

export async function login(payload: LoginPayload): Promise<void> {
  const { data } = await api.post<TokenResponse>(`${AUTH_BASE}/login`, payload);
  await applyTokens(data);
}

/**
 * Asks the API to mail a 6-digit code (202). No user and no session exist yet:
 * both come from verifyRegistration.
 */
export async function startRegistration(
  payload: RegisterPayload,
): Promise<void> {
  await api.post(`${AUTH_BASE}/register`, payload);
}

/** Confirms the emailed code: the API creates the user and opens the session (201). */
export async function verifyRegistration(
  payload: VerifyRegistrationPayload,
): Promise<void> {
  const { data } = await api.post<TokenResponse>(
    `${AUTH_BASE}/register/verify`,
    payload,
  );
  await applyTokens(data);
}

/**
 * Mails a new code for a pending registration. The API answers 202 even when
 * nothing is pending, so it cannot revive a registration that expired.
 */
export async function resendVerificationCode(email: string): Promise<void> {
  await api.post(`${AUTH_BASE}/register/resend`, { email });
}

export async function logout(): Promise<void> {
  const refreshToken = await getRefreshToken();
  try {
    if (refreshToken) {
      await api.post(`${AUTH_BASE}/logout`, { refreshToken });
    }
  } finally {
    clearAccessToken();
    await clearRefreshToken();
  }
}

// O refresh token rota a cada uso, então só pode haver UM refresh por vez.
let refreshPromise: Promise<string | null> | null = null;

async function doRefresh(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;

  try {
    // axios puro: não passa pelos interceptors (evita loop)
    const { data } = await axios.post<TokenResponse>(
      `${env.apiUrl}${AUTH_BASE}/refresh`,
      { refreshToken },
      { timeout: 15_000 },
    );
    await applyTokens(data);
    return data.accessToken;
  } catch (error) {
    // 401 = refresh vencido/revogado/reusado: a sessão acabou
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      clearAccessToken();
      await clearRefreshToken();
      return null;
    }
    throw error; // erro de rede: não desloga o usuário
  }
}

export function refreshSession(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// Como o access token fica só em memória, ao abrir o app é preciso
// renová-lo a partir do refresh token salvo. Retorna true se há sessão.
export async function restoreSession(): Promise<boolean> {
  try {
    return (await refreshSession()) !== null;
  } catch {
    return false;
  }
}

// Registra o refresh no api.ts.
export function registerAuthHandlers(): void {
  setRefreshHandler(refreshSession);
}
