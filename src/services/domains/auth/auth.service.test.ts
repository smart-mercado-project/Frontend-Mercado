import { login } from '@/services/domains/auth/auth.service';
import { api, setAccessToken } from '@/services/http/api';
import { claimDeviceData } from '@/services/offline/shoppingRepository';
import { saveRefreshToken } from '@/services/storage/tokenStorage';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
  clearAccessToken: jest.fn(),
  setAccessToken: jest.fn(),
  setRefreshHandler: jest.fn(),
}));

jest.mock('@/services/storage/tokenStorage', () => ({
  clearRefreshToken: jest.fn(),
  getRefreshToken: jest.fn(),
  saveRefreshToken: jest.fn(),
}));

jest.mock('@/services/offline/shoppingRepository', () => ({
  claimDeviceData: jest.fn(),
}));

const mockPost = jest.mocked(api.post);
const mockSetAccessToken = jest.mocked(setAccessToken);
const mockClaim = jest.mocked(claimDeviceData);

/** A token shaped as the API issues them, for the account `sub`. */
function accessTokenFor(sub: string): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  return `${encode({ alg: 'HS256' })}.${encode({ sub })}.signature`;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(saveRefreshToken).mockResolvedValue(undefined);
  mockPost.mockResolvedValue({
    data: { accessToken: accessTokenFor('user-b'), refreshToken: 'refresh' },
  });
});

describe('signing in', () => {
  // Another account's queue on this device must never go out under the new
  // token, so the device is claimed before the token is in use.
  it('claims the device data for the account before using its token', async () => {
    const order: string[] = [];

    mockClaim.mockImplementation(async (userId) => {
      order.push(`claim ${userId}`);
    });
    mockSetAccessToken.mockImplementation(() => {
      order.push('token in use');
    });

    await login({ email: 'b@example.com', password: 'secret' });

    expect(order).toEqual(['claim user-b', 'token in use']);
  });

  it('still signs in when the device data cannot be claimed', async () => {
    mockClaim.mockRejectedValue(new Error('disk full'));

    await expect(
      login({ email: 'b@example.com', password: 'secret' }),
    ).resolves.toBeUndefined();
    expect(mockSetAccessToken).toHaveBeenCalledWith(accessTokenFor('user-b'));
  });
});
