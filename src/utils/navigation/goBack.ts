import { router, type Href } from 'expo-router';

/**
 * A back arrow that works even when there is nothing behind it.
 *
 * Several screens are reached by replacing the stack rather than pushing onto
 * it — signing in lands straight on the purchase in progress — so the history
 * can be empty under a screen that still shows a way out. Asking the
 * navigator to go back there throws 'GO_BACK was not handled', and on web the
 * browser answers with the page before the app, which is the login screen.
 *
 * Each caller names where back means for it, so a shopper who entered through
 * the side door still leaves through the front.
 */
export function goBack(fallback: Href): void {
  if (router.canGoBack()) {
    router.back();

    return;
  }

  router.replace(fallback);
}
