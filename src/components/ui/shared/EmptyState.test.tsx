import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { EmptyState } from '@/components/ui/shared/EmptyState';

describe('EmptyState', () => {
  it('shows the title as a header and the description', async () => {
    await render(
      <EmptyState
        description="Adicione seu primeiro item."
        title="Cesta vazia"
      />,
    );

    expect(screen.getByRole('header', { name: 'Cesta vazia' })).toBeTruthy();
    expect(screen.getByText('Adicione seu primeiro item.')).toBeTruthy();
  });

  it('offers the action and runs it when pressed', async () => {
    const onAction = jest.fn();
    await render(
      <EmptyState
        actionLabel="Adicionar"
        description="d"
        onAction={onAction}
        title="t"
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('hides the action when the handler is missing', async () => {
    await render(
      <EmptyState actionLabel="Adicionar" description="d" title="t" />,
    );

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('hides the action when the label is missing', async () => {
    await render(<EmptyState description="d" onAction={jest.fn()} title="t" />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the icon when given', async () => {
    await render(
      <EmptyState description="d" icon={<Text>ícone</Text>} title="t" />,
    );

    expect(screen.getByText('ícone')).toBeTruthy();
  });
});
