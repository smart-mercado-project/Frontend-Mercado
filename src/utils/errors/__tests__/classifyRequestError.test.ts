import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import { classifyRequestError } from '@/utils/errors/classifyRequestError';

function buildAxiosError(overrides: Partial<AxiosError> = {}): AxiosError {
  const error = new AxiosError(
    overrides.message ?? 'Request failed',
    overrides.code,
    undefined,
    overrides.request,
    overrides.response,
  );
  return Object.assign(error, overrides);
}

describe('classifyRequestError', () => {
  it('classifica como "cancelled" quando a requisição foi cancelada (isCancel)', () => {
    const error = new CanceledError('canceled');

    expect(classifyRequestError(error)).toEqual({ kind: 'cancelled' });
  });

  it('classifica como "cancelled" quando o código é ERR_CANCELED', () => {
    const error = buildAxiosError({ code: 'ERR_CANCELED' });

    expect(classifyRequestError(error)).toEqual({ kind: 'cancelled' });
  });

  it.each(['ECONNABORTED', 'ETIMEDOUT'] as const)(
    'classifica como "timeout" para o código %s',
    (code) => {
      const error = buildAxiosError({ code });

      expect(classifyRequestError(error)).toEqual({ kind: 'timeout' });
    },
  );

  it('classifica como "http" com o status quando há resposta do servidor', () => {
    const error = buildAxiosError({
      response: {
        status: 404,
        statusText: 'Not Found',
        headers: new AxiosHeaders(),
        config: {
          headers: new AxiosHeaders(),
        } as NonNullable<AxiosError['config']>,
        data: null,
      },
    });

    expect(classifyRequestError(error)).toEqual({ kind: 'http', status: 404 });
  });

  it('classifica como "network" quando o código é ERR_NETWORK', () => {
    const error = buildAxiosError({ code: 'ERR_NETWORK' });

    expect(classifyRequestError(error)).toEqual({ kind: 'network' });
  });

  it('classifica como "network" quando há "request" mas nenhuma resposta chegou', () => {
    const error = buildAxiosError({ request: {} });

    expect(classifyRequestError(error)).toEqual({ kind: 'network' });
  });

  it('classifica como "unknown" para um erro Axios sem informações reconhecíveis', () => {
    const error = buildAxiosError({});

    expect(classifyRequestError(error)).toEqual({ kind: 'unknown' });
  });

  it('classifica como "unknown" quando o erro não é um AxiosError', () => {
    expect(classifyRequestError(new Error('erro genérico'))).toEqual({
      kind: 'unknown',
    });
    expect(classifyRequestError('string qualquer')).toEqual({
      kind: 'unknown',
    });
    expect(classifyRequestError(null)).toEqual({ kind: 'unknown' });
    expect(classifyRequestError(undefined)).toEqual({ kind: 'unknown' });
  });
});
