import { fireEvent, render, screen } from '@testing-library/react-native';

import { SectionHeader } from '@/components/ui/shared/SectionHeader';

describe('SectionHeader', () => {
  it('shows the title as a header', async () => {
    await render(<SectionHeader title="Minhas listas" />);

    expect(screen.getByRole('header', { name: 'Minhas listas' })).toBeTruthy();
  });

  it('shows the description only when given', async () => {
    const { rerender } = await render(<SectionHeader title="t" />);

    expect(screen.queryByText('detalhe')).toBeNull();

    await rerender(<SectionHeader description="detalhe" title="t" />);

    expect(screen.getByText('detalhe')).toBeTruthy();
  });

  it('runs the action when pressed', async () => {
    const onAction = jest.fn();
    await render(
      <SectionHeader actionLabel="Ver tudo" onAction={onAction} title="t" />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Ver tudo' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('shows no action without both label and handler', async () => {
    await render(<SectionHeader actionLabel="Ver tudo" title="t" />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
