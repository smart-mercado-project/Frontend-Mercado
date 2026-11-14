import { fireEvent, render, screen } from '@testing-library/react-native';

import { LegalConsentField } from '@/components/ui/signup/LegalConsentField';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const consent = () =>
  screen.getByLabelText(
    'Li e aceito os termos de uso e a política de privacidade',
  );

describe('LegalConsentField', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reports whether it is accepted, for whoever is listening', async () => {
    await render(<LegalConsentField checked onChange={jest.fn()} />);

    expect(consent().props.accessibilityState).toMatchObject({ checked: true });
  });

  it('accepts and withdraws on the box', async () => {
    const onChange = jest.fn();

    await render(<LegalConsentField checked={false} onChange={onChange} />);
    await fireEvent.press(consent());

    expect(onChange).toHaveBeenCalledWith(true);
  });

  /**
   * An acceptance whose links agree for you instead of showing the text is
   * not an informed one, so the words and the box are separate targets.
   */
  it('opens the documents instead of accepting them', async () => {
    const onChange = jest.fn();

    await render(<LegalConsentField checked={false} onChange={onChange} />);

    await fireEvent.press(screen.getByText('Termos de Uso'));
    expect(mockPush).toHaveBeenCalledWith('/legal/terms');

    await fireEvent.press(screen.getByText('Política de Privacidade'));
    expect(mockPush).toHaveBeenCalledWith('/legal/privacy');

    expect(onChange).not.toHaveBeenCalled();
  });

  it('says what is missing when the form was submitted without it', async () => {
    await render(
      <LegalConsentField
        checked={false}
        errorMessage="Aceite os termos de uso e a política de privacidade."
        onChange={jest.fn()}
      />,
    );

    expect(
      screen.getByText('Aceite os termos de uso e a política de privacidade.'),
    ).toBeTruthy();
  });
});
