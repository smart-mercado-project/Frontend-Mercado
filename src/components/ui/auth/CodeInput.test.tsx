import { fireEvent, render, screen } from '@testing-library/react-native';

import { CodeInput } from '@/components/ui/auth/CodeInput';

type Overrides = Partial<React.ComponentProps<typeof CodeInput>>;

async function renderInput(overrides: Overrides = {}) {
  const onChangeText = jest.fn();

  await render(
    <CodeInput
      label="Código de verificação"
      length={6}
      onChangeText={onChangeText}
      value=""
      {...overrides}
    />,
  );

  return { onChangeText };
}

/** The label sits on both the tappable boxes and the hidden field. */
const field = () =>
  screen
    .getAllByLabelText('Código de verificação')
    .find((node) => node.props.keyboardType === 'number-pad')!;

describe('CodeInput', () => {
  it('shows each typed digit in its own box', async () => {
    await renderInput({ value: '123' });

    for (const digit of ['1', '2', '3']) {
      expect(screen.getByText(digit)).toBeTruthy();
    }
  });

  it('limits the hidden field to the code length', async () => {
    await renderInput({ length: 4 });

    expect(field().props.maxLength).toBe(4);
  });

  it('keeps only digits when typing', async () => {
    const { onChangeText } = await renderInput();

    await fireEvent.changeText(field(), '12a 3-4');

    expect(onChangeText).toHaveBeenCalledWith('1234');
  });

  it('truncates a pasted code to the length', async () => {
    const { onChangeText } = await renderInput();

    await fireEvent.changeText(field(), '123456789');

    expect(onChangeText).toHaveBeenCalledWith('123456');
  });

  it('shows the error as an alert', async () => {
    await renderInput({ errorMessage: 'Código inválido.' });

    expect(screen.getByRole('alert')).toHaveTextContent('Código inválido.');
  });

  it('shows no alert without an error', async () => {
    await renderInput();

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('can be locked', async () => {
    await renderInput({ editable: false });

    expect(field().props.editable).toBe(false);
  });
});
