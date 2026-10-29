import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/ui/shared/BottomSheet';

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type Props = Partial<React.ComponentProps<typeof BottomSheet>>;

async function renderSheet(props: Props = {}) {
  const onClose = jest.fn();

  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <BottomSheet onClose={onClose} title="Definir teto" visible {...props}>
        <Text>conteúdo do painel</Text>
      </BottomSheet>
    </SafeAreaProvider>,
  );

  return { onClose };
}

describe('BottomSheet', () => {
  it('renders nothing while hidden', async () => {
    await renderSheet({ visible: false });

    expect(screen.queryByText('Definir teto')).toBeNull();
    expect(screen.queryByText('conteúdo do painel')).toBeNull();
  });

  it('shows the title as a header, the description and the children', async () => {
    await renderSheet({ description: 'Escolha um valor.' });

    expect(screen.getByRole('header', { name: 'Definir teto' })).toBeTruthy();
    expect(screen.getByText('Escolha um valor.')).toBeTruthy();
    expect(screen.getByText('conteúdo do painel')).toBeTruthy();
  });

  it('renders the footer when given', async () => {
    await renderSheet({ footer: <Text>rodapé</Text> });

    expect(screen.getByText('rodapé')).toBeTruthy();
  });

  it('closes from the Close button', async () => {
    const { onClose } = await renderSheet();

    await fireEvent.press(screen.getByLabelText('Close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is pressed', async () => {
    const { onClose } = await renderSheet();

    await fireEvent.press(screen.getByLabelText('Close panel'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers no way to dismiss when it is not dismissible', async () => {
    await renderSheet({ dismissible: false });

    expect(screen.queryByLabelText('Close')).toBeNull();
    expect(screen.queryByLabelText('Close panel')).toBeNull();
    expect(screen.getByText('conteúdo do painel')).toBeTruthy();
  });

  it('forwards view props such as testID to the sheet', async () => {
    await renderSheet({ testID: 'sheet' });

    expect(screen.getByTestId('sheet')).toBeTruthy();
  });
});
