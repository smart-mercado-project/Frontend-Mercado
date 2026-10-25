const REFRESH_KEY = 'refresh_token';

/**
 * What the browser has in place of a keychain.
 *
 * localStorage is not the keychain, and nothing in the app should treat it as
 * one. It holds the refresh token only for the web build, which is how the
 * team reviews screens on a desktop; the shipped app is native and keeps
 * using expo-secure-store.
 *
 * Storage can be absent or refuse to write in a private window, so a failure
 * to persist leaves the session alive for as long as the tab is, instead of
 * taking sign-in down with it.
 */
function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let inMemory: string | null = null;

export async function saveRefreshTokenOnWeb(token: string): Promise<void> {
  inMemory = token;

  try {
    store()?.setItem(REFRESH_KEY, token);
  } catch {
    // A tab that cannot persist still finishes its own session.
  }
}

export async function getRefreshTokenOnWeb(): Promise<string | null> {
  try {
    return store()?.getItem(REFRESH_KEY) ?? inMemory;
  } catch {
    return inMemory;
  }
}

export async function clearRefreshTokenOnWeb(): Promise<void> {
  inMemory = null;

  try {
    store()?.removeItem(REFRESH_KEY);
  } catch {
    // Nothing kept it, so nothing is left to clear.
  }
}
