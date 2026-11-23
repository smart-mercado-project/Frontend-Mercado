import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { SessionGate } from '@/providers/SessionGate';
import { restoreSession } from '@/services/domains/auth/auth.service';
import { startPushRegistration } from '@/services/domains/notifications/pushRegistration';
import { hasAccessToken } from '@/services/http/api';

const mockReplace = jest.fn();
let mockSegments: string[] = [];

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments,
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/services/domains/auth/auth.service', () => ({
  restoreSession: jest.fn(() => Promise.resolve(false)),
}));

jest.mock('@/services/domains/notifications/pushRegistration', () => ({
  startPushRegistration: jest.fn(),
  stopPushRegistration: jest.fn(),
}));

jest.mock('@/services/http/api', () => ({
  hasAccessToken: jest.fn(() => false),
}));

const mockRestore = jest.mocked(restoreSession);
const mockHasToken = jest.mocked(hasAccessToken);
const mockStartPush = jest.mocked(startPushRegistration);

async function renderGate(at: string[]) {
  mockSegments = at;

  await render(
    <SessionGate>
      <Text>conteúdo protegido</Text>
    </SessionGate>,
  );
}

describe('SessionGate', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockRestore.mockClear().mockResolvedValue(false);
    mockHasToken.mockClear().mockReturnValue(false);
    mockStartPush.mockClear();
  });

  it('restores the session before deciding anything', async () => {
    await renderGate([]);

    expect(mockRestore).toHaveBeenCalledTimes(1);
  });

  it.each([['(tabs)', 'home'], ['basket'], ['lists']])(
    'sends a visitor without a session away from /%s',
    async (...at) => {
      await renderGate(at);

      expect(mockReplace).toHaveBeenCalledWith('/login');
    },
  );

  it('leaves a signed-in shopper where they are', async () => {
    mockRestore.mockResolvedValue(true);
    mockHasToken.mockReturnValue(true);

    await renderGate(['(tabs)', 'home']);

    expect(mockReplace).not.toHaveBeenCalled();
    expect(screen.getByText('conteúdo protegido')).toBeTruthy();
    expect(mockStartPush).toHaveBeenCalledTimes(1);
  });

  /**
   * The policy and the terms are read from sign-up, before any account
   * exists. Bouncing that visitor to the login screen would ask them to
   * accept what they were not allowed to read.
   */
  it.each([
    [[]],
    [['login']],
    [['(auth)', 'sign-up']],
    [['legal', 'privacy']],
    [['legal', 'terms']],
  ])('never redirects away from the public route %j', async (at) => {
    await renderGate(at);

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
