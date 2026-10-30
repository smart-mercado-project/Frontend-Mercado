import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import {
  MercadoTabBar,
  type MercadoTabBarProps,
} from '@/components/ui/navigation/MercadoTabBar';
import { useActiveSession } from '@/services/domains/homeQueries';

const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));

jest.mock('@/services/domains/homeQueries', () => ({
  useActiveSession: jest.fn(),
}));

const mockUseActiveSession = jest.mocked(useActiveSession);

/** What the bar reads of the open purchase: undefined while unknown. */
const activeSession = (data: { id: string } | null | undefined) =>
  mockUseActiveSession.mockReturnValue({ data } as unknown as ReturnType<
    typeof useActiveSession
  >);

const navigateToTab = jest.fn();

function state(current: 'home' | 'settings'): MercadoTabBarProps['state'] {
  const routes = [
    { key: 'home-1', name: 'home' },
    { key: 'settings-1', name: 'settings' },
  ];

  return { index: routes.findIndex((r) => r.name === current), routes };
}

/** The bar reads the safe area, which no provider supplies under test. */
const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const renderBar = (current: 'home' | 'settings' = 'home') =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MercadoTabBar navigateToTab={navigateToTab} state={state(current)} />
    </SafeAreaProvider>,
  );

describe('MercadoTabBar', () => {
  beforeEach(() => {
    navigateToTab.mockClear();
    mockNavigate.mockClear();
    activeSession({ id: 'session-1' });
  });

  it('shows the prototype’s three slots', async () => {
    await renderBar();

    expect(screen.getByLabelText('Início')).toBeTruthy();
    expect(screen.getByLabelText('Compra')).toBeTruthy();
    expect(screen.getByLabelText('Perfil')).toBeTruthy();
  });

  it('moves between tabs through the navigator', async () => {
    await renderBar();

    await fireEvent.press(screen.getByLabelText('Perfil'));

    expect(navigateToTab).toHaveBeenCalledWith('settings-1');
  });

  it('opens the trip from the raised middle button', async () => {
    await renderBar();

    await fireEvent.press(screen.getByLabelText('Compra'));

    // The purchase is not a tab, so it leaves the group entirely.
    expect(mockNavigate).toHaveBeenCalledWith('/basket');
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('plans a purchase on Home when there is none to resume', async () => {
    activeSession(null);
    await renderBar();

    await fireEvent.press(screen.getByLabelText('Compra'));

    expect(mockNavigate).toHaveBeenCalledWith({
      pathname: '/home',
      params: { start: expect.any(String) },
    });
  });

  it('opens the cart while it does not yet know', async () => {
    activeSession(undefined);
    await renderBar();

    await fireEvent.press(screen.getByLabelText('Compra'));

    expect(mockNavigate).toHaveBeenCalledWith('/basket');
  });

  it('marks the tab the navigator is on', async () => {
    await renderBar('settings');

    expect(
      screen.getByLabelText('Perfil').props.accessibilityState.selected,
    ).toBe(true);
    expect(
      screen.getByLabelText('Início').props.accessibilityState.selected,
    ).toBe(false);
  });
});
