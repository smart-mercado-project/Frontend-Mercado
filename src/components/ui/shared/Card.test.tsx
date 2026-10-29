import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Card } from '@/components/ui/shared/Card';

describe('Card', () => {
  it('renders its children', async () => {
    await render(
      <Card>
        <Text>conteúdo</Text>
      </Card>,
    );

    expect(screen.getByText('conteúdo')).toBeTruthy();
  });

  it('is not a button without onPress', async () => {
    await render(
      <Card>
        <Text>conteúdo</Text>
      </Card>,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('becomes a pressable button with onPress', async () => {
    const onPress = jest.fn();
    await render(
      <Card onPress={onPress}>
        <Text>conteúdo</Text>
      </Card>,
    );

    await fireEvent.press(screen.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(['default', 'muted', 'brand'] as const)(
    'renders the %s variant',
    async (variant) => {
      await render(
        <Card variant={variant}>
          <Text>{variant}</Text>
        </Card>,
      );

      expect(screen.getByText(variant)).toBeTruthy();
    },
  );
});
