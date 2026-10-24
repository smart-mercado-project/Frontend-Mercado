import { getActiveSession } from '@/services/domains/shopping';
import { hasAccessToken } from '@/services/http/api';
import { resolveStartRoute } from '@/utils/navigation/startRoute';

jest.mock('@/services/domains/shopping', () => ({
  getActiveSession: jest.fn(),
}));

jest.mock('@/services/http/api', () => ({
  hasAccessToken: jest.fn(),
}));

const mockSession = jest.mocked(getActiveSession);
const mockToken = jest.mocked(hasAccessToken);

beforeEach(() => {
  jest.resetAllMocks();
});

describe('resolveStartRoute', () => {
  it('sends a visitor without a session to login', async () => {
    mockToken.mockReturnValue(false);

    await expect(resolveStartRoute()).resolves.toBe('/login');
    expect(mockSession).not.toHaveBeenCalled();
  });

  it('returns a shopper to the purchase already in progress', async () => {
    mockToken.mockReturnValue(true);
    mockSession.mockResolvedValue({ id: 'session-1' } as Awaited<
      ReturnType<typeof getActiveSession>
    >);

    await expect(resolveStartRoute()).resolves.toBe('/basket');
  });

  it('opens on home when there is no purchase in progress', async () => {
    mockToken.mockReturnValue(true);
    mockSession.mockResolvedValue(null);

    await expect(resolveStartRoute()).resolves.toBe('/home');
  });

  it('opens on home when the request fails, rather than stranding anyone', async () => {
    mockToken.mockReturnValue(true);
    mockSession.mockRejectedValue(new Error('offline'));

    await expect(resolveStartRoute()).resolves.toBe('/home');
  });
});
