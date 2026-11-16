import { act, renderHook } from '@testing-library/react-native';

import { comparisonStore, useComparison } from '@/stores/comparisonStore';

afterEach(() => comparisonStore.clear());

describe('comparisonStore', () => {
  it('hands a comparison from one screen to the next', async () => {
    const first = await renderHook(() => useComparison());

    await act(() =>
      comparisonStore.dispatch({ type: 'start', sessionId: 'session-1' }),
    );
    await first.unmount();

    const second = await renderHook(() => useComparison());

    expect(second.result.current?.sessionId).toBe('session-1');
  });

  it('tells every screen when it ends', async () => {
    comparisonStore.dispatch({ type: 'start', sessionId: 'session-1' });

    const { result } = await renderHook(() => useComparison());

    await act(() => comparisonStore.clear());

    expect(result.current).toBeNull();
  });

  it('hands out a new id each time', () => {
    expect(comparisonStore.nextId()).not.toBe(comparisonStore.nextId());
  });
});
