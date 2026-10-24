import { isAxiosError } from 'axios';

/**
 * The API answers a failure with a problem document that names the reason in a
 * `code` field, and several reasons share one status. Reading the code is the
 * only way to tell, say, an invalid reset token from an expired one, which are
 * both 400 and need different advice on screen.
 */
export function requestErrorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;

  const data: unknown = error.response?.data;

  if (typeof data !== 'object' || data === null) return undefined;

  const code = (data as { code?: unknown }).code;

  return typeof code === 'string' ? code : undefined;
}
