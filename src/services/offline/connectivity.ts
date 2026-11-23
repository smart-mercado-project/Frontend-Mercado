import { addEventListener } from '@react-native-community/netinfo';
import { create, type AxiosInstance } from 'axios';

import { env } from '@/config/env';

export type ConnectivityState = 'online' | 'offline' | 'unknown';

export const HEALTH_PROBE_TIMEOUT_MS = 5000;

let healthClient: AxiosInstance | undefined;

/**
 * Its own client, not the app's `api`: that one signs every request, and the
 * API answers an expired token with 401 even on this public route, so a probe
 * would start a token refresh, could sign the shopper out, and would report a
 * reachable server as offline.
 */
function getHealthClient(): AxiosInstance {
  healthClient ??= create({
    baseURL: env.apiUrl,
    timeout: HEALTH_PROBE_TIMEOUT_MS,
    headers: { Accept: 'application/json' },
  });

  return healthClient;
}

/**
 * Whether the backend itself answers. NetInfo cannot tell: Wi-Fi without
 * internet, a captive portal and a backend that is down all look connected.
 * Spring answers 503 with status DOWN when unhealthy, which axios throws on,
 * and a captive portal answers 200 with something that is not the health body,
 * so the body is checked too. Never throws.
 */
export async function probeApiHealth(): Promise<boolean> {
  try {
    const response = await getHealthClient().get<{
      status?: unknown;
    } | null>('/actuator/health');

    return (
      response.status >= 200 &&
      response.status < 300 &&
      response.data?.status === 'UP'
    );
  } catch {
    return false;
  }
}

/** `null` means NetInfo does not know yet. */
export function subscribeToNetInfo(
  listener: (connected: boolean | null) => void,
): () => void {
  return addEventListener((state) => listener(state.isConnected));
}

export type ConnectivityOptions = {
  subscribeToNetwork?: typeof subscribeToNetInfo;
  probeHealth?: () => Promise<boolean>;
};

export function createConnectivityMonitor(options: ConnectivityOptions = {}) {
  const subscribeToNetwork = options.subscribeToNetwork ?? subscribeToNetInfo;
  const probeHealth = options.probeHealth ?? probeApiHealth;

  const listeners = new Set<
    (state: ConnectivityState, previous: ConnectivityState) => void
  >();
  let state: ConnectivityState = 'unknown';
  let lastNetwork: boolean | null = null;
  let unsubscribe: (() => void) | null = null;
  let inFlight: Promise<ConnectivityState> | null = null;
  // Bumped whenever a probe in flight must stop counting: NetInfo reported a
  // change, or the monitor was stopped.
  let epoch = 0;

  function setState(next: ConnectivityState): void {
    if (next === state) return;

    const previous = state;

    state = next;

    for (const listener of [...listeners]) {
      try {
        listener(next, previous);
      } catch {
        // A broken listener must not stop the others or the monitor.
      }
    }
  }

  function invalidateProbe(): void {
    epoch += 1;
    inFlight = null;
  }

  function probe(): Promise<ConnectivityState> {
    // Concurrent checks and NetInfo events share one request.
    if (inFlight) return inFlight;

    const startedAt = epoch;
    const run: Promise<ConnectivityState> = probeHealth()
      .catch(() => false)
      .then((healthy) => {
        if (inFlight === run) inFlight = null;

        // A network change or a stop arrived meanwhile and is newer than this
        // answer, which must not set the state. Whoever waited on it gets the
        // probe that replaced it, if there is one.
        if (startedAt !== epoch) return inFlight ?? state;

        setState(healthy ? 'online' : 'offline');

        return state;
      });

    inFlight = run;

    return run;
  }

  function onNetwork(connected: boolean | null): void {
    lastNetwork = connected;

    // Every NetInfo event is a new network as far as the API is concerned, so
    // a probe still running on the previous one stops counting.
    invalidateProbe();

    if (connected === false) {
      setState('offline');

      return;
    }

    void probe();
  }

  function start(): void {
    if (unsubscribe) return;

    unsubscribe = subscribeToNetwork(onNetwork);
  }

  function stop(): void {
    if (!unsubscribe) return;

    unsubscribe();
    unsubscribe = null;
    lastNetwork = null;
    invalidateProbe();
  }

  function getState(): ConnectivityState {
    return state;
  }

  function check(): Promise<ConnectivityState> {
    if (lastNetwork === false) {
      setState('offline');

      return Promise.resolve(state);
    }

    return probe();
  }

  function subscribe(
    listener: (state: ConnectivityState, previous: ConnectivityState) => void,
  ): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  return { start, stop, getState, check, subscribe };
}
