import { useCallback, useEffect, useState } from 'react';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import {
  ensureChannel,
  syncPushToken,
} from '@/services/domains/notifications/pushRegistration';

type PermissionState = 'undetermined' | 'granted' | 'denied';

/** Notification permission, the Android channel and the device token. */
export function usePushNotifications() {
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [ready, setReady] = useState(false);

  const registerToken = useCallback(async () => {
    await ensureChannel();
    const { data } = await Notifications.getDevicePushTokenAsync(); // FCM token
    void syncPushToken(data);
    return data;
  }, []);

  // On launch: only read the status. A granted token is already sent by
  // startPushRegistration when the session starts.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const current = await Notifications.getPermissionsAsync();
        if (!active) return;
        if (current.status === 'granted') {
          setPermission('granted');
        } else if (current.status === 'denied') {
          setPermission('denied');
        }
      } catch {
        // Push is optional; the app works the same without it.
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Called once the shopper has read the explanation.
  const enable = useCallback(async () => {
    try {
      if (!Device.isDevice) return null;
      await ensureChannel();

      const current = await Notifications.getPermissionsAsync();
      let status = current.status;
      if (status !== 'granted') {
        status = (await Notifications.requestPermissionsAsync()).status;
      }

      if (status !== 'granted') {
        setPermission('denied');
        return null; // Declined: the app carries on as usual.
      }

      setPermission('granted');
      return await registerToken();
    } catch {
      return null;
    }
  }, [registerToken]);

  return { permission, ready, enable };
}
