import { AxiosError, AxiosHeaders, CanceledError } from 'axios';

import { classifyRequestError } from '@/utils/errors/classifyRequestError';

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

describe('classifyRequestError', () => {
  it('detects a cancellation', () => {
    expect(classifyRequestError(new CanceledError('aborted'))).toEqual({
      kind: 'cancelled',
    });
  });

  it('detects a cancellation reported through the error code', () => {
    const error = new AxiosError('aborted', 'ERR_CANCELED', config);

    expect(classifyRequestError(error)).toEqual({ kind: 'cancelled' });
  });

  it.each([['ECONNABORTED'], ['ETIMEDOUT']])(
    'detects a timeout from %p',
    (code) => {
      const error = new AxiosError('timeout', code, config);

      expect(classifyRequestError(error)).toEqual({ kind: 'timeout' });
    },
  );

  it.each([[400], [404], [422], [500]])('reports HTTP %p', (status) => {
    expect(classifyRequestError(httpError(status))).toEqual({
      kind: 'http',
      status,
    });
  });

  it('detects a network failure', () => {
    const error = new AxiosError('offline', 'ERR_NETWORK', config);

    expect(classifyRequestError(error)).toEqual({ kind: 'network' });
  });

  it('detects a network failure from a request with no response', () => {
    const error = new AxiosError('no response', undefined, config);
    error.request = {};

    expect(classifyRequestError(error)).toEqual({ kind: 'network' });
  });

  it('prefers the response status over the request', () => {
    const error = httpError(404);
    error.request = {};

    expect(classifyRequestError(error)).toEqual({ kind: 'http', status: 404 });
  });

  it.each([
    [new Error('boom')],
    ['a string'],
    [null],
    [undefined],
    [{ message: 'not an axios error' }],
  ])('reports an unknown error for %p', (value) => {
    expect(classifyRequestError(value)).toEqual({ kind: 'unknown' });
  });
});
