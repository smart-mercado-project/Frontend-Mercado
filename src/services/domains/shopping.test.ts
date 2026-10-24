import { startSession } from '@/services/domains/shopping';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { post: jest.fn() },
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
