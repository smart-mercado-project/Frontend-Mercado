import {
  getRequestErrorMessage,
  type RequestErrorMessageOptions,
} from '@/utils/errors/getRequestErrorMessage';

/**
 * The shared helper ships English defaults, so every caller that forgets an
 * override leaks English into a Portuguese screen. This wraps it with the
 * app's own copy and still takes the same overrides.
 *
 * Returns undefined only for a cancelled request, which is not a failure.
 */
export function describeRequestError(
  error: unknown,
  options: RequestErrorMessageOptions = {},
): string | undefined {
  return getRequestErrorMessage(error, {
    fallback: 'Não foi possível concluir a ação. Tente novamente.',
    networkMessage:
      'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
    timeoutMessage: 'O servidor demorou para responder. Tente novamente.',
    ...options,
  });
}
