const REFRESH_KEY = 'refresh_token';

/**
 * expo-secure-store is native only: on web every call lands on a stub and
 * throws, which took down sign-in as soon as the tokens came back. The web
 * target is how the team reviews screens on a desktop, so it gets a storage
 * the browser actually has.
 *
 * localStorage is not the keychain, and nothing in the app should ever treat
 * it as one. It holds the refresh token only for the browser build, which is
 * a review surface; the shipped app is native and keeps using the keychain.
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

export async function saveRefreshToken(token: string): Promise<void> {
  inMemory = token;

  try {
    store()?.setItem(REFRESH_KEY, token);
  } catch {
    // A tab that cannot persist still finishes its own session.
  }
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return store()?.getItem(REFRESH_KEY) ?? inMemory;
  } catch {
    return inMemory;
  }
}

export async function clearRefreshToken(): Promise<void> {
  inMemory = null;

  try {
    store()?.removeItem(REFRESH_KEY);
  } catch {
    // Nothing kept it, so nothing is left to clear.
  }
}
