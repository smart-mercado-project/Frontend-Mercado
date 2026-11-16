import { act, renderHook } from '@testing-library/react-native';

import { SYNCED_NOTICE_MS, useOfflineStatus } from '@/hooks/useOfflineStatus';
import type { OfflineStatus } from '@/services/offline/offlineRuntime';
import { subscribeToOfflineStatus } from '@/services/offline/shoppingRepository';

jest.mock('@/services/offline/shoppingRepository', () => ({
  subscribeToOfflineStatus: jest.fn(),
}));

const mockedSubscribe = jest.mocked(subscribeToOfflineStatus);

function status(overrides: Partial<OfflineStatus> = {}): OfflineStatus {
  return {
    connectivity: 'online',
    pending: 0,
    notSynced: 0,
    syncing: false,
    ...overrides,
  };
}

async function setup(onQueueChange?: () => void) {
  let emit: (value: OfflineStatus) => void = () => undefined;
  const unsubscribe = jest.fn();

  mockedSubscribe.mockImplementation((listener) => {
    emit = listener;

    return unsubscribe;
  });

  const hook = await renderHook(() => useOfflineStatus(onQueueChange));

  return {
    hook,
    unsubscribe,
    emit: async (value: OfflineStatus) => {
      await act(async () => emit(value));
    },
  };
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useOfflineStatus', () => {
  it('has nothing to say before the first report', async () => {
    const { hook } = await setup();

    expect(hook.result.current).toEqual({ status: null, justSynced: false });
  });

  it('says the queue drained only after it had something in it', async () => {
    const { hook, emit } = await setup();

    await emit(status());
    expect(hook.result.current.justSynced).toBe(false);

    await emit(status({ pending: 2 }));
    await emit(status());
    expect(hook.result.current.justSynced).toBe(true);

    await act(async () => jest.advanceTimersByTime(SYNCED_NOTICE_MS));
    expect(hook.result.current.justSynced).toBe(false);
  });

  it('does not call it synced when the queue was cleared offline', async () => {
    const { hook, emit } = await setup();

    await emit(status({ pending: 1 }));
    await emit(status({ connectivity: 'offline' }));

    expect(hook.result.current.justSynced).toBe(false);
  });

  it('tells the screen when the queue moves, not on every report', async () => {
    const onQueueChange = jest.fn();
    const { emit } = await setup(onQueueChange);

    await emit(status({ pending: 1 }));
    await emit(status({ pending: 1, connectivity: 'offline' }));
    expect(onQueueChange).not.toHaveBeenCalled();

    await emit(status());
    expect(onQueueChange).toHaveBeenCalledTimes(1);
  });

  it('stops listening when the screen goes away', async () => {
    const { hook, unsubscribe } = await setup();

    await hook.unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
