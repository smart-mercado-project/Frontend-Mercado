import * as Notifications from 'expo-notifications';
import { useRouter, useSegments } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';

// How a notification shows while the app is open. Set here because this module
// is imported by the root layout, so it runs once on any launch. Notifications
// are native only, so web skips it.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

// Module level, so a remount does not open the same notification again.
let lastHandledId: string | null = null;

/**
 * Opens the screen a tapped notification points to, whether the tap launched
 * the app or reached it while running. Mount once, after the session is known,
 * and never on web, where expo-notifications cannot read the last response.
 */
export function useNotificationResponses() {
  const router = useRouter();
  // Typed routes claim at least one segment, but the entry route has none.
  const segments: string[] = useSegments();
  const atEntry = segments.length === 0;
  const lastResponse = Notifications.useLastNotificationResponse();

  const open = useCallback(
    (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (lastHandledId === id) return;
      lastHandledId = id;

      // Only routes inside the app: '//host' is a link to another site.
      const url = response.notification.request.content.data?.url;
      if (
        typeof url !== 'string' ||
        !url.startsWith('/') ||
        url.startsWith('//')
      ) {
        return;
      }

      // From the entry, replace it so Back does not land on the start screen;
      // elsewhere, navigate so an open /basket is reused instead of stacked.
      if (atEntry) router.replace(url as never);
      else router.navigate(url as never);
    },
    [router, atEntry],
  );

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [open]);

  useEffect(() => {
    if (lastResponse) open(lastResponse);
  }, [lastResponse, open]);
}
