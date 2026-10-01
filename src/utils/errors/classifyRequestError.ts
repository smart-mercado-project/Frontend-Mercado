import { isAxiosError, isCancel } from 'axios';

export type RequestErrorClassification =
  | { kind: 'cancelled' }
  | { kind: 'timeout' }
  | { kind: 'network' }
  | { kind: 'http'; status: number }
  | { kind: 'unknown' };

const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT']);

export function classifyRequestError(
  error: unknown,
): RequestErrorClassification {
  if (isCancel(error)) return { kind: 'cancelled' };
  if (!isAxiosError(error)) return { kind: 'unknown' };

  if (error.code === 'ERR_CANCELED') return { kind: 'cancelled' };
  if (error.code && TIMEOUT_CODES.has(error.code)) return { kind: 'timeout' };
  if (error.response) return { kind: 'http', status: error.response.status };
  if (error.code === 'ERR_NETWORK' || error.request) return { kind: 'network' };

  return { kind: 'unknown' };
}
