import { act, renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import { useNotificationResponses } from './useNotificationResponses';

const mockReplace = jest.fn();
const mockNavigate = jest.fn();
let mockSegments: string[] = [];
let mockTap: ((response: Notifications.NotificationResponse) => void) | null =
  null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, navigate: mockNavigate }),
  useSegments: () => mockSegments,
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  useLastNotificationResponse: jest.fn(() => null),
  addNotificationResponseReceivedListener: jest.fn((listener) => {
    mockTap = listener;
    return { remove: jest.fn() };
  }),
}));

const mockLastResponse = jest.mocked(Notifications.useLastNotificationResponse);

function tapped(id: string, url: unknown) {
  return {
    notification: { request: { identifier: id, content: { data: { url } } } },
  } as unknown as Notifications.NotificationResponse;
}

describe('useNotificationResponses', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockNavigate.mockReset();
    mockLastResponse.mockReturnValue(null);
    mockSegments = ['(tabs)', 'home'];
    mockTap = null;
  });

  it('replaces the entry screen with the basket when a tap launched the app', async () => {
    mockSegments = [];
    mockLastResponse.mockReturnValue(tapped('launch', '/basket'));

    await renderHook(() => useNotificationResponses());

    expect(mockReplace).toHaveBeenCalledWith('/basket');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('opens only routes inside the app', async () => {
    await renderHook(() => useNotificationResponses());

    await act(() => mockTap!(tapped('external', '//example.com')));
    await act(() => mockTap!(tapped('internal', '/basket')));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/basket');
  });

  it('does not open the same notification twice', async () => {
    await renderHook(() => useNotificationResponses());

    await act(() => mockTap!(tapped('repeat', '/basket')));
    await act(() => mockTap!(tapped('repeat', '/basket')));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });
});
