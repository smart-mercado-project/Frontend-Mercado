import { hasAccessToken } from '@/services/http/api';
import { getActiveSession } from '@/services/offline/shoppingRepository';

export type StartRoute = '/login' | '/basket' | '/home';

/**
 * Where the app opens.
 *
 * A trip in a supermarket is interrupted all the time — a call, a locked
 * screen, the app killed in the background — and coming back to the home
 * screen means hunting for the basket again with a cart full of groceries.
 * So a shopper with a purchase in progress lands on it.
 *
 * A session only exists once the shopper set a ceiling or added the first
 * item, which is why its mere presence is enough to resume.
 */
export async function resolveStartRoute(): Promise<StartRoute> {
  if (!hasAccessToken()) return '/login';

  try {
    return (await getActiveSession()) ? '/basket' : '/home';
  } catch {
    // A failed request must not strand a signed-in shopper at the splash.
    return '/home';
  }
}
