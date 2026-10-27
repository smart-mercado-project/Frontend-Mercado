import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * What npm run dev remembers per phone: the native fingerprint of the
 * development build installed on it, and the API URL the last bundle used.
 * Kept under node_modules/.cache, so it is local and never committed.
 */
export function stateFile(root) {
  return path.join(root, 'node_modules/.cache/mercado-dev/state.json');
}

export function loadState(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { devices: {} };
  }
}

export function saveState(file, state) {
  if (!existsSync(path.dirname(file))) {
    mkdirSync(path.dirname(file), { recursive: true });
  }
  writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * A build is needed when the app is not on the phone, or when the native side
 * changed since the build that is: JavaScript alone reaches it through Metro.
 */
export function needsBuild({ installed, fingerprint, previous }) {
  return !installed || previous?.fingerprint !== fingerprint;
}

/**
 * EXPO_PUBLIC_* values are inlined into the bundle, so a new one needs a clean
 * one. The first run cleans too: Metro's cache may hold a bundle made by hand
 * with another value.
 */
export function needsClearCache({ apiUrl, previous }) {
  return previous?.apiUrl !== apiUrl;
}
