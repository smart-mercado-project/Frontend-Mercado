import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { pushDevicesService } from './push-devices.service';

// A push failure never blocks signing in or out, so every call below swallows
// its errors: the worst case is a device that misses reminders.

let signedIn = false;
let registeredToken: string | null = null;
let tokenListener: { remove: () => void } | null = null;

/** Android shows a notification only on an existing channel. */
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Geral',
    // eslint-disable-next-line import/namespace -- exported by expo-notifications, but the lint resolver misses it
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function send(token: string): Promise<void> {
  if (!signedIn || registeredToken === token) return;
  try {
    await pushDevicesService.register(token);
    // Signed out while the request was in flight: undo it, or the next
    // account on this phone would get the previous one's reminders.
    if (signedIn) registeredToken = token;
    else await pushDevicesService.unregister(token);
  } catch {}
}

/** Called once there is a session: after login, sign-up and session restore. */
export async function startPushRegistration(): Promise<void> {
  signedIn = true;
  // A new sign-in may be another account, so the token is sent again.
  registeredToken = null;
  try {
    // The only listener for token changes, so a rotated token reaches the backend.
    if (!tokenListener) {
      tokenListener = Notifications.addPushTokenListener((t) => {
        if (typeof t.data === 'string') void send(t.data);
      });
    }
    if (!Device.isDevice) return;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    // Permission can come granted without the prompt (Android 12 and older).
    await ensureChannel();
    const { data } = await Notifications.getDevicePushTokenAsync();
    await send(data);
  } catch {}
}

/** Called when permission is granted after the shopper is already signed in. */
export function syncPushToken(token: string): Promise<void> {
  return send(token);
}

/** Called before logout(), since the request still needs the access token. */
export async function stopPushRegistration(): Promise<void> {
  signedIn = false;
  tokenListener?.remove();
  tokenListener = null;

  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  try {
    await pushDevicesService.unregister(token);
  } catch {}
}
