import { addEventListener } from '@react-native-community/netinfo';
import { create } from 'axios';

import { env } from '@/config/env';
import {
  HEALTH_PROBE_TIMEOUT_MS,
  createConnectivityMonitor,
  probeApiHealth,
  subscribeToNetInfo,
  type ConnectivityState,
} from '@/services/offline/connectivity';

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(),
}));

const mockedGet = jest.fn();

// The probe builds its client on first use, by which time this is defined.
jest.mock('axios', () => ({
  create: jest.fn(() => ({ get: mockedGet })),
}));

// Any import of the signed app client would be a regression: see the probe.
jest.mock('@/services/http/api', () => {
  throw new Error('the health probe must not use the signed api client');
});
const mockedAddEventListener = addEventListener as jest.Mock;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

async function flushPromises(): Promise<void> {
  await new Promise<void>((done) => setImmediate(done));
}

function setup(probeResult = true) {
  let emit: (connected: boolean | null) => void = () => undefined;
  const unsubscribe = jest.fn();
  const subscribeToNetwork = jest.fn(
    (listener: (connected: boolean | null) => void) => {
      emit = listener;

      return unsubscribe;
    },
  );
  const probeHealth = jest.fn<Promise<boolean>, []>(async () => probeResult);
  const monitor = createConnectivityMonitor({
    subscribeToNetwork,
    probeHealth,
  });
  const changes: [ConnectivityState, ConnectivityState][] = [];

  monitor.subscribe((state, previous) => changes.push([state, previous]));

  return {
    monitor,
    probeHealth,
    subscribeToNetwork,
    unsubscribe,
    changes,
    emit: (connected: boolean | null) => emit(connected),
  };
}

describe('probeApiHealth', () => {
  beforeEach(() => mockedGet.mockReset());

  it('is true for a 200 with status UP, from an unsigned client with the probe timeout', async () => {
    mockedGet.mockResolvedValue({ status: 200, data: { status: 'UP' } });

    await expect(probeApiHealth()).resolves.toBe(true);
    expect(mockedGet).toHaveBeenCalledWith('/actuator/health');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: env.apiUrl,
        timeout: HEALTH_PROBE_TIMEOUT_MS,
      }),
    );
  });

  it('is false for a 200 with another status or body', async () => {
    mockedGet.mockResolvedValue({ status: 200, data: { status: 'DOWN' } });
    await expect(probeApiHealth()).resolves.toBe(false);

    mockedGet.mockResolvedValue({ status: 200, data: '<html>login</html>' });
    await expect(probeApiHealth()).resolves.toBe(false);

    mockedGet.mockResolvedValue({ status: 200, data: null });
    await expect(probeApiHealth()).resolves.toBe(false);
  });

  it('is false for a 503', async () => {
    mockedGet.mockRejectedValue(
      Object.assign(new Error('Service Unavailable'), {
        response: { status: 503, data: { status: 'DOWN' } },
      }),
    );

    await expect(probeApiHealth()).resolves.toBe(false);
  });

  it('is false, without throwing, on a network error', async () => {
    mockedGet.mockRejectedValue(new Error('Network Error'));

    await expect(probeApiHealth()).resolves.toBe(false);
  });
});

describe('subscribeToNetInfo', () => {
  beforeEach(() => mockedAddEventListener.mockReset());

  it('forwards isConnected, including null, and returns the unsubscribe', () => {
    const remove = jest.fn();
    let handler: (state: { isConnected: boolean | null }) => void = () => {};

    mockedAddEventListener.mockImplementation((listener) => {
      handler = listener;

      return remove;
    });

    const listener = jest.fn();
    const unsubscribe = subscribeToNetInfo(listener);

    handler({ isConnected: true });
    handler({ isConnected: false });
    handler({ isConnected: null });

    expect(listener.mock.calls).toEqual([[true], [false], [null]]);

    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('createConnectivityMonitor', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedAddEventListener.mockReset();
  });

  it('starts unknown', () => {
    expect(setup().monitor.getState()).toBe('unknown');
  });

  it('goes offline at once when NetInfo says false, without a probe', () => {
    const { monitor, probeHealth, emit, changes } = setup();

    monitor.start();
    emit(false);

    expect(monitor.getState()).toBe('offline');
    expect(probeHealth).not.toHaveBeenCalled();
    expect(changes).toEqual([['offline', 'unknown']]);
  });

  it.each([true, null])('probes when NetInfo says %s', async (connected) => {
    const online = setup(true);

    online.monitor.start();
    online.emit(connected);
    await flushPromises();

    expect(online.probeHealth).toHaveBeenCalledTimes(1);
    expect(online.monitor.getState()).toBe('online');

    const down = setup(false);

    down.monitor.start();
    down.emit(connected);
    await flushPromises();

    expect(down.monitor.getState()).toBe('offline');
  });

  it('treats a probe that throws as offline', async () => {
    const { monitor, probeHealth, emit } = setup();

    probeHealth.mockRejectedValue(new Error('boom'));
    monitor.start();
    emit(true);
    await flushPromises();

    expect(monitor.getState()).toBe('offline');
  });

  it('check probes regardless of NetInfo, even before any event', async () => {
    const { monitor, probeHealth } = setup(true);

    await expect(monitor.check()).resolves.toBe('online');
    expect(probeHealth).toHaveBeenCalledTimes(1);

    await monitor.check();
    expect(probeHealth).toHaveBeenCalledTimes(2);
  });

  it('check answers offline without a request when NetInfo said false', async () => {
    const { monitor, probeHealth, emit } = setup(true);

    monitor.start();
    emit(false);

    await expect(monitor.check()).resolves.toBe('offline');
    expect(probeHealth).not.toHaveBeenCalled();
  });

  it('shares one in-flight probe between checks', async () => {
    const { monitor, probeHealth } = setup();
    const gate = deferred<boolean>();

    probeHealth.mockReturnValue(gate.promise);
    monitor.start();

    const first = monitor.check();
    const second = monitor.check();

    gate.resolve(true);

    await expect(Promise.all([first, second])).resolves.toEqual([
      'online',
      'online',
    ]);
    expect(probeHealth).toHaveBeenCalledTimes(1);
  });

  // A captive Wi-Fi probe hangs, then the phone moves to working 4G: NetInfo
  // fires again, still connected. The old answer describes the old network.
  it('probes again when the network changes mid-probe, and the new answer wins', async () => {
    const { monitor, probeHealth, emit } = setup();
    const stale = deferred<boolean>();
    const fresh = deferred<boolean>();

    probeHealth
      .mockReturnValueOnce(stale.promise)
      .mockReturnValueOnce(fresh.promise);
    monitor.start();

    emit(true);

    const waiting = monitor.check();

    emit(true);
    stale.resolve(false);
    await flushPromises();

    expect(monitor.getState()).toBe('unknown');

    fresh.resolve(true);

    await expect(waiting).resolves.toBe('online');
    expect(monitor.getState()).toBe('online');
    expect(probeHealth).toHaveBeenCalledTimes(2);
  });

  it('lets a NetInfo false that arrives mid-probe win', async () => {
    const { monitor, probeHealth, emit, changes } = setup();
    const gate = deferred<boolean>();

    probeHealth.mockReturnValue(gate.promise);
    monitor.start();

    const pending = monitor.check();

    emit(false);
    gate.resolve(true);

    await expect(pending).resolves.toBe('offline');
    expect(monitor.getState()).toBe('offline');
    expect(changes).toEqual([['offline', 'unknown']]);
  });

  it('probes again after a stale probe was dropped by NetInfo false', async () => {
    const { monitor, probeHealth, emit } = setup();
    const stale = deferred<boolean>();

    probeHealth.mockReturnValueOnce(stale.promise);
    monitor.start();
    emit(true);
    emit(false);
    emit(true);
    await flushPromises();

    expect(probeHealth).toHaveBeenCalledTimes(2);
    expect(monitor.getState()).toBe('online');

    stale.resolve(false);
    await flushPromises();

    expect(monitor.getState()).toBe('online');
  });

  it('notifies only on real changes, with the previous state', async () => {
    const { monitor, emit, changes } = setup(true);

    monitor.start();
    emit(true);
    await flushPromises();
    emit(true);
    await flushPromises();
    emit(false);
    emit(false);
    emit(true);
    await flushPromises();

    expect(changes).toEqual([
      ['online', 'unknown'],
      ['offline', 'online'],
      ['online', 'offline'],
    ]);
  });

  it('survives a throwing listener and still reaches the others', async () => {
    const { monitor, emit } = setup(true);
    const after = jest.fn();

    monitor.subscribe(() => {
      throw new Error('broken');
    });
    monitor.subscribe(after);
    monitor.start();
    emit(true);
    await flushPromises();

    expect(monitor.getState()).toBe('online');
    expect(after).toHaveBeenCalledWith('online', 'unknown');
  });

  it('stops notifying a listener that unsubscribed', async () => {
    const { monitor, emit } = setup(true);
    const listener = jest.fn();
    const remove = monitor.subscribe(listener);

    remove();
    monitor.start();
    emit(true);
    await flushPromises();

    expect(listener).not.toHaveBeenCalled();
  });

  it('subscribes to the network once, however often start is called', () => {
    const { monitor, subscribeToNetwork } = setup();

    monitor.start();
    monitor.start();

    expect(subscribeToNetwork).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes on stop and ignores a probe that lands after it', async () => {
    const { monitor, probeHealth, emit, unsubscribe, changes } = setup();
    const gate = deferred<boolean>();

    probeHealth.mockReturnValue(gate.promise);
    monitor.start();
    emit(true);
    monitor.stop();

    expect(unsubscribe).toHaveBeenCalledTimes(1);

    gate.resolve(true);
    await flushPromises();

    expect(monitor.getState()).toBe('unknown');
    expect(changes).toEqual([]);

    monitor.stop();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('uses the NetInfo adapter and the health probe by default', async () => {
    mockedAddEventListener.mockReturnValue(jest.fn());
    mockedGet.mockResolvedValue({ status: 200, data: { status: 'UP' } });

    const monitor = createConnectivityMonitor();

    monitor.start();
    expect(mockedAddEventListener).toHaveBeenCalledTimes(1);

    await expect(monitor.check()).resolves.toBe('online');
    expect(mockedGet).toHaveBeenCalledWith('/actuator/health');
  });
});
