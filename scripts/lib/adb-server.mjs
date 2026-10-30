import { existsSync } from 'node:fs';
import net from 'node:net';

/**
 * Where a Dev Container finds the host's ADB server, which owns the USB phone:
 * Docker Desktop (Windows, macOS) forwards host.docker.internal to the host's
 * loopback, so the server answers on 5037; on Linux the adb-bridge service
 * answers on 5038. Tried in this order.
 */
export const CONTAINER_ADB_SERVERS = [
  'tcp:host.docker.internal:5037',
  'tcp:host.docker.internal:5038',
];

export function inContainer() {
  return existsSync('/.dockerenv') || existsSync('/run/.containerenv');
}

/** 'tcp:host:port' as a host and a port. */
export function parseSocket(socket) {
  const match = /^tcp:(.+):(\d+)$/.exec(socket);

  return match ? { host: match[1], port: Number(match[2]) } : null;
}

/** Whether something accepts a TCP connection, within a short wait. */
export function canConnect({ host, port }, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/**
 * The ADB server to use. An explicit ADB_SERVER_SOCKET wins; outside a
 * container adb uses its own local server; inside one, the first candidate
 * that answers. `null` socket with `found: false` means none answered.
 */
export async function resolveAdbServer({
  env = process.env,
  container = inContainer(),
  probe = canConnect,
} = {}) {
  if (env.ADB_SERVER_SOCKET) {
    return { found: true, socket: env.ADB_SERVER_SOCKET, via: 'environment' };
  }
  if (!container) return { found: true, socket: null, via: 'local' };

  for (const socket of CONTAINER_ADB_SERVERS) {
    if (await probe(parseSocket(socket))) {
      return {
        found: true,
        socket,
        via: socket.endsWith(':5037') ? 'docker-desktop' : 'bridge',
      };
    }
  }

  return { found: false, socket: null, via: 'none' };
}

/** `adb devices -l` output as ready devices and unauthorized ones. */
export function parseDevices(text) {
  const rows = text
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean);
  const serial = (line) => line.split(/\s+/)[0];

  return {
    ready: rows.filter((line) => /\sdevice(\s|$)/.test(line)).map(serial),
    unauthorized: rows
      .filter((line) => /\sunauthorized(\s|$)/.test(line))
      .map(serial),
    rows,
  };
}
