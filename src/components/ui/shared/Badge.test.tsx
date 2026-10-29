import { render, screen } from '@testing-library/react-native';

import { Badge } from '@/components/ui/shared/Badge';

describe('Badge', () => {
  it('shows its label', async () => {
    await render(<Badge label="Novo" />);

    expect(screen.getByText('Novo')).toBeTruthy();
  });

  it.each([
    'brand',
    'accent',
    'neutral',
    'success',
    'warning',
    'danger',
  ] as const)('renders the %s tone', async (tone) => {
    await render(<Badge label={tone} tone={tone} />);

    expect(screen.getByText(tone)).toBeTruthy();
  });

  it('forwards view props such as testID', async () => {
    await render(<Badge label="Novo" testID="badge" />);

    expect(screen.getByTestId('badge')).toBeTruthy();
  });
});
