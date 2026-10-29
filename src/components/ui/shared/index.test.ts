import * as shared from '@/components/ui/shared';

const exported: Record<string, unknown> = { ...shared };

describe('shared components barrel', () => {
  it.each([
    'Badge',
    'BottomSheet',
    'BudgetProgress',
    'Button',
    'Card',
    'CredentialsForm',
    'EmptyState',
    'SectionHeader',
    'TextInputField',
  ] as const)('exports %s', (name) => {
    expect(typeof exported[name]).toBe('function');
  });
});
