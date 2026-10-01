import { classifyRequestError } from '@/utils/errors/classifyRequestError';

const DEFAULT_FALLBACK = 'The request could not be completed.';

export type RequestErrorMessageOptions = {
  fallback?: string;
  networkMessage?: string;
  timeoutMessage?: string;
  httpStatusMessages?: Partial<Record<number, string>>;
};

export function getRequestErrorMessage(
  error: unknown,
  options: RequestErrorMessageOptions = {},
): string | undefined {
  const classification = classifyRequestError(error);
  const fallback = options.fallback ?? DEFAULT_FALLBACK;

  switch (classification.kind) {
    case 'cancelled':
      return undefined;
    case 'network':
      return (
        options.networkMessage ??
        'Unable to connect to the server. Check your connection.'
      );
    case 'timeout':
      return (
        options.timeoutMessage ?? 'The request timed out. Please try again.'
      );
    case 'http':
      return options.httpStatusMessages?.[classification.status] ?? fallback;
    case 'unknown':
      return fallback;
  }
}
