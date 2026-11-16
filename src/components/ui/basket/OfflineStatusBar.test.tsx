import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  OfflineStatusBar,
  offlineBarState,
} from '@/components/ui/basket/OfflineStatusBar';
import type { OfflineStatus } from '@/services/offline/offlineRuntime';

function status(overrides: Partial<OfflineStatus> = {}): OfflineStatus {
  return {
    connectivity: 'online',
    pending: 0,
    notSynced: 0,
    syncing: false,
    ...overrides,
  };
}

describe('offlineBarState', () => {
  it('says nothing with the queue off, or with nothing to report', () => {
    expect(offlineBarState(null, false)).toEqual({ kind: 'hidden' });
    expect(offlineBarState(status(), false)).toEqual({ kind: 'hidden' });
  });

  it('puts offline first: nothing else means anything without a signal', () => {
    expect(
      offlineBarState(
        status({ connectivity: 'offline', pending: 2, notSynced: 1 }),
        false,
      ),
    ).toEqual({ kind: 'offline' });
  });

  it('puts a refusal before progress, since it needs the shopper', () => {
    expect(
      offlineBarState(status({ pending: 3, notSynced: 1 }), false),
    ).toEqual({ kind: 'notSynced', count: 1 });
  });

  it('counts what is on its way, and says when it all arrived', () => {
    expect(offlineBarState(status({ pending: 2 }), false)).toEqual({
      kind: 'syncing',
      count: 2,
    });
    expect(offlineBarState(status(), true)).toEqual({ kind: 'synced' });
  });
});

describe('OfflineStatusBar', () => {
  it('renders nothing when there is nothing to say', async () => {
    await render(<OfflineStatusBar onReview={jest.fn()} status={null} />);

    expect(screen.queryByTestId('offline-status-bar')).toBeNull();
  });

  it('tells the shopper offline that changes go later', async () => {
    await render(
      <OfflineStatusBar
        onReview={jest.fn()}
        status={status({ connectivity: 'offline', pending: 1 })}
      />,
    );

    expect(
      screen.getByText(/suas alterações serão enviadas depois/),
    ).toBeTruthy();
    expect(screen.getByText('Sem conexão:')).toBeTruthy();
  });

  it.each([
    [1, 'Sincronizando 1 alteração…'],
    [3, 'Sincronizando 3 alterações…'],
  ])('counts %p change on its way', async (pending, text) => {
    await render(
      <OfflineStatusBar onReview={jest.fn()} status={status({ pending })} />,
    );

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('says when everything arrived', async () => {
    await render(
      <OfflineStatusBar justSynced onReview={jest.fn()} status={status()} />,
    );

    expect(screen.getByText('Tudo sincronizado')).toBeTruthy();
  });

  it('offers to review refused changes', async () => {
    const onReview = jest.fn();

    await render(
      <OfflineStatusBar
        onReview={onReview}
        status={status({ notSynced: 2 })}
      />,
    );

    expect(
      screen.getByText('2 alterações não foram aceitas pelo servidor.'),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText('Revisar alterações não aceitas'),
    );

    expect(onReview).toHaveBeenCalledTimes(1);
  });
});
