import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { env } from '@/config/env';

type UnauthorizedHandler = (error: AxiosError) => void;

let accessToken: string | null = null;
let unauthorizedHandler: UnauthorizedHandler | undefined;
const apiOrigin = new URL(env.apiUrl).origin;

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: { Accept: 'application/json' },
});

export function setAccessToken(token: string | null): void {
  accessToken = token?.trim() || null;
}

export function clearAccessToken(): void {
  accessToken = null;
}

/** Whether a request would be sent signed, which is what "signed in" means. */
export function hasAccessToken(): boolean {
  return accessToken !== null;
}

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | undefined,
): void {
  unauthorizedHandler = handler;
}

type RefreshHandler = () => Promise<string | null>;
let refreshHandler: RefreshHandler | undefined;

export function setRefreshHandler(handler: RefreshHandler | undefined): void {
  refreshHandler = handler;
}

function targetsConfiguredApi(config?: InternalAxiosRequestConfig): boolean {
  if (!config) return false;

  try {
    return (
      new URL(config.url ?? '', config.baseURL ?? env.apiUrl).origin ===
      apiOrigin
    );
  } catch {
    return false;
  }
}

api.interceptors.request.use((config) => {
  if (accessToken && targetsConfiguredApi(config)) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }

  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const isAuthRoute = original?.url?.includes('/authentication/') ?? false;

    const shouldTryRefresh =
      error.response?.status === 401 &&
      original !== undefined &&
      !original._retry &&
      !isAuthRoute &&
      targetsConfiguredApi(original) &&
      refreshHandler !== undefined;

    if (shouldTryRefresh && original && refreshHandler) {
      original._retry = true;
      try {
        const newToken = await refreshHandler();
        if (newToken) {
          original.headers.set('Authorization', `Bearer ${newToken}`);
          return api(original);
        }
        // null = sessão encerrada de verdade
        clearAccessToken();
        unauthorizedHandler?.(error);
      } catch {
        // falha de rede no refresh: não desloga, só devolve o erro original
      }
    }

    return Promise.reject(error);
  },
);
