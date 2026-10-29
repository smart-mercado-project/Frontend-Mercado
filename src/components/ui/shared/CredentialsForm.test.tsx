import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

import { CredentialsForm } from '@/components/ui/shared/CredentialsForm';

const email = () => screen.getByLabelText('Email address');
const password = () => screen.getByLabelText('Password');

describe('CredentialsForm', () => {
  it('submits the trimmed email and the password as typed', async () => {
    const onSubmit = jest.fn();
    await render(<CredentialsForm onSubmit={onSubmit} />);

    await fireEvent.changeText(email(), '  maria@email.com ');
    await fireEvent.changeText(password(), 'senha1234');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      email: 'maria@email.com',
      password: 'senha1234',
    });
  });

  it('uses the submit label it is given', async () => {
    await render(<CredentialsForm onSubmit={jest.fn()} submitLabel="Entrar" />);

    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
  });

  it('shows validation errors and does not submit an empty form', async () => {
    const onSubmit = jest.fn();
    await render(<CredentialsForm onSubmit={onSubmit} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Enter your email address.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a short password', async () => {
    const onSubmit = jest.fn();
    await render(<CredentialsForm onSubmit={onSubmit} />);

    await fireEvent.changeText(email(), 'maria@email.com');
    await fireEvent.changeText(password(), '1234567');
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(
      await screen.findByText('Password must be at least 8 characters.'),
    ).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('masks the password field', async () => {
    await render(<CredentialsForm onSubmit={jest.fn()} />);

    expect(password().props.secureTextEntry).toBe(true);
  });
});
