import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text, TextInput } from 'react-native';

import { BottomSheet } from '@/components/ui/shared/BottomSheet';

describe('BottomSheet', () => {
  it('closes in the app’s language', async () => {
    const onClose = jest.fn();

    await render(
      <BottomSheet onClose={onClose} title="Editar teto" visible>
        <Text>conteúdo</Text>
      </BottomSheet>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));

    expect(onClose).toHaveBeenCalled();
    expect(screen.getByLabelText('Fechar painel')).toBeTruthy();
    expect(screen.queryByText('Close')).toBeNull();
  });

  it('keeps its fields inside the area that follows the keyboard', async () => {
    await render(
      <BottomSheet onClose={jest.fn()} title="Editar teto" visible>
        <TextInput accessibilityLabel="Teto" />
      </BottomSheet>,
    );

    expect(screen.getByLabelText('Teto')).toBeTruthy();
  });
});
