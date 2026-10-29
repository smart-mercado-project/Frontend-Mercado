import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Button } from '@/components/ui/shared/Button';

describe('Button', () => {
  it('shows its title and uses it as the accessible name', async () => {
    await render(<Button onPress={jest.fn()} title="Salvar" />);

    expect(screen.getByText('Salvar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy();
  });

  it('prefers an explicit accessibility label', async () => {
    await render(
      <Button
        accessibilityLabel="Salvar lista"
        onPress={jest.fn()}
        title="Salvar"
      />,
    );

    expect(screen.getByLabelText('Salvar lista')).toBeTruthy();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button onPress={onPress} title="Salvar" />);

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores presses while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button disabled onPress={onPress} title="Salvar" />);

    await fireEvent.press(screen.getByText('Salvar'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Salvar').props.accessibilityState).toEqual({
      disabled: true,
      busy: false,
    });
  });

  it('shows a spinner instead of the title and blocks presses while loading', async () => {
    const onPress = jest.fn();
    await render(<Button loading onPress={onPress} title="Salvar" />);

    expect(screen.queryByText('Salvar')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Salvar'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Salvar').props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
  });

  it('renders leading content before the title', async () => {
    await render(
      <Button
        leading={<Text>antes</Text>}
        onPress={jest.fn()}
        title="Salvar"
      />,
    );

    expect(screen.getByText('antes')).toBeTruthy();
    expect(screen.getByText('Salvar')).toBeTruthy();
  });
});
