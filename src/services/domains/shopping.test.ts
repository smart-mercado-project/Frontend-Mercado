import { AxiosError, AxiosHeaders } from 'axios';
import { getActiveSession, startSession } from '@/services/domains/shopping';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const mockApi = jest.mocked(api);

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.post.mockResolvedValue({ data: { id: 'session-1' } });
});

describe('startSession', () => {
  it('starts a trip with nothing decided yet', async () => {
    await startSession();

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {});
  });

  it('carries the ceiling when the shopper set one', async () => {
    await startSession({ budgetAmount: '300.00' });

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {
      budgetAmount: '300.00',
    });
  });

  it('starts the trip from a list, which the API copies into the checklist', async () => {
    await startSession({ shoppingListId: 'list-1' });

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {
      shoppingListId: 'list-1',
    });
  });

  it('takes a ceiling and a list together', async () => {
    await startSession({ budgetAmount: '250.00', shoppingListId: 'list-1' });

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {
      budgetAmount: '250.00',
      shoppingListId: 'list-1',
    });
  });

  it('lets a trip already in progress reach the screen', async () => {
    // The API answers 409 ACTIVE_SHOPPING_SESSION_EXISTS, which the screen
    // turns into an invitation to open the basket instead.
    mockApi.post.mockRejectedValue(new Error('409'));

    await expect(startSession({ shoppingListId: 'list-1' })).rejects.toThrow();
  });
});

function httpError(status: number, code: string): AxiosError {
  const error = new AxiosError('failed');

  error.response = {
    config: { headers: new AxiosHeaders() },
    data: { code },
    headers: {},
    status,
    statusText: 'Error',
  };

  return error;
}

const notShopping = () => httpError(404, 'NO_ACTIVE_SHOPPING_SESSION');

describe('getActiveSession', () => {
  /**
   * Not shopping is an ordinary state, but the API reports it with a 404.
   * Letting that through turned an empty cart into 'something went wrong'.
   */
  it('reads the documented 404 as nobody shopping', async () => {
    mockApi.get.mockRejectedValue(notShopping());

    await expect(getActiveSession()).resolves.toBeNull();
  });

  it('still raises a 404 that means something else', async () => {
    mockApi.get.mockRejectedValue(httpError(404, 'SHOPPING_SESSION_NOT_FOUND'));

    await expect(getActiveSession()).rejects.toBeDefined();
  });

  it('still raises a server failure, which is not an empty cart', async () => {
    mockApi.get.mockRejectedValue(httpError(500, 'INTERNAL_ERROR'));

    await expect(getActiveSession()).rejects.toBeDefined();
  });
});
