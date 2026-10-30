import { render } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { FocusedStatusBar } from '@/components/ui/shared/FocusedStatusBar';

// The suite replaces this component everywhere else; here it is the subject.
jest.unmock('@/components/ui/shared/FocusedStatusBar');

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));
jest.mock('expo-status-bar', () => ({ StatusBar: jest.fn(() => null) }));

const mockUseIsFocused = jest.mocked(useIsFocused);
const mockStatusBar = jest.mocked(StatusBar);

beforeEach(() => jest.clearAllMocks());

describe('FocusedStatusBar', () => {
  it('sets the icons while its screen is on top', async () => {
    mockUseIsFocused.mockReturnValue(true);

    await render(<FocusedStatusBar style="light" />);

    expect(mockStatusBar).toHaveBeenCalledWith(
      expect.objectContaining({ style: 'light' }),
      undefined,
    );
  });

  it('leaves them to the screen on top once another covers it', async () => {
    mockUseIsFocused.mockReturnValue(false);

    await render(<FocusedStatusBar style="light" />);

    expect(mockStatusBar).not.toHaveBeenCalled();
  });
});
