import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextInputField } from '@/components/ui/shared/TextInputField';

describe('TextInputField', () => {
  it('shows the label and uses it as the accessible name', async () => {
    await render(
      <TextInputField label="E-mail" onChangeText={jest.fn()} value="" />,
    );

    expect(screen.getByText('E-mail')).toBeTruthy();
    expect(screen.getByLabelText('E-mail')).toBeTruthy();
  });

  it('forwards typing to onChangeText', async () => {
    const onChangeText = jest.fn();
    await render(
      <TextInputField label="E-mail" onChangeText={onChangeText} value="" />,
    );

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'a@b.com');

    expect(onChangeText).toHaveBeenCalledWith('a@b.com');
  });

  it('shows the error as an alert and hides the helper text', async () => {
    await render(
      <TextInputField
        errorMessage="Informe seu e-mail."
        helperText="Use o e-mail cadastrado."
        label="E-mail"
        value=""
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Informe seu e-mail.');
    expect(screen.queryByText('Use o e-mail cadastrado.')).toBeNull();
    expect(screen.getByLabelText('E-mail').props.accessibilityHint).toBe(
      'Informe seu e-mail.',
    );
  });

  it('shows the helper text when there is no error', async () => {
    await render(
      <TextInputField
        helperText="Use o e-mail cadastrado."
        label="E-mail"
        value=""
      />,
    );

    expect(screen.getByText('Use o e-mail cadastrado.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('still calls the focus and blur handlers it was given', async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    await render(
      <TextInputField
        label="E-mail"
        onBlur={onBlur}
        onFocus={onFocus}
        value=""
      />,
    );
    const input = screen.getByLabelText('E-mail');

    await fireEvent(input, 'focus');
    await fireEvent(input, 'blur');

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
