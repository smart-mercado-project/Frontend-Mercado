import { fireEvent, render, screen } from '@testing-library/react-native';

import { LabelReadingPanel } from '@/components/ui/basket/LabelReadingPanel';
import type { LabelReading } from '@/services/domains/labelReading';

const base: LabelReading = {
  kind: 'SHELF_LABEL',
  interpreter: 'LLM',
  interpreterVersion: 'llm-label-1@gemini/model',
  confidence: 'HIGH',
  prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
  unitPrice: { amount: '27.80', unit: 'KG' },
  priceConsistency: 'MATCHES',
  warnings: [],
};

const renderPanel = async (reading: Partial<LabelReading>, price = '13,90') => {
  const onSelectPrice = jest.fn();

  await render(
    <LabelReadingPanel
      onSelectPrice={onSelectPrice}
      price={price}
      reading={{ ...base, ...reading }}
    />,
  );

  return { onSelectPrice };
};

describe('LabelReadingPanel', () => {
  it('says a confident price came from the label and matches the contents', async () => {
    await renderPanel({});

    expect(screen.getByText('Preço lido da etiqueta.')).toBeTruthy();
    expect(
      screen.getByText(/R\$\s27,80\/kg na etiqueta, confere/),
    ).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('asks to check a MEDIUM reading', async () => {
    await renderPanel({ confidence: 'MEDIUM', priceConsistency: 'UNKNOWN' });

    expect(screen.getByText('Confira o preço lido.')).toBeTruthy();
  });

  it('says the reading was made offline', async () => {
    await renderPanel({ interpreter: 'LOCAL', confidence: 'MEDIUM' });

    expect(screen.getByText('Sem conexão: confira o preço.')).toBeTruthy();
  });

  it('offers every price as a chip and fills the field with the tapped one', async () => {
    const { onSelectPrice } = await renderPanel(
      {
        confidence: 'LOW',
        prices: [
          { amount: '15.90', type: 'REGULAR', selected: false },
          { amount: '13.90', type: 'PROMOTIONAL', selected: false },
          { amount: '12.49', type: 'MEMBER', selected: false },
        ],
      },
      '',
    );

    expect(screen.getByText('Escolha o preço da etiqueta.')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);

    await fireEvent.press(screen.getByLabelText(/Promoção R\$\s13,90/));

    expect(onSelectPrice).toHaveBeenCalledWith('13.90');
  });

  it('marks the chip that matches the field as chosen', async () => {
    await renderPanel({
      prices: [
        { amount: '15.90', type: 'REGULAR', selected: false },
        { amount: '13.90', type: 'PROMOTIONAL', selected: true },
      ],
    });

    expect(
      screen.getByLabelText(/Promoção R\$\s13,90/).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      screen.getByLabelText(/Normal R\$\s15,90/).props.accessibilityState,
    ).toMatchObject({ selected: false });
  });

  it('explains the warnings that change what to confirm', async () => {
    await renderPanel({
      priceConsistency: 'MISMATCH',
      warnings: ['PRICE_INCONSISTENT', 'MULTIBUY_NOT_APPLIED'],
    });

    expect(screen.getByText(/não bate com o conteúdo/)).toBeTruthy();
    expect(screen.getByText(/leve\/pague não aplicada/)).toBeTruthy();
  });
});
