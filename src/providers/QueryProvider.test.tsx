import {
  focusManager,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import { AppState, Platform, Text, type AppStateStatus } from 'react-native';

import { QueryProvider } from '@/providers/QueryProvider';

function captureAppStateListener() {
  const remove = jest.fn();
  let listener: ((status: AppStateStatus) => void) | undefined;

  const spy = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_type, handler) => {
      listener = handler as (status: AppStateStatus) => void;

      return { remove };
    });

  return { spy, remove, emit: (status: AppStateStatus) => listener?.(status) };
}

afterEach(() => {
  jest.restoreAllMocks();
  focusManager.setFocused(undefined);
});

describe('QueryProvider', () => {
  it('renders its children', async () => {
    await render(
      <QueryProvider>
        <Text>filho</Text>
      </QueryProvider>,
    );

    expect(screen.getByText('filho')).toBeTruthy();
  });

  it('gives descendants a QueryClient and keeps the same one on re-render', async () => {
    const seen: QueryClient[] = [];

    function Probe() {
      seen.push(useQueryClient());

      return <Text>sonda</Text>;
    }

    const { rerender } = await render(
      <QueryProvider>
        <Probe />
      </QueryProvider>,
    );

    await rerender(
      <QueryProvider>
        <Probe />
      </QueryProvider>,
    );

    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen).size).toBe(1);
  });

  it('follows the app state to decide when queries are focused', async () => {
    const { spy, emit } = captureAppStateListener();

    await render(
      <QueryProvider>
        <Text>filho</Text>
      </QueryProvider>,
    );

    expect(spy).toHaveBeenCalledWith('change', expect.any(Function));

    emit('background');
    expect(focusManager.isFocused()).toBe(false);

    emit('active');
    expect(focusManager.isFocused()).toBe(true);
  });

  it('stops listening to the app state when unmounted', async () => {
    const { remove } = captureAppStateListener();

    const { unmount } = await render(
      <QueryProvider>
        <Text>filho</Text>
      </QueryProvider>,
    );

    expect(remove).not.toHaveBeenCalled();

    await unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('does not listen to the app state on web', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(Platform.OS).toBe('web');

    const { spy } = captureAppStateListener();
    spy.mockClear();

    await render(
      <QueryProvider>
        <Text>filho</Text>
      </QueryProvider>,
    );

    expect(spy).not.toHaveBeenCalled();
  });
});
