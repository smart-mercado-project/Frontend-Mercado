import * as shared from '@/components/ui/shared';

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
    expect(typeof shared[name]).toBe('function');
  });
});
