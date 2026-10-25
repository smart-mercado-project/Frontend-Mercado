import { router } from 'expo-router';

import { goBack } from '@/utils/navigation/goBack';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(), replace: jest.fn() },
}));

const mockRouter = jest.mocked(router);

describe('goBack', () => {
  beforeEach(() => jest.clearAllMocks());

  it('walks the stack back when there is a stack to walk', () => {
    mockRouter.canGoBack.mockReturnValue(true);

    goBack('/home');

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  /**
   * Signing in replaces the stack, so the cart can be the only screen there.
   * Asking the navigator to go back throws, and on web the browser answers
   * with the login screen the shopper just left.
   */
  it('goes where back means when there is no history at all', () => {
    mockRouter.canGoBack.mockReturnValue(false);

    goBack('/home');

    expect(mockRouter.replace).toHaveBeenCalledWith('/home');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
