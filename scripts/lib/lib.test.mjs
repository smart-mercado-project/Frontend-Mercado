import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CONTAINER_ADB_SERVERS,
  parseDevices,
  parseSocket,
  resolveAdbServer,
} from './adb-server.mjs';
import { readEnvValue, urlTarget } from './api-url.mjs';
import { needsBuild, needsClearCache } from './dev-state.mjs';
import { devClientLink, gradleWrapper, needsShell } from './platform.mjs';

describe('resolveAdbServer', () => {
  const answering = (port) => async (target) => target.port === port;

  it('keeps an explicit ADB_SERVER_SOCKET', async () => {
    const server = await resolveAdbServer({
      env: { ADB_SERVER_SOCKET: 'tcp:example:1234' },
      container: true,
      probe: answering(5037),
    });

    assert.deepEqual(server, {
      found: true,
      socket: 'tcp:example:1234',
      via: 'environment',
    });
  });

  it('uses the local server outside a container', async () => {
    const server = await resolveAdbServer({ env: {}, container: false });

    assert.equal(server.via, 'local');
    assert.equal(server.socket, null);
  });

  it('reaches the host directly on Docker Desktop', async () => {
    const server = await resolveAdbServer({
      env: {},
      container: true,
      probe: answering(5037),
    });

    assert.equal(server.socket, CONTAINER_ADB_SERVERS[0]);
    assert.equal(server.via, 'docker-desktop');
  });

  it('falls back to the bridge on Linux', async () => {
    const server = await resolveAdbServer({
      env: {},
      container: true,
      probe: answering(5038),
    });

    assert.equal(server.socket, 'tcp:host.docker.internal:5038');
    assert.equal(server.via, 'bridge');
  });

  it('reports none when nothing answers', async () => {
    const server = await resolveAdbServer({
      env: {},
      container: true,
      probe: async () => false,
    });

    assert.equal(server.found, false);
  });
});

describe('parseSocket and parseDevices', () => {
  it('reads a tcp socket', () => {
    assert.deepEqual(parseSocket('tcp:host.docker.internal:5038'), {
      host: 'host.docker.internal',
      port: 5038,
    });
    assert.equal(parseSocket('localfilesystem:/x'), null);
  });

  it('separates ready and unauthorized devices', () => {
    const devices = parseDevices(
      [
        'List of devices attached',
        '0089403219             device usb:1-1 model:motorola_edge_60_fusion',
        'R58M12345               unauthorized usb:1-2',
        '',
      ].join('\n'),
    );

    assert.deepEqual(devices.ready, ['0089403219']);
    assert.deepEqual(devices.unauthorized, ['R58M12345']);
  });
});

describe('readEnvValue', () => {
  const env = [
    '# Replace this with a reachable API URL.',
    'EXPO_PUBLIC_API_URL=http://192.168.0.10:18080',
    'QUOTED="https://api.example.com/v1"',
    "export SINGLE='x'",
    'TRAILING=value # comment',
  ].join('\n');

  it('reads plain, quoted and exported values', () => {
    assert.equal(
      readEnvValue(env, 'EXPO_PUBLIC_API_URL'),
      'http://192.168.0.10:18080',
    );
    assert.equal(readEnvValue(env, 'QUOTED'), 'https://api.example.com/v1');
    assert.equal(readEnvValue(env, 'SINGLE'), 'x');
    assert.equal(readEnvValue(env, 'TRAILING'), 'value');
    assert.equal(readEnvValue(env, 'MISSING'), undefined);
  });
});

describe('urlTarget', () => {
  it('takes the port from the URL or from its scheme', () => {
    assert.deepEqual(urlTarget('http://192.168.0.10:18080'), {
      host: '192.168.0.10',
      port: 18080,
      secure: false,
    });
    assert.deepEqual(urlTarget('https://backend-mercado-rnm4.onrender.com'), {
      host: 'backend-mercado-rnm4.onrender.com',
      port: 443,
      secure: true,
    });
    assert.equal(urlTarget('http://api.local/v1').port, 80);
  });

  it('refuses what is not an http URL', () => {
    assert.equal(urlTarget('not a url'), null);
    assert.equal(urlTarget('ftp://example.com'), null);
  });
});

describe('dev state', () => {
  it('builds when the app is missing or the native side changed', () => {
    assert.equal(
      needsBuild({
        installed: false,
        fingerprint: 'a',
        previous: { fingerprint: 'a' },
      }),
      true,
    );
    assert.equal(
      needsBuild({
        installed: true,
        fingerprint: 'b',
        previous: { fingerprint: 'a' },
      }),
      true,
    );
    assert.equal(
      needsBuild({
        installed: true,
        fingerprint: 'a',
        previous: { fingerprint: 'a' },
      }),
      false,
    );
  });

  it('cleans the bundle on the first run and when the API URL changes', () => {
    assert.equal(needsClearCache({ apiUrl: 'x', previous: undefined }), true);
    assert.equal(
      needsClearCache({ apiUrl: 'y', previous: { apiUrl: 'x' } }),
      true,
    );
    assert.equal(
      needsClearCache({ apiUrl: 'x', previous: { apiUrl: 'x' } }),
      false,
    );
  });
});

describe('platform', () => {
  it('runs the Gradle wrapper and npx through a shell on Windows only', () => {
    assert.equal(gradleWrapper('win32'), 'gradlew.bat');
    assert.equal(gradleWrapper('linux'), './gradlew');
    assert.equal(needsShell('win32'), true);
    assert.equal(needsShell('darwin'), false);
  });

  it('opens the development build on Metro through the cable', () => {
    assert.equal(
      devClientLink('mercado-dev'),
      'mercado-dev://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081',
    );
  });
});
