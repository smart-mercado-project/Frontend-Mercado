import { fireEvent, render, screen } from '@testing-library/react-native';

import { AuthModeSwitch } from '@/components/ui/auth/AuthModeSwitch';

describe('AuthModeSwitch', () => {
  it('shows the prompt in upper case', async () => {
    await render(
      <AuthModeSwitch
        mode="login"
        onChange={jest.fn()}
        prompt="Não tem conta?"
      />,
    );

    expect(screen.getByText('NÃO TEM CONTA?')).toBeTruthy();
  });

  it('marks only the current mode as selected', async () => {
    await render(
      <AuthModeSwitch mode="register" onChange={jest.fn()} prompt="p" />,
    );

    expect(
      screen.getByRole('tab', { name: 'Criar conta' }).props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByRole('tab', { name: 'Entrar' }).props.accessibilityState,
    ).toEqual({ selected: false });
  });

  it('reports the other mode when it is pressed', async () => {
    const onChange = jest.fn();
    await render(
      <AuthModeSwitch mode="login" onChange={onChange} prompt="p" />,
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'Criar conta' }));

    expect(onChange).toHaveBeenCalledWith('register');
  });

  it('does nothing when the current mode is pressed', async () => {
    const onChange = jest.fn();
    await render(
      <AuthModeSwitch mode="login" onChange={onChange} prompt="p" />,
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'Entrar' }));

    expect(onChange).not.toHaveBeenCalled();
  });
});
