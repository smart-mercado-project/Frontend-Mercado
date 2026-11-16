import { fireEvent, render, screen } from '@testing-library/react-native';

import CompletedScreen from '@/app/basket/completed';

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => {
  const { Text: MockText } =
    jest.requireActual<typeof import('react-native')>('react-native');

  return {
    Redirect: ({ href }: { href: string }) => (
      <MockText>{`redirect:${href}`}</MockText>
    ),
    Stack: { Screen: () => null },
    useLocalSearchParams: () => mockParams,
    useRouter: () => ({ push: mockPush, replace: mockReplace }),
  };
});

describe('CompletedScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockPush.mockClear();
    mockParams = {
      purchaseId: 'purchase-1',
      totalAmount: '85.44',
      budgetAmount: '300.00',
      remainingAmount: '214.56',
      lineCount: '9',
    };
  });

  it('shows the purchase it was handed', async () => {
    await render(<CompletedScreen />);

    expect(screen.getByText('Compra registrada')).toBeTruthy();
    expect(screen.getByText(/85,44$/)).toBeTruthy();
    expect(screen.getByText('Sobrou do teto')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
  });

  it('reads a negative balance as a passed ceiling', async () => {
    mockParams = {
      ...mockParams,
      totalAmount: '340.00',
      remainingAmount: '-40.00',
    };
    await render(<CompletedScreen />);

    expect(screen.getByText('Passou do teto')).toBeTruthy();
  });

  it('hides the ceiling rows when the trip had none', async () => {
    mockParams = {
      purchaseId: 'purchase-1',
      totalAmount: '85.44',
      lineCount: '9',
    };
    await render(<CompletedScreen />);

    expect(screen.queryByText('Teto definido')).toBeNull();
    expect(screen.queryByText('Sobrou do teto')).toBeNull();
  });

  it.each([
    ['purchaseId', { purchaseId: undefined }],
    ['totalAmount', { totalAmount: undefined }],
    ['a readable total', { totalAmount: 'abc' }],
  ])('goes home without %s', async (_, missing) => {
    mockParams = { ...mockParams, ...missing };
    await render(<CompletedScreen />);

    expect(screen.getByText('redirect:/home')).toBeTruthy();
    expect(screen.queryByText('Compra registrada')).toBeNull();
  });

  it('returns to the start', async () => {
    await render(<CompletedScreen />);

    await fireEvent.press(screen.getByLabelText('Voltar ao início'));

    expect(mockReplace).toHaveBeenCalledWith('/home');
  });

  it('opens the receipt from the completed purchase screen', async () => {
    await render(<CompletedScreen />);

    await fireEvent.press(screen.getByLabelText('Ver recibo'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/history',
      params: { purchaseId: 'purchase-1' },
    });
  });
});
