import { render, screen } from '@testing-library/react-native';

import {
  RECOVERY_STEPS,
  RecoveryStepper,
} from '@/components/ui/auth/RecoveryStepper';

jest.mock('@react-native-vector-icons/ionicons', () => ({
  __esModule: true,
  default: () => null,
}));

describe('RecoveryStepper', () => {
  it('has the three recovery steps in order', () => {
    expect(RECOVERY_STEPS).toEqual(['E-MAIL', 'CÓDIGO', 'NOVA SENHA']);
  });

  it.each([
    [1, 'Etapa 1 de 3: E-MAIL'],
    [2, 'Etapa 2 de 3: CÓDIGO'],
    [3, 'Etapa 3 de 3: NOVA SENHA'],
  ])('announces step %i as %p', async (currentStep, label) => {
    await render(<RecoveryStepper currentStep={currentStep} />);

    // A View só é "acessível" para getByRole se tiver accessible=true, então
    // a busca é pelo rótulo e o papel é conferido à parte.
    const stepper = screen.getByLabelText(label);

    expect(stepper.props.accessibilityRole).toBe('progressbar');
  });

  it('shows every step label', async () => {
    await render(<RecoveryStepper currentStep={2} />);

    for (const label of RECOVERY_STEPS) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });
});
