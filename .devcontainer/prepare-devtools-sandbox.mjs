import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const isContainer =
  existsSync('/.dockerenv') || existsSync('/run/.containerenv');

if (process.platform !== 'linux' || !isContainer) {
  process.exit(0);
}

const require = createRequire(import.meta.url);
const debuggerShellPackagePath =
  require.resolve('@react-native/debugger-shell/package.json');
const debuggerShellManifest = path.join(
  path.dirname(debuggerShellPackagePath),
  'bin',
  'react-native-devtools',
);

console.log('Preparing React Native DevTools sandbox...');

try {
  execFileSync(require('fb-dotslash'), ['--', 'fetch', debuggerShellManifest], {
    stdio: 'inherit',
  });
} catch {
  console.warn(
    'Could not pre-download React Native DevTools; Expo will continue starting.',
  );
  process.exit(0);
}

const cachePath = path.join(homedir(), '.cache', 'dotslash');
const sandboxPaths = execFileSync(
  'find',
  [
    cachePath,
    '-type',
    'f',
    '-path',
    '*/React Native DevTools-linux-*/chrome-sandbox',
    '-print',
  ],
  { encoding: 'utf8' },
)
  .trim()
  .split('\n')
  .filter(Boolean);

if (sandboxPaths.length === 0) {
  throw new Error(
    `React Native DevTools downloaded, but chrome-sandbox was not found under ${cachePath}.`,
  );
}

for (const sandboxPath of sandboxPaths) {
  execFileSync('sudo', ['-n', 'chown', 'root:root', sandboxPath], {
    stdio: 'inherit',
  });
  execFileSync('sudo', ['-n', 'chmod', '4755', sandboxPath], {
    stdio: 'inherit',
  });

  const { gid, mode, uid } = lstatSync(sandboxPath);
  if (uid !== 0 || gid !== 0 || (mode & 0o7777) !== 0o4755) {
    throw new Error(
      `Could not configure the sandbox helper at ${sandboxPath}.`,
    );
  }
}
