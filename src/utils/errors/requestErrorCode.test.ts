import { AxiosError, AxiosHeaders } from 'axios';

import { requestErrorCode } from '@/utils/errors/requestErrorCode';

function httpError(data: unknown): AxiosError {
  const error = new AxiosError('failed');

  error.response = {
    config: { headers: new AxiosHeaders() },
    data,
    headers: {},
    status: 400,
    statusText: 'Bad Request',
  };

  return error;
}

describe('requestErrorCode', () => {
  it('reads the reason the API names, since the status does not', () => {
    expect(requestErrorCode(httpError({ code: 'EXPIRED_RESET_TOKEN' }))).toBe(
      'EXPIRED_RESET_TOKEN',
    );
  });

  it('answers nothing for a body that names no reason', () => {
    expect(requestErrorCode(httpError({ detail: 'Invalid' }))).toBeUndefined();
    expect(requestErrorCode(httpError('Bad Request'))).toBeUndefined();
    expect(requestErrorCode(httpError(null))).toBeUndefined();
  });

  it('answers nothing when the request never reached the API', () => {
    expect(requestErrorCode(new AxiosError('offline'))).toBeUndefined();
    expect(requestErrorCode(new Error('boom'))).toBeUndefined();
  });
});
