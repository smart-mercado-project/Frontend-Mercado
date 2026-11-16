import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EntryHeader } from '@/components/ui/basket/EntryHeader';

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 800 },
  insets: { top: 30, right: 0, bottom: 0, left: 0 },
};

describe('EntryHeader', () => {
  it('reaches up behind the status bar in its own colour', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <EntryHeader onBack={jest.fn()} subtitle="teste" />
      </SafeAreaProvider>,
    );

    expect(screen.getByTestId('entry-header')).toHaveStyle({
      paddingTop: 42,
      backgroundColor: '#2B0722',
    });
  });

  it('shows the subtitle only when given one', async () => {
    const { rerender } = await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <EntryHeader onBack={jest.fn()} subtitle="teste" />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('teste')).toBeTruthy();

    await rerender(
      <SafeAreaProvider initialMetrics={metrics}>
        <EntryHeader onBack={jest.fn()} />
      </SafeAreaProvider>,
    );

    expect(screen.queryByText('teste')).toBeNull();
    expect(screen.getByText('Adicionar produto')).toBeTruthy();
  });
});
