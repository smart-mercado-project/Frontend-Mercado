// Android tasks that work the same on a host with the SDK and inside the Dev
// Container: check the toolchain, download the SDK packages React Native asks
// for, build, and drive a phone over ADB. See docs/development/android.md.

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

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

/** Where the ADB server is, whether it answers, and which devices it sees. */
function adbStatus() {
  const socket = process.env.ADB_SERVER_SOCKET;
  const text = output('adb', ['devices', '-l']);

  if (text === null) {
    return { ok: false, message: 'adb is not installed or not on PATH.' };
  }

  if (/cannot connect|failed to connect|Connection refused/i.test(text)) {
    return {
      ok: false,
      message: socket
        ? `Nothing answers at ${socket}. Start the ADB bridge on the host ` +
          '(.devcontainer/adb/start-bridge.sh on Linux, start-bridge.cmd on ' +
          'Windows) and keep it open. For Wi-Fi debugging without it, run adb ' +
          'as "env -u ADB_SERVER_SOCKET adb".'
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

  const all = text
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    ok: true,
    socket,
    phones: all.filter((line) => /\sdevice(\s|$)/.test(line)),
    unauthorized: all.filter((line) => /\sunauthorized(\s|$)/.test(line)),
  };
}

function requireDevice() {
  const adb = adbStatus();

  if (!adb.ok) fail(adb.message);
  if (adb.unauthorized.length > 0) {
    fail(
      'The phone is attached but unauthorized: accept the USB debugging prompt on it.',
    );
  }
  if (adb.phones.length === 0) {
    fail('No device. Plug the phone in with USB debugging on.');
  }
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
    const where = adb.socket ? `through ${adb.socket}` : 'local server';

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
    './gradlew',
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

  run('mkdir', ['-p', target]);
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
