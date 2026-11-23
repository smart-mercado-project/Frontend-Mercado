import { fireEvent, render, screen } from '@testing-library/react-native';

import { RangeSelector } from '@/components/ui/history/RangeSelector';
import type { HistoryRange } from '@/utils/history/range';

describe('RangeSelector', () => {
  it('marks a selected preset and notifies when another preset is chosen', async () => {
    const onChange = jest.fn();
    await render(
      <RangeSelector
        onChange={onChange}
        onOpenCustom={jest.fn()}
        range={{ kind: 'preset', preset: '30D' }}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Últimos 30 dias' }).props
        .accessibilityState,
    ).toEqual({ selected: true });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Últimos 7 dias' }),
    );

    expect(onChange).toHaveBeenCalledWith({ kind: 'preset', preset: '7D' });
  });

  it('shows the formatted custom range on its selected chip', async () => {
    const range: HistoryRange = {
      kind: 'custom',
      from: '2026-08-12',
      to: '2026-11-10',
    };
    const onOpenCustom = jest.fn();
    await render(
      <RangeSelector
        onChange={jest.fn()}
        onOpenCustom={onOpenCustom}
        range={range}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Personalizado: 12/ago – 10/nov',
      }),
    ).toBeTruthy();
    expect(screen.getByText('12/ago – 10/nov')).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Personalizado: 12/ago – 10/nov',
      }),
    );
    expect(onOpenCustom).toHaveBeenCalled();
  });
});
