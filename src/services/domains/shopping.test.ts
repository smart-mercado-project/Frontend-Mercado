import { AxiosError, AxiosHeaders } from 'axios';

import {
  cancelSession,
  getActiveSession,
  listRecentPurchases,
  startSession,
  updateChecklistStatus,
} from '@/services/domains/shopping';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn(), patch: jest.fn(), post: jest.fn() },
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

describe('cancelSession', () => {
  it('closes the trip without recording it', async () => {
    await cancelSession('session-1');

    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cancel',
    );
  });
});

describe('listRecentPurchases', () => {
  it('asks for the first page only, as small as the screen needs', async () => {
    mockApi.get.mockResolvedValue({
      data: { items: [{ id: 'purchase-1' }], page: 0, size: 3, total: 9 },
    });

    await expect(listRecentPurchases(3)).resolves.toEqual([
      { id: 'purchase-1' },
    ]);
    expect(mockApi.get).toHaveBeenCalledWith('/api/purchases', {
      params: { page: 0, size: 3 },
    });
  });
});

/** An error the way axios raises it for a problem document. */
function problem(status: number, code: string) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    undefined,
    {},
    {
      status,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { status, code },
    },
  );
}

describe('getActiveSession', () => {
  it('returns the purchase in progress', async () => {
    mockApi.get.mockResolvedValue({ data: { id: 'session-1' } });

    await expect(getActiveSession()).resolves.toEqual({ id: 'session-1' });
  });

  it('reads the API saying there is none as null, not as a failure', async () => {
    mockApi.get.mockRejectedValue(problem(404, 'NO_ACTIVE_SHOPPING_SESSION'));

    await expect(getActiveSession()).resolves.toBeNull();
  });

  it('still fails on any other error', async () => {
    const offline = new AxiosError('Network Error', 'ERR_NETWORK');
    mockApi.get.mockRejectedValue(offline);

    await expect(getActiveSession()).rejects.toBe(offline);
  });

  it('does not take another 404 for an empty trip', async () => {
    mockApi.get.mockRejectedValue(problem(404, 'NOT_FOUND'));

    await expect(getActiveSession()).rejects.toBeInstanceOf(AxiosError);
  });
});

describe('updateChecklistStatus', () => {
  it('marks a planned item and returns the purchase as it stands', async () => {
    mockApi.patch.mockResolvedValue({ data: { id: 'session-1' } });

    await expect(
      updateChecklistStatus('session-1', 'rice', 'CHECKED'),
    ).resolves.toEqual({ id: 'session-1' });
    expect(mockApi.patch).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/checklist-items/rice',
      { status: 'CHECKED' },
    );
  });
});
