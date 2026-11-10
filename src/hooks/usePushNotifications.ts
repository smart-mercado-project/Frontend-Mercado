import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

import { syncPushToken } from '@/services/domains/notifications/pushRegistration';

// Hvordan varsler vises når appen er åpen
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

// Varselet som sist ble åpnet. Modulnivå, så det overlever at komponenten monteres på nytt.
let lastHandledId: string | null = null;

type PermissionState = 'undetermined' | 'granted' | 'denied';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Geral',
    // eslint-disable-next-line import/namespace -- exported by expo-notifications, but the lint resolver misses it
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

// OBS: bruk denne hooken ÉN gang, i rot-layouten
export function usePushNotifications() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [ready, setReady] = useState(false);

  // Appen ble åpnet ved å trykke på et varsel mens den var lukket
  const lastResponse = Notifications.useLastNotificationResponse();

  const openFromNotification = useCallback(
    (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (lastHandledId === id) return;
      lastHandledId = id;

      const url = response.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) {
        router.push(url as never);
      }
    },
    [router],
  );

  const registerToken = useCallback(async () => {
    await ensureChannel();
    const { data } = await Notifications.getDevicePushTokenAsync(); // FCM-token
    setToken(data);
    void syncPushToken(data);
    return data;
  }, []);

  // Ved oppstart: les status uten å spørre, og hent token hvis den er gitt
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const current = await Notifications.getPermissionsAsync();
        if (!active) return;
        if (current.status === 'granted') {
          setPermission('granted');
          if (Device.isDevice) await registerToken();
        } else if (current.status === 'denied') {
          setPermission('denied');
        }
      } catch (e) {
        console.warn('Push status check failed', e);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [registerToken]);

  // Tokenen kan endre seg mens appen kjører
  useEffect(() => {
    const sub = Notifications.addPushTokenListener((t) => {
      if (typeof t.data === 'string') setToken(t.data);
    });
    return () => sub.remove();
  }, []);

  // Kalles etter at brukeren har sett forklaringen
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
        return null; // avslått: appen fortsetter som vanlig
      }

      setPermission('granted');
      return await registerToken();
    } catch (e) {
      console.warn('Push setup failed', e);
      return null;
    }
  }, [registerToken]);

  // Bruker trykker på varsel mens appen kjører
  useEffect(() => {
    const sub =
      Notifications.addNotificationResponseReceivedListener(
        openFromNotification,
      );
    return () => sub.remove();
  }, [openFromNotification]);

  // Bruker trykker på varsel mens appen var lukket
  useEffect(() => {
    if (lastResponse) openFromNotification(lastResponse);
  }, [lastResponse, openFromNotification]);

  return { token, permission, ready, enable };
}
