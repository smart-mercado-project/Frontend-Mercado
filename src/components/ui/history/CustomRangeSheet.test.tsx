import { fireEvent, render, screen } from '@testing-library/react-native';

import { CustomRangeSheet } from '@/components/ui/history/CustomRangeSheet';

const initialRange = {
  kind: 'custom' as const,
  from: '2026-11-05',
  to: '2026-11-10',
};

describe('CustomRangeSheet', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-12T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('blocks selecting dates after today', async () => {
    await render(
      <CustomRangeSheet
        initialRange={initialRange}
        onApply={jest.fn()}
        onClose={jest.fn()}
        visible
      />,
    );

    const futureDay = screen.getByRole('button', {
      name: 'Dia 13 de novembro de 2026',
    });
    expect(futureDay.props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(futureDay);
    expect(screen.getByLabelText('Fim: 10 de novembro')).toBeTruthy();
  });

  it('shows a validation message when the start date is after the end', async () => {
    await render(
      <CustomRangeSheet
        initialRange={initialRange}
        onApply={jest.fn()}
        onClose={jest.fn()}
        visible
      />,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: 'Início: 5 de novembro' }),
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Dia 11 de novembro de 2026' }),
    );

    expect(
      screen.getByText(
        'A data inicial deve ser anterior ou igual à data final.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Aplicar').props.accessibilityState.disabled,
    ).toBe(true);
  });

  it('blocks ranges that would create more than 60 buckets', async () => {
    await render(
      <CustomRangeSheet
        initialRange={{
          kind: 'custom',
          from: '2020-01-15',
          to: '2026-11-10',
        }}
        onApply={jest.fn()}
        onClose={jest.fn()}
        visible
      />,
    );

    expect(
      screen.getByText(
        'O período não pode ultrapassar 60 intervalos. Escolha datas mais próximas.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Aplicar').props.accessibilityState.disabled,
    ).toBe(true);
  });

  it('applies a valid custom range and closes the sheet', async () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    await render(
      <CustomRangeSheet
        initialRange={initialRange}
        onApply={onApply}
        onClose={onClose}
        visible
      />,
    );

    await fireEvent.press(screen.getByLabelText('Aplicar'));

    expect(onApply).toHaveBeenCalledWith(initialRange);
    expect(onClose).toHaveBeenCalled();
  });
});
