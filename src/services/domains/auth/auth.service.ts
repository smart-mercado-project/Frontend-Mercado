import axios from 'axios';

import { env } from '@/config/env';
import {
  api,
  clearAccessToken,
  setAccessToken,
  setRefreshHandler,
} from '@/services/http/api';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/services/storage/tokenStorage';

import type {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
} from './auth.types';

const AUTH_BASE = '/api/authentication';

async function applyTokens({ accessToken, refreshToken }: TokenResponse) {
  setAccessToken(accessToken); // memória
  await saveRefreshToken(refreshToken); // cofre seguro
}

export async function login(payload: LoginPayload): Promise<void> {
  const { data } = await api.post<TokenResponse>(`${AUTH_BASE}/login`, payload);
  await applyTokens(data);
}

export async function register(payload: RegisterPayload): Promise<void> {
  const { data } = await api.post<TokenResponse>(
    `${AUTH_BASE}/register`,
    payload,
  );
  await applyTokens(data); // 201 já devolve os tokens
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
