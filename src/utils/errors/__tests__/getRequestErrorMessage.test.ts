import { AxiosError, CanceledError } from 'axios';

import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';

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

describe('getRequestErrorMessage', () => {
  it('retorna undefined para requisições canceladas (não deve exibir erro ao usuário)', () => {
    const error = new CanceledError('canceled');

    expect(getRequestErrorMessage(error)).toBeUndefined();
  });

  it('retorna a mensagem padrão de rede quando não há customização', () => {
    const error = buildAxiosError({ code: 'ERR_NETWORK' });

    expect(getRequestErrorMessage(error)).toBe(
      'Unable to connect to the server. Check your connection.',
    );
  });

  it('usa a mensagem de rede customizada quando fornecida', () => {
    const error = buildAxiosError({ code: 'ERR_NETWORK' });

    expect(
      getRequestErrorMessage(error, { networkMessage: 'Sem conexão.' }),
    ).toBe('Sem conexão.');
  });

  it('retorna a mensagem padrão de timeout quando não há customização', () => {
    const error = buildAxiosError({ code: 'ETIMEDOUT' });

    expect(getRequestErrorMessage(error)).toBe(
      'The request timed out. Please try again.',
    );
  });

  it('usa a mensagem específica de status HTTP quando mapeada', () => {
    const error = buildAxiosError({
      response: {
        status: 401,
        statusText: 'Unauthorized',
        headers: {} as never,
        config: {} as never,
        data: null,
      },
    });

    const message = getRequestErrorMessage(error, {
      httpStatusMessages: { 401: 'Credenciais inválidas.' },
    });

    expect(message).toBe('Credenciais inválidas.');
  });

  it('usa o fallback quando o status HTTP não está mapeado', () => {
    const error = buildAxiosError({
      response: {
        status: 500,
        statusText: 'Internal Server Error',
        headers: {} as never,
        config: {} as never,
        data: null,
      },
    });

    const message = getRequestErrorMessage(error, {
      httpStatusMessages: { 401: 'Credenciais inválidas.' },
      fallback: 'Algo deu errado.',
    });

    expect(message).toBe('Algo deu errado.');
  });

  it('usa o fallback padrão quando nenhuma opção é fornecida para erro desconhecido', () => {
    const message = getRequestErrorMessage(new Error('erro genérico'));

    expect(message).toBe('The request could not be completed.');
  });

  it('usa o fallback customizado para erro desconhecido', () => {
    const message = getRequestErrorMessage(new Error('erro genérico'), {
      fallback: 'Não foi possível completar a ação.',
    });

    expect(message).toBe('Não foi possível completar a ação.');
  });
});
