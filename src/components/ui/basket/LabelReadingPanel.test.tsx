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
  it('says nothing about a confident price: it is already in the field', async () => {
    await renderPanel({});

    expect(screen.toJSON()).toBeNull();
  });

  it('asks to check a MEDIUM reading', async () => {
    await renderPanel({ confidence: 'MEDIUM', priceConsistency: 'UNKNOWN' });

    expect(screen.getByText('Confira o preço.')).toBeTruthy();
  });

  it.each([
    ['network', 'Sem internet: confira o preço.'],
    ['timeout', 'A leitura demorou: confira o preço.'],
    ['unavailable', 'A leitura falhou: confira o preço.'],
  ] as const)(
    'says why the device read it after a %s failure',
    async (localReason, advice) => {
      await renderPanel({
        interpreter: 'LOCAL',
        confidence: 'MEDIUM',
        localReason,
      });

      expect(screen.getByText(advice)).toBeTruthy();
    },
  );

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

    expect(screen.getByText('Qual destes é o preço?')).toBeTruthy();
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

    expect(screen.getByText(/não corresponde ao da embalagem/)).toBeTruthy();
    expect(screen.getByText(/Leve X pague Y vale no caixa/)).toBeTruthy();
  });
});
