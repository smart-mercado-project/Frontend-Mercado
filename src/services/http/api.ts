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

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | undefined,
): void {
  unauthorizedHandler = handler;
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

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && targetsConfiguredApi(error.config)) {
      clearAccessToken();
      unauthorizedHandler?.(error);
    }

    return Promise.reject(error);
  },
);
