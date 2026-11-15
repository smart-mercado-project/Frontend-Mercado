import { Platform } from 'react-native';

/**
 * Whether shopping changes go through the offline queue. Off by default: the
 * queue sends IDs made on the device, and until Backend-Mercado #41 makes the
 * API honour them the server would number new lines itself, so a line added
 * offline and then edited would point at an ID the server does not know.
 * Turn it on with EXPO_PUBLIC_OFFLINE_QUEUE=on once #41 is deployed.
 *
 * Always off on the web: the queue is for the phone in the store, and the web
 * bundle has no local database (see `sqliteModule.web.ts`).
 *
 * Read when called rather than at import, as Expo inlines the variable and
 * tests set it per case.
 */
export function isOfflineQueueEnabled(): boolean {
  return (
    Platform.OS !== 'web' && process.env.EXPO_PUBLIC_OFFLINE_QUEUE === 'on'
  );
}
