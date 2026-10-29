import { fireEvent, render, screen } from '@testing-library/react-native';

import { AuthCheckbox } from '@/components/ui/auth/AuthCheckbox';

jest.mock('@react-native-vector-icons/ionicons', () => ({
  __esModule: true,
  default: () => null,
}));

describe('AuthCheckbox', () => {
  it('exposes the checked state to assistive tech', async () => {
    const { rerender } = await render(
      <AuthCheckbox
        checked={false}
        label="Lembrar de mim"
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole('checkbox').props.accessibilityState).toEqual({
      checked: false,
    });

    await rerender(
      <AuthCheckbox checked label="Lembrar de mim" onChange={jest.fn()} />,
    );

    expect(screen.getByRole('checkbox').props.accessibilityState).toEqual({
      checked: true,
    });
  });

  it('asks to check when unchecked', async () => {
    const onChange = jest.fn();
    await render(
      <AuthCheckbox
        checked={false}
        label="Lembrar de mim"
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByText('Lembrar de mim'));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('asks to uncheck when checked', async () => {
    const onChange = jest.fn();
    await render(
      <AuthCheckbox checked label="Lembrar de mim" onChange={onChange} />,
    );

    await fireEvent.press(screen.getByRole('checkbox'));

    expect(onChange).toHaveBeenCalledWith(false);
  });
});
