import { fireEvent, render, screen } from '@testing-library/react-native';

import { LabelPrompt } from '@/components/ui/basket/LabelPrompt';

describe('LabelPrompt', () => {
  it('points an unknown code to the shelf label', async () => {
    const onReadLabel = jest.fn();

    await render(<LabelPrompt onReadLabel={onReadLabel} />);

    expect(screen.getByText('Não encontramos este produto.')).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Ler a etiqueta' }),
    );

    expect(onReadLabel).toHaveBeenCalled();
  });

  it('only says so where labels cannot be read', async () => {
    await render(<LabelPrompt />);

    expect(screen.getByText('Não encontramos este produto.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
