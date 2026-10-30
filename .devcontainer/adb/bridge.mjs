// Lets the Dev Container use the host's ADB server on a Linux host, without
// exposing it to the network.
//
// Whoever reaches an ADB server controls the phones attached to it. The host
// keeps its server on loopback (127.0.0.1:5037), which containers on Linux
// cannot reach, so this runs as the adb-bridge Compose service with the host's
// network: it listens only on the docker0 gateway, port 5038, accepts only
// connections from Docker networks, and forwards them to the host's server.
// It never listens on every interface.
//
// On Docker Desktop (Windows, macOS) containers reach the host's loopback
// through host.docker.internal already, and there is no docker0 here, so it
// exits without doing anything. See docs/development/android.md.

import net from 'node:net';
import os from 'node:os';

const ADB_PORT = 5037;
const BRIDGE_PORT = 5038;
const REFRESH_MS = 10_000;

/** IPv4 subnets of docker0 and the Compose bridges (br-*) of this host. */
function dockerSubnets() {
  return Object.entries(os.networkInterfaces())
    .filter(([name]) => name === 'docker0' || name.startsWith('br-'))
    .flatMap(([, addresses]) => addresses ?? [])
    .filter((address) => address.family === 'IPv4')
    .map(({ address, netmask }) => ({ address, netmask }));
}

const toInt = (ip) =>
  ip.split('.').reduce((value, part) => (value << 8) + Number(part), 0) >>> 0;

function inSubnet(ip, { address, netmask }) {
  const mask = toInt(netmask);

  return (toInt(ip) & mask) === (toInt(address) & mask);
}

const gateway = os
  .networkInterfaces()
  .docker0?.find((address) => address.family === 'IPv4')?.address;

if (!gateway) {
  console.log(
    'No docker0 on this host (Docker Desktop): containers reach the host ADB ' +
      'server through host.docker.internal, so there is nothing to bridge.',
  );
  process.exit(0);
}

let subnets = dockerSubnets();
setInterval(() => (subnets = dockerSubnets()), REFRESH_MS).unref();

const server = net.createServer((client) => {
  const peer = client.remoteAddress?.replace(/^::ffff:/, '') ?? '';

  if (!subnets.some((subnet) => inSubnet(peer, subnet))) {
    console.log(`Refused ${peer}: not a Docker network.`);
    client.destroy();

    return;
  }

  const upstream = net.connect(ADB_PORT, '127.0.0.1');

  client.pipe(upstream).pipe(client);
  upstream.on('error', () => client.destroy());
  client.on('error', () => upstream.destroy());
});

server.on('error', (error) => {
  // Another project's bridge already serves every container on this host.
  if (error.code === 'EADDRINUSE') {
    console.log(`${gateway}:${BRIDGE_PORT} is already bridged; nothing to do.`);
    process.exit(0);
  }

  console.error(`Cannot listen on ${gateway}:${BRIDGE_PORT}: ${error.message}`);
  process.exit(1);
});

server.listen(BRIDGE_PORT, gateway, () =>
  console.log(
    `ADB bridge: ${gateway}:${BRIDGE_PORT} -> 127.0.0.1:${ADB_PORT}, Docker networks only.`,
  ),
);
