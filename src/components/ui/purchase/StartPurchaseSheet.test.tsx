import { AxiosError, AxiosHeaders } from 'axios';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

import { StartPurchaseSheet } from '@/components/ui/purchase/StartPurchaseSheet';
import {
  usePlannedLists,
  useStartSession,
} from '@/services/domains/homeQueries';

jest.mock('@/services/domains/homeQueries', () => ({
  usePlannedLists: jest.fn(),
  useStartSession: jest.fn(),
}));

const mockUsePlannedLists = jest.mocked(usePlannedLists);
const mockUseStartSession = jest.mocked(useStartSession);

const mutate = jest.fn();

type Overrides = {
  lists?: Partial<ReturnType<typeof usePlannedLists>>;
  start?: Partial<ReturnType<typeof useStartSession>>;
};

function setUp({ lists = {}, start = {} }: Overrides = {}) {
  mockUsePlannedLists.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    ...lists,
  } as ReturnType<typeof usePlannedLists>);

  mockUseStartSession.mockReturnValue({
    mutate,
    reset: jest.fn(),
    isPending: false,
    isError: false,
    error: null,
    ...start,
  } as unknown as ReturnType<typeof useStartSession>);

  return render(
    <StartPurchaseSheet onClose={jest.fn()} onStarted={jest.fn()} visible />,
  );
}

/** The sheet reads the status through axios, so the error has to be one. */
function conflict(): AxiosError {
  const error = new AxiosError('failed');

  error.response = {
    config: { headers: new AxiosHeaders() },
    data: {},
    headers: {},
    status: 409,
    statusText: 'Conflict',
  };

  return error;
}

const budgetField = () => screen.getByLabelText('Teto de gastos (R$)');
const submit = () =>
  fireEvent.press(screen.getAllByLabelText('Iniciar compra')[0]);

describe('StartPurchaseSheet', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends the ceiling in the scale the API stores', async () => {
    await setUp();

    await fireEvent.changeText(budgetField(), '250,00');
    await submit();

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0][0]).toEqual({
      budgetAmount: '250.00',
      shoppingListId: undefined,
    });
  });

  /**
   * The ceiling is the same field the cart edits, so it answers to the same
   * rule. A value one screen takes and the other refuses is a difference the
   * shopper cannot explain.
   */
  it('refuses a ceiling the cart would refuse too', async () => {
    await setUp();

    await fireEvent.changeText(budgetField(), '0,50');
    await submit();

    expect(screen.getByText(/entre R\$ 1,00 e R\$ 999\.999,00/)).toBeTruthy();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('asks for a ceiling before troubling the API', async () => {
    await setUp();

    await submit();

    expect(screen.getByText('Informe o valor do teto.')).toBeTruthy();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('carries the chosen list into the trip it starts', async () => {
    await setUp({
      lists: {
        data: [
          { id: 'list-1', name: 'Feira do mês', items: [] },
        ] as unknown as ReturnType<typeof usePlannedLists>['data'],
      },
    });

    await fireEvent.press(screen.getByLabelText('Feira do mês'));
    await fireEvent.changeText(budgetField(), '300');
    await submit();

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(mutate.mock.calls[0][0]).toEqual({
      budgetAmount: '300.00',
      shoppingListId: 'list-1',
    });
  });

  it('says a trip is already open instead of a bare failure', async () => {
    await setUp({
      start: { isError: true, error: conflict() },
    });

    expect(
      screen.getByText('Você já tem uma compra em andamento.'),
    ).toBeTruthy();
  });
});
