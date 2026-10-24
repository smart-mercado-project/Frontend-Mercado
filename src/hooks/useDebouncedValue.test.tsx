import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { ReactElement } from 'react';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';

function DebouncedValue({ value }: { value: string }): ReactElement {
  return <Text>{useDebouncedValue(value, 300)}</Text>;
}

describe('useDebouncedValue', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('updates only after the delay', async () => {
    const view = await render(<DebouncedValue value="initial" />);

    await view.rerender(<DebouncedValue value="updated" />);

    expect(screen.getByText('initial')).toBeTruthy();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(299);
    });
    expect(screen.getByText('initial')).toBeTruthy();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText('updated')).toBeTruthy();
  });
});
