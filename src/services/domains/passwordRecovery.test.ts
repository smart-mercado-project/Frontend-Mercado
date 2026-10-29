import {
  requestRecoveryCode,
  resetPassword,
  verifyRecoveryCode,
} from '@/services/domains/passwordRecovery';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
}));

const mockApi = jest.mocked(api);

/**
 * These cover the stubbed behaviour (STUBBED = true in the service): each call
 * only waits and never reaches the API. When the backend routes go live and the
 * flag flips, replace the "no request" assertions with checks on the paths.
 */
describe('passwordRecovery (stubbed backend)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockApi.post.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const calls = [
    ['requestRecoveryCode', () => requestRecoveryCode({ email: 'a@b.com' })],
    [
      'verifyRecoveryCode',
      () => verifyRecoveryCode({ email: 'a@b.com', code: '123456' }),
    ],
    [
      'resetPassword',
      () =>
        resetPassword({
          email: 'a@b.com',
          code: '123456',
          password: 'senha1234',
        }),
    ],
  ] as const;

  it.each(calls)('%s resolves only after the stub delay', async (_, call) => {
    let settled = false;
    const promise = call().then(() => {
      settled = true;
    });

    await jest.advanceTimersByTimeAsync(699);
    expect(settled).toBe(false);

    await jest.advanceTimersByTimeAsync(1);
    await promise;
    expect(settled).toBe(true);
  });

  it.each(calls)('%s sends no request while stubbed', async (_, call) => {
    const promise = call();

    await jest.advanceTimersByTimeAsync(1000);
    await promise;

    expect(mockApi.post).not.toHaveBeenCalled();
  });
});
