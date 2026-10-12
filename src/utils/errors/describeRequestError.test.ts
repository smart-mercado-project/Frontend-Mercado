import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import { describeRequestError } from '@/utils/errors/describeRequestError';

const config = { headers: new AxiosHeaders() };

function httpError(status: number): AxiosError {
  const error = new AxiosError('failed', 'ERR_BAD_RESPONSE', config);

  error.response = {
    status,
    statusText: '',
    data: {},
    headers: {},
    config,
  } as AxiosError['response'];

  return error;
}

describe('describeRequestError', () => {
  it('answers in Portuguese without the caller saying so', () => {
    const network = new AxiosError('offline', 'ERR_NETWORK', config);
    const timeout = new AxiosError('timeout', 'ECONNABORTED', config);

    expect(describeRequestError(network)).toBe(
      'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
    );
    expect(describeRequestError(timeout)).toBe(
      'O servidor demorou para responder. Tente novamente.',
    );
    expect(describeRequestError(new Error('boom'))).toBe(
      'Não foi possível concluir a ação. Tente novamente.',
    );
  });

  it('never leaks the English defaults of the shared helper', () => {
    const messages = [
      describeRequestError(new AxiosError('offline', 'ERR_NETWORK', config)),
      describeRequestError(new AxiosError('timeout', 'ETIMEDOUT', config)),
      describeRequestError(httpError(500)),
    ];

    for (const message of messages) {
      expect(message).not.toMatch(/Unable to connect|timed out|could not be/);
    }
  });

  it('lets the caller override any of them', () => {
    const network = new AxiosError('offline', 'ERR_NETWORK', config);

    expect(
      describeRequestError(network, { networkMessage: 'Sem internet.' }),
    ).toBe('Sem internet.');
    expect(
      describeRequestError(httpError(409), {
        httpStatusMessages: { 409: 'A compra mudou.' },
      }),
    ).toBe('A compra mudou.');
  });

  it('falls back for a status the caller did not name', () => {
    expect(
      describeRequestError(httpError(503), { fallback: 'Tente mais tarde.' }),
    ).toBe('Tente mais tarde.');
  });

  it('never shows the response body', () => {
    const error = httpError(400);
    error.response!.data = { detail: 'stack trace from the server' };

    expect(describeRequestError(error)).not.toMatch(/stack trace/);
  });

  it('stays silent for a cancellation, which is not a failure', () => {
    expect(describeRequestError(new CanceledError('aborted'))).toBeUndefined();
  });
});
