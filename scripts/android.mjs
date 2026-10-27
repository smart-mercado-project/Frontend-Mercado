// Android tasks that work the same on a host with the SDK and inside the Dev
// Container: check the toolchain, download the SDK packages React Native asks
// for, build, and drive a phone over ADB. `dev` puts them together: one
// command from a plugged-in phone to the app running on it. See
// docs/development/android.md.

import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

import {
  canConnect,
  parseDevices,
  resolveAdbServer,
} from './lib/adb-server.mjs';
import { readEnvValue, urlTarget } from './lib/api-url.mjs';
import {
  loadState,
  needsBuild,
  needsClearCache,
  saveState,
  stateFile,
} from './lib/dev-state.mjs';
import { devClientLink, gradleWrapper, needsShell } from './lib/platform.mjs';

const root = path.resolve(import.meta.dirname, '..');
const apkDirectory = path.join(root, 'android/app/build/outputs/apk');

/**
 * Debug builds are the development build (app.config.ts): its own package,
 * so it installs next to the release app. APP_VARIANT=release points logs
 * at the release app instead.
 */
const PACKAGES = {
  development: 'com.smartmercado.app.dev',
  release: 'com.smartmercado.app',
};
const packageName =
  process.env.APP_VARIANT === 'release'
    ? PACKAGES.release
    : PACKAGES.development;

const commands = {
  help: [help, 'Show this list.'],
  dev: [
    dev,
    'From a plugged-in phone to the app running on it: build when needed, Metro, open.',
  ],
  doctor: [
    doctor,
    'Check Java, the SDK packages, the ADB server and the phone.',
  ],
  sdk: [sdk, 'Install the SDK packages the installed React Native declares.'],
  build: [build, 'prebuild + Gradle; --release for the self-contained APK.'],
  run: [runOnDevice, 'Build a debug app, install it over ADB and start Metro.'],
  devices: [devices, 'List the devices the ADB server sees.'],
  flash: [flash, 'Install an APK (the newest build by default).'],
  reverse: [
    reverse,
    'Let a USB phone reach a port on the ADB host: [port] [host port], default Metro.',
  ],
  logs: [logs, "Follow the app's JavaScript and crash logs."],
  'pull-labels': [
    pullLabels,
    'Copy readings saved for the label evaluation set: [folder], default dist/labels.',
  ],
};

const [command = 'help', ...args] = process.argv.slice(2);

if (!(command in commands)) {
  fail(`Unknown command "${command}". Run "npm run android:help".`);
}

// Every adb call below, Expo CLI's included, goes to the server this finds.
const adbServer = await resolveAdbServer();

if (adbServer.socket) process.env.ADB_SERVER_SOCKET = adbServer.socket;

await commands[command][0](args);

function help() {
  console.log('Usage: node scripts/android.mjs <command> [args]\n');
  for (const [name, [, description]] of Object.entries(commands)) {
    console.log(`  ${name.padEnd(8)} ${description}`);
  }
}

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(file, fileArgs, options = {}) {
  const result = spawnSync(file, fileArgs, {
    stdio: 'inherit',
    cwd: root,
    shell: needsShell(),
    ...options,
  });

  if (result.error?.code === 'ENOENT') {
    fail(`"${file}" is not installed or not on PATH.`);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

/** stdout and stderr together (java -version writes to stderr); null when the program is missing. */
function output(file, fileArgs) {
  const result = spawnSync(file, fileArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: needsShell(),
  });

  if (result.error?.code === 'ENOENT') return null;

  return `${result.stdout ?? ''}${result.stderr ?? ''}`;
}

/** compileSdk, buildTools and ndkVersion, as the installed React Native declares them. */
function requiredSdk() {
  const catalog = path.join(
    root,
    'node_modules/react-native/gradle/libs.versions.toml',
  );

  if (!existsSync(catalog)) {
    fail('Run "npm ci" first: React Native declares the SDK it needs.');
  }

  const text = readFileSync(catalog, 'utf8');
  const value = (key) =>
    text.match(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm'))?.[1];
  const versions = {
    compileSdk: value('compileSdk'),
    buildTools: value('buildTools'),
    ndkVersion: value('ndkVersion'),
  };

  for (const [key, version] of Object.entries(versions)) {
    if (!version) fail(`Could not read ${key} from ${catalog}.`);
  }

  return versions;
}

/** Newer platforms are published as android-37.0, older ones as android-34. */
function platformDirectories(compileSdk) {
  return [`android-${compileSdk}`, `android-${compileSdk}.0`];
}

function androidHome() {
  const home = process.env.ANDROID_HOME;

  return home && existsSync(home) ? home : null;
}

function requireAndroidHome() {
  const home = androidHome();

  if (!home) {
    fail(
      'ANDROID_HOME is not set to an Android SDK. The Dev Container sets it; on ' +
        'a host, install the SDK and export ANDROID_HOME (docs/development/android.md).',
    );
  }

  return home;
}

function javaMajor() {
  const match = output('java', ['-version'])?.match(/version "(\d+)/);

  return match ? Number(match[1]) : null;
}

function requireJava17() {
  const java = javaMajor();

  if (java !== 17) {
    fail(
      `React Native's Gradle setup needs Java 17; found ${java ?? 'none'}. ` +
        'The Dev Container has it; on a host, point JAVA_HOME at a JDK 17.',
    );
  }
}

/** Shown when the host's ADB server, which owns the USB phone, is not running. */
const HOST_ADB_MISSING =
  'The ADB server on this computer is not running. The Dev Container starts ' +
  'it when it opens (adb start-server on the host); if Android SDK ' +
  'Platform-Tools is not installed on the computer, install it, add adb to ' +
  'PATH and reopen the container. See docs/development/android.md.';

/** Where the ADB server is, whether it answers, and which devices it sees. */
function adbStatus() {
  const socket = process.env.ADB_SERVER_SOCKET;

  if (!adbServer.found) return { ok: false, message: HOST_ADB_MISSING };

  const text = output('adb', ['devices', '-l']);

  if (text === null) {
    return {
      ok: false,
      message:
        'adb is not installed or not on PATH. Install Android SDK Platform-Tools.',
    };
  }

  if (/cannot connect|failed to connect|Connection refused/i.test(text)) {
    return {
      ok: false,
      message: socket
        ? HOST_ADB_MISSING
        : `adb could not start its server:\n${text}`,
    };
  }

  if (/server version .* doesn't match/i.test(text)) {
    return {
      ok: false,
      message:
        'The ADB client and the server on the host have different versions. ' +
        'Update Platform-Tools on the host or in the image so they match.',
    };
  }

  const devices = parseDevices(text);

  return {
    ok: true,
    socket,
    serials: devices.ready,
    phones: devices.rows.filter((line) => /\sdevice(\s|$)/.test(line)),
    unauthorized: devices.rows.filter((line) =>
      /\sunauthorized(\s|$)/.test(line),
    ),
  };
}

/** The phone to use: ANDROID_SERIAL when set, otherwise the first one. */
function requireDevice() {
  const adb = adbStatus();

  if (!adb.ok) fail(adb.message);
  if (adb.serials.length === 0 && adb.unauthorized.length > 0) {
    fail(
      'The phone is attached but unauthorized: accept the USB debugging prompt on it.',
    );
  }
  if (adb.serials.length === 0) {
    fail('No device. Plug the phone in with USB debugging on.');
  }

  const wanted = process.env.ANDROID_SERIAL;

  if (wanted && !adb.serials.includes(wanted)) {
    fail(`ANDROID_SERIAL is ${wanted}, which is not attached.`);
  }

  return wanted ?? adb.serials[0];
}

function doctor() {
  const checks = [];
  const java = javaMajor();
  const home = androidHome();

  checks.push([java === 17, `Java 17: found ${java ?? 'none'}`]);
  checks.push([
    Boolean(home),
    `ANDROID_HOME: ${process.env.ANDROID_HOME || 'not set'}`,
  ]);

  let sdkMissing = !home;

  if (home) {
    const { compileSdk, buildTools, ndkVersion } = requiredSdk();
    const has = (relative) => existsSync(path.join(home, relative));
    const platform = platformDirectories(compileSdk).some((name) =>
      has(`platforms/${name}`),
    );
    const sdkChecks = [
      [has('licenses/android-sdk-license'), 'SDK licenses accepted'],
      [platform, `Platform android-${compileSdk}`],
      [has(`build-tools/${buildTools}`), `Build tools ${buildTools}`],
      [has(`ndk/${ndkVersion}`), `NDK ${ndkVersion}`],
    ];

    sdkMissing = sdkChecks.some(([ok]) => !ok);
    checks.push(...sdkChecks);
  }

  const adb = adbStatus();

  if (!adb.ok) {
    checks.push([false, `ADB: ${adb.message}`]);
  } else {
    const where = adb.socket
      ? `through ${adb.socket} (${adbServer.via})`
      : 'local server';

    checks.push([true, `ADB server ${where}`]);
    checks.push([
      adb.phones.length > 0 && adb.unauthorized.length === 0,
      adb.unauthorized.length > 0
        ? 'Device: unauthorized; accept the USB debugging prompt on the phone'
        : `Device: ${adb.phones.length ? adb.phones.join('; ') : 'none attached'}`,
    ]);
  }

  for (const [ok, label] of checks)
    console.log(`${ok ? ' ok ' : 'MISS'}  ${label}`);

  if (sdkMissing && home) {
    console.log(
      '\nRun "npm run android:sdk" to download the missing SDK packages.',
    );
  }
}

/** The exact platform package id the SDK repository publishes for compileSdk. */
function platformPackage(compileSdk) {
  const listing = output('sdkmanager', ['--list']) ?? '';
  const published = new Set(
    [...listing.matchAll(/^\s*(platforms;android-[\w.-]+)\s*\|/gm)].map(
      (match) => match[1],
    ),
  );
  const found = platformDirectories(compileSdk)
    .map((name) => `platforms;${name}`)
    .find((id) => published.has(id));

  if (!found) {
    fail(`The SDK repository has no platform for compileSdk ${compileSdk}.`);
  }

  return found;
}

function sdk() {
  requireAndroidHome();

  const { compileSdk, buildTools, ndkVersion } = requiredSdk();
  const packages = [
    'platform-tools',
    platformPackage(compileSdk),
    `build-tools;${buildTools}`,
    `ndk;${ndkVersion}`,
  ];

  console.log(
    `Installing ${packages.join(', ')} (several GB the first time)...`,
  );
  run('sdkmanager', ['--install', ...packages]);
}

/** The application id the generated android/ project was made for, if any. */
function generatedPackage() {
  const gradle = path.join(root, 'android/app/build.gradle');

  if (!existsSync(gradle)) return null;

  return (
    readFileSync(gradle, 'utf8').match(
      /applicationId\s+['"]([^'"]+)['"]/,
    )?.[1] ?? null
  );
}

/**
 * Generates android/ for a variant. Switching variants changes the package,
 * which prebuild does not rewrite in place, so it starts over then.
 */
function prebuild(variant) {
  const clean =
    generatedPackage() !== null && generatedPackage() !== PACKAGES[variant];

  run(
    'npx',
    [
      'expo',
      'prebuild',
      '--platform',
      'android',
      '--no-install',
      ...(clean ? ['--clean'] : []),
    ],
    { env: variantEnv(variant) },
  );
}

function variantEnv(variant) {
  const env = { ...process.env };

  if (variant === 'development') env.APP_VARIANT = 'development';
  else delete env.APP_VARIANT;

  return env;
}

function build(buildArgs) {
  requireAndroidHome();
  requireJava17();

  const release = buildArgs.includes('--release');
  const variant = release ? 'release' : 'development';
  const gradleArgs = buildArgs.filter((arg) => arg !== '--release');

  prebuild(variant);
  run(
    gradleWrapper(),
    [`assemble${release ? 'Release' : 'Debug'}`, ...gradleArgs],
    {
      cwd: path.join(root, 'android'),
      env: variantEnv(variant),
    },
  );

  console.log(`\nAPK: ${newestApk() ?? 'not found'}`);
}

/** The `flutter run` of this project: build, install, start Metro, show logs. */
function runOnDevice(runArgs) {
  requireAndroidHome();
  requireJava17();
  requireDevice();

  prebuild('development');
  run('npx', ['expo', 'run:android', ...runArgs], {
    env: variantEnv('development'),
  });
}

function newestApk() {
  if (!existsSync(apkDirectory)) return null;

  return readdirSync(apkDirectory, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.apk'))
    .map((file) => path.join(apkDirectory, file))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}

function devices() {
  const adb = adbStatus();

  if (!adb.ok) fail(adb.message);
  console.log(
    [...adb.phones, ...adb.unauthorized].join('\n') || 'No device attached.',
  );
}

function flash([apk = newestApk()]) {
  if (!apk || !existsSync(apk)) {
    fail('No APK. Build one with "npm run android:build" or pass its path.');
  }

  requireDevice();
  console.log(`Installing ${path.relative(root, apk)}...`);
  run('adb', ['install', '-r', '-d', apk]);
}

/**
 * `reverse` maps Metro (8081, or METRO_HOST_PORT when the Dev Container
 * published it elsewhere); `reverse 18080` maps the local backend.
 */
function reverse([port = '8081', target]) {
  requireDevice();

  const hostPort =
    target ?? (port === '8081' ? (process.env.METRO_HOST_PORT ?? port) : port);

  run('adb', ['reverse', `tcp:${port}`, `tcp:${hostPort}`]);
  console.log(
    `Phone port ${port} now reaches port ${hostPort} on the ADB host.`,
  );
}

/**
 * Readings live in the app's private files, which `run-as` can read on a
 * debug build without any storage permission.
 */
function pullLabels([destination = 'dist/labels']) {
  // Only a debug build offers the export, and only a debuggable app allows
  // run-as, so there is nothing to pull from the release app.
  if (packageName !== PACKAGES.development) {
    fail(
      'Readings are saved only by the development build; unset APP_VARIANT.',
    );
  }

  requireDevice();

  const target = path.resolve(root, destination);
  const archive = spawnSync(
    'adb',
    [
      'exec-out',
      'run-as',
      packageName,
      'tar',
      '-c',
      '-C',
      'files',
      'mercado-labels',
    ],
    { maxBuffer: 512 * 1024 * 1024 },
  );

  if (archive.status !== 0 || archive.stdout.length === 0) {
    fail(
      'No readings to copy. Save one with "Salvar leitura para avaliação" in a ' +
        'development build first.',
    );
  }

  mkdirSync(target, { recursive: true });
  run('tar', ['-x', '-C', target], {
    input: archive.stdout,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  console.log(
    `Readings copied to ${path.relative(root, target)}/mercado-labels.`,
  );
}

function logs() {
  requireDevice();

  const pid = output('adb', ['shell', 'pidof', packageName])?.trim();

  run('adb', [
    'logcat',
    ...(pid && /^\d+$/.test(pid) ? ['--pid', pid] : []),
    'ReactNativeJS:V',
    'ReactNative:V',
    'AndroidRuntime:E',
    '*:S',
  ]);
}

/** The native fingerprint of the development variant, as Expo computes it. */
async function nativeFingerprint() {
  const fingerprint = createRequire(path.join(root, 'package.json'))(
    '@expo/fingerprint',
  );
  const before = process.env.APP_VARIANT;

  // app.config.ts reads APP_VARIANT, and the config is part of the fingerprint.
  process.env.APP_VARIANT = 'development';

  try {
    const result = await fingerprint.createFingerprintAsync(root, {
      platforms: ['android'],
    });

    return result.hash;
  } finally {
    if (before === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = before;
  }
}

/** Builds need the SDK; the Dev Container downloads what is missing. */
function ensureSdkForBuild() {
  const home = androidHome();
  const sdkmanager = output('sdkmanager', ['--version']) !== null;

  if (!home || !sdkmanager || javaMajor() !== 17) {
    fail(
      'Building the development build needs Java 17 and the Android SDK. Open the ' +
        'project in the Dev Container, which carries both, or install Android ' +
        'Studio (JDK 17, SDK, ANDROID_HOME). See docs/development/android.md.',
    );
  }

  const { compileSdk, buildTools, ndkVersion } = requiredSdk();
  const has = (relative) => existsSync(path.join(home, relative));
  const complete =
    platformDirectories(compileSdk).some((name) => has(`platforms/${name}`)) &&
    has(`build-tools/${buildTools}`) &&
    has(`ndk/${ndkVersion}`);

  if (!complete) sdk();
}

/**
 * A plain TCP check of the API URL from this computer: whether something
 * listens at its host and port. It never calls a route, so it knows nothing
 * about the backend, and it only warns: the phone may reach what this
 * computer cannot, and the other way round.
 */
async function checkApiUrl(apiUrl) {
  const target = urlTarget(apiUrl);

  if (!target) {
    console.warn(
      `Warning: EXPO_PUBLIC_API_URL is not an http(s) URL: ${apiUrl}`,
    );

    return;
  }

  if (!(await canConnect(target, 2000))) {
    console.warn(
      `Warning: nothing answers at ${target.host}:${target.port} from this ` +
        'computer. The app will use the URL as it is; check that the phone can ' +
        'reach it (same network, firewall).',
    );
  }

  if (!target.secure) {
    console.log(
      'Note: plain http works in the development build only; release builds need https.',
    );
  }
}

function metroRunning() {
  return new Promise((resolve) => {
    const request = http.get(
      { host: '127.0.0.1', port: 8081, path: '/status', timeout: 1000 },
      (response) => {
        let body = '';

        response.on('data', (chunk) => (body += chunk));
        response.on('end', () =>
          resolve(body.includes('packager-status:running')),
        );
      },
    );

    request.on('error', () => resolve(false));
    request.on('timeout', () => {
      request.destroy();
      resolve(false);
    });
  });
}

/** Metro in the foreground, and the app opened on the phone once it is ready. */
function startMetro({ clear, serial }) {
  const metro = spawn(
    'npx',
    [
      'expo',
      'start',
      '--dev-client',
      '--port',
      '8081',
      ...(clear ? ['--clear'] : []),
    ],
    {
      cwd: root,
      env: variantEnv('development'),
      shell: needsShell(),
      stdio: 'inherit',
    },
  );
  // Ctrl+C reaches Metro too; this process waits for it to finish.
  process.on('SIGINT', () => {});

  const open = async () => {
    for (let attempt = 0; attempt < 180; attempt++) {
      if (metro.exitCode !== null) return;
      if (await metroRunning()) {
        output('adb', [
          '-s',
          serial,
          'shell',
          'am',
          'start',
          '-a',
          'android.intent.action.VIEW',
          '-d',
          devClientLink('mercado-dev'),
          PACKAGES.development,
        ]);

        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  };

  void open();

  return new Promise((resolve) =>
    metro.on('exit', (code) => resolve(code ?? 0)),
  );
}

/**
 * The one command for working on a phone: finds the phone over the cable,
 * builds and installs the development build only when its native side
 * changed, points the phone at Metro, and opens the app. The API URL in .env
 * is used as it is.
 */
async function dev() {
  const serial = requireDevice();
  const onPhone = (...rest) => ['-s', serial, ...rest];
  const model = output(
    'adb',
    onPhone('shell', 'getprop', 'ro.product.model'),
  )?.trim();
  const where = adbServer.socket ? ` through ${adbServer.socket}` : '';

  console.log(`Phone: ${model || serial}${where}.`);

  const file = stateFile(root);
  const state = loadState(file);

  state.devices ??= {};

  const fingerprint = await nativeFingerprint();
  const installed = /package:/.test(
    output('adb', onPhone('shell', 'pm', 'path', PACKAGES.development)) ?? '',
  );

  if (needsBuild({ installed, fingerprint, previous: state.devices[serial] })) {
    console.log(
      installed
        ? 'The native side changed: rebuilding the development build.'
        : 'Building the development build for this phone; the first time takes a few minutes.',
    );
    ensureSdkForBuild();

    const abi = output(
      'adb',
      onPhone('shell', 'getprop', 'ro.product.cpu.abi'),
    )?.trim();

    build(abi ? [`-PreactNativeArchitectures=${abi}`] : []);
    run(
      'adb',
      onPhone(
        'install',
        '-r',
        '-d',
        path.join(apkDirectory, 'debug/app-debug.apk'),
      ),
    );
    state.devices[serial] = { ...state.devices[serial], fingerprint };
    saveState(file, state);
  } else {
    console.log('The development build on this phone is up to date.');
  }

  // Metro listens on 8081 inside; the host sees it on METRO_HOST_PORT.
  const hostPort = process.env.METRO_HOST_PORT ?? '8081';

  run('adb', onPhone('reverse', 'tcp:8081', `tcp:${hostPort}`));

  const envFile = path.join(root, '.env');
  const apiUrl =
    process.env.EXPO_PUBLIC_API_URL ??
    (existsSync(envFile)
      ? readEnvValue(readFileSync(envFile, 'utf8'), 'EXPO_PUBLIC_API_URL')
      : undefined);

  if (apiUrl) {
    console.log(`API: ${apiUrl}`);
    await checkApiUrl(apiUrl);
  } else {
    console.warn(
      'Warning: EXPO_PUBLIC_API_URL is not set in .env or the environment.',
    );
  }

  const clear = needsClearCache({ apiUrl, previous: state.devices[serial] });

  state.devices[serial] = { ...state.devices[serial], apiUrl };
  saveState(file, state);

  process.exit(await startMetro({ clear, serial }));
}
