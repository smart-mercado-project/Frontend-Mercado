import {
  addCartItem,
  getActiveSession,
  removeCartItem,
  startSession,
  updateBudget,
  updateCartItem,
  type CartItem,
  type ShoppingSession,
} from '@/services/domains/shopping';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockApi = jest.mocked(api);

const session: ShoppingSession = {
  id: 'session-1',
  status: 'ACTIVE',
  currency: 'BRL',
  budgetAmount: '200.00',
  startedAt: '2026-10-11T10:00:00Z',
  items: [],
  summary: { itemCount: 0, totalAmount: '0.00', overBudget: false },
};

const cartItem: CartItem = {
  id: 'item-1',
  name: 'Arroz',
  quantity: '1.000000',
  unit: 'KG',
  priceAmount: '6.50',
  lineTotal: '6.50',
  addedAt: '2026-10-11T10:00:00Z',
  updatedAt: '2026-10-11T10:00:00Z',
};

beforeEach(() => jest.resetAllMocks());

describe('getActiveSession', () => {
  it('returns the session in progress', async () => {
    mockApi.get.mockResolvedValue({ data: session });

    await expect(getActiveSession()).resolves.toEqual(session);
    expect(mockApi.get).toHaveBeenCalledWith('/api/shopping-sessions/active');
  });

  it.each([[null], [undefined]])(
    'returns null when the body is %p',
    async (body) => {
      mockApi.get.mockResolvedValue({ data: body });

      await expect(getActiveSession()).resolves.toBeNull();
    },
  );
});

describe('startSession', () => {
  it('posts the budget when one is given', async () => {
    mockApi.post.mockResolvedValue({ data: session });

    await expect(startSession('200.00')).resolves.toEqual(session);
    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {
      budgetAmount: '200.00',
    });
  });

  it('starts a session without a budget', async () => {
    mockApi.post.mockResolvedValue({ data: session });

    await startSession();

    expect(mockApi.post).toHaveBeenCalledWith('/api/shopping-sessions', {
      budgetAmount: undefined,
    });
  });
});

describe('updateBudget', () => {
  it('patches the session with the new ceiling', async () => {
    mockApi.patch.mockResolvedValue({ data: session });

    await updateBudget('session-1', '350.00');

    expect(mockApi.patch).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1',
      { budgetAmount: '350.00' },
    );
  });

  it('sends null to remove the ceiling', async () => {
    mockApi.patch.mockResolvedValue({ data: session });

    await updateBudget('session-1', null);

    expect(mockApi.patch).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1',
      { budgetAmount: null },
    );
  });
});

describe('cart items', () => {
  it('adds an item under its session and returns the created line', async () => {
    mockApi.post.mockResolvedValue({ data: cartItem });
    const input = {
      name: 'Arroz',
      quantity: '1.000000',
      unit: 'KG',
      priceAmount: '6.50',
    };

    await expect(addCartItem('session-1', input)).resolves.toEqual(cartItem);
    expect(mockApi.post).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cart-items',
      input,
    );
  });

  it('updates only the fields given', async () => {
    mockApi.patch.mockResolvedValue({ data: cartItem });

    await updateCartItem('session-1', 'item-1', { priceAmount: '7.00' });

    expect(mockApi.patch).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cart-items/item-1',
      { priceAmount: '7.00' },
    );
  });

  it('removes an item by session and item id', async () => {
    mockApi.delete.mockResolvedValue({ data: undefined });

    await expect(
      removeCartItem('session-1', 'item-1'),
    ).resolves.toBeUndefined();
    expect(mockApi.delete).toHaveBeenCalledWith(
      '/api/shopping-sessions/session-1/cart-items/item-1',
    );
  });

  it('lets a failed removal reach the caller', async () => {
    mockApi.delete.mockRejectedValue(new Error('boom'));

    await expect(removeCartItem('session-1', 'item-1')).rejects.toThrow('boom');
  });
});
