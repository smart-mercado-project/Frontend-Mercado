import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';

import {
  UnitPicker,
  type UnitPickerHandle,
} from '@/components/ui/basket/UnitPicker';
import type { MeasurementUnit } from '@/services/domains/referenceData';

const UNITS: MeasurementUnit[] = [
  { code: 'G', symbol: 'g', dimension: 'MASS' },
  { code: 'KG', symbol: 'kg', dimension: 'MASS' },
];

async function renderPicker(
  props: Partial<React.ComponentProps<typeof UnitPicker>> = {},
) {
  const onChange = jest.fn();

  await render(
    <UnitPicker
      label="Unidade do conteúdo"
      onChange={onChange}
      units={UNITS}
      value=""
      {...props}
    />,
  );

  return { onChange };
}

describe('UnitPicker', () => {
  it('reads as something to choose while empty', async () => {
    await renderPicker({ title: 'Unidade' });

    expect(screen.getByText('Escolher')).toBeTruthy();
    // Printed for the eye; the button already says it to a screen reader.
    expect(
      screen.getByText('Unidade', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(screen.queryByText('Unidade')).toBeNull();
    expect(
      screen.getByLabelText('Unidade do conteúdo: não selecionada'),
    ).toBeTruthy();
  });

  it('shows the symbol of the chosen unit', async () => {
    await renderPicker({ value: 'KG' });

    expect(screen.getByText('kg')).toBeTruthy();
    expect(screen.queryByText('Escolher')).toBeNull();
  });

  it('says what is wrong under the control', async () => {
    await renderPicker({ errorMessage: 'Escolha a unidade.' });

    expect(screen.getByText('Escolha a unidade.')).toBeTruthy();
  });

  it('chooses a unit from its list', async () => {
    const { onChange } = await renderPicker();

    await fireEvent.press(
      screen.getByLabelText('Unidade do conteúdo: não selecionada'),
    );
    await fireEvent.press(screen.getByText('Quilos'));

    expect(onChange).toHaveBeenCalledWith('KG');
  });

  it('opens its list when a form focuses it', async () => {
    const ref = createRef<UnitPickerHandle>();

    await renderPicker({ ref });

    expect(screen.queryByText('Quilos')).toBeNull();

    await act(() => ref.current?.focus());

    expect(screen.getByText('Quilos')).toBeTruthy();
  });
});
