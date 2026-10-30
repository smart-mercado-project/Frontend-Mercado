import { spawnSync } from 'node:child_process';

/**
 * expo-doctor without its installed-versions check.
 *
 * That check compares the project with the newest patch Expo has published,
 * so CI failed whenever Expo shipped one, with no change in this repository.
 * The other checks still run; updating Expo's patches stays a deliberate
 * `npx expo install --check`. The variable is set here rather than inline in
 * package.json so the script runs the same on Windows.
 */
const { status } = spawnSync('npx', ['expo-doctor', ...process.argv.slice(2)], {
  env: { ...process.env, EXPO_DOCTOR_SKIP_DEPENDENCY_VERSION_CHECK: '1' },
  shell: process.platform === 'win32',
  stdio: 'inherit',
});

process.exit(status ?? 1);
