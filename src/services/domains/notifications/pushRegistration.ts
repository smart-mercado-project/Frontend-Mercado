import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { pushDevicesService } from './push-devices.service';

let signedIn = false;
let registeredToken: string | null = null;
let tokenListener: { remove: () => void } | null = null;

async function send(token: string): Promise<void> {
  if (!signedIn || registeredToken === token) return;
  try {
    await pushDevicesService.register(token);
    registeredToken = token;
  } catch (e) {
    // Aldri la dette stoppe innloggingen
    console.warn('Push register failed', e);
  }
}

/** Kalles når brukeren har en sesjon: etter login, register og restoreSession. */
export async function startPushRegistration(): Promise<void> {
  signedIn = true;
  registeredToken = null; // ny innlogging: send på nytt (kan være en annen bruker)
  try {
    if (!tokenListener) {
      tokenListener = Notifications.addPushTokenListener((t) => {
        if (typeof t.data === 'string') void send(t.data);
      });
    }
    if (!Device.isDevice) return;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    await send(data);
  } catch (e) {
    console.warn('Push start failed', e);
  }
}

/** Kalles hvis brukeren gir tillatelse etter at hen allerede er innlogget. */
export function syncPushToken(token: string): Promise<void> {
  return send(token);
}

/** Kalles FØR logout() i auth.service, siden kallet trenger access token. */
export async function stopPushRegistration(): Promise<void> {
  signedIn = false;
  tokenListener?.remove();
  tokenListener = null;

  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  try {
    await pushDevicesService.unregister(token);
  } catch (e) {
    console.warn('Push unregister failed', e);
  }
}
