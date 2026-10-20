import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';

const config = { headers: new AxiosHeaders() };

function httpError(status: number): AxiosError {
  const error = new AxiosError('failed', 'ERR_BAD_RESPONSE', config);

  error.response = {
    status,
    statusText: '',
    data: { detail: 'should never reach the UI' },
    headers: {},
    config,
  } as AxiosError['response'];

  return error;
}

describe('getRequestErrorMessage', () => {
  it('stays silent for a cancellation, which is not a failure', () => {
    expect(
      getRequestErrorMessage(new CanceledError('aborted')),
    ).toBeUndefined();
  });

  it('describes a network failure', () => {
    const error = new AxiosError('offline', 'ERR_NETWORK', config);

    expect(getRequestErrorMessage(error)).toBe(
      'Unable to connect to the server. Check your connection.',
    );
  });

  it('describes a timeout', () => {
    const error = new AxiosError('timeout', 'ECONNABORTED', config);

    expect(getRequestErrorMessage(error)).toBe(
      'The request timed out. Please try again.',
    );
  });

  it('uses the caller message for a known status', () => {
    const message = getRequestErrorMessage(httpError(404), {
      httpStatusMessages: { 404: 'Produto não encontrado.' },
    });

    expect(message).toBe('Produto não encontrado.');
  });

  it('falls back when the status has no message', () => {
    const message = getRequestErrorMessage(httpError(500), {
      fallback: 'Tente novamente.',
      httpStatusMessages: { 404: 'Produto não encontrado.' },
    });

    expect(message).toBe('Tente novamente.');
  });

  it('never leaks the response body', () => {
    expect(getRequestErrorMessage(httpError(500))).toBe(
      'The request could not be completed.',
    );
  });

  it('honours the caller overrides for network and timeout', () => {
    const network = new AxiosError('offline', 'ERR_NETWORK', config);
    const timeout = new AxiosError('timeout', 'ETIMEDOUT', config);

    expect(
      getRequestErrorMessage(network, { networkMessage: 'Sem conexão.' }),
    ).toBe('Sem conexão.');
    expect(
      getRequestErrorMessage(timeout, { timeoutMessage: 'Demorou demais.' }),
    ).toBe('Demorou demais.');
  });

  it('uses the fallback for a non-request error', () => {
    expect(
      getRequestErrorMessage(new Error('boom'), { fallback: 'Falhou.' }),
    ).toBe('Falhou.');
  });
});
