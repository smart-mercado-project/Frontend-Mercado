import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';

// Hvordan varsler vises når appen er åpen
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

type PermissionState = 'undetermined' | 'granted' | 'denied';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Geral',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export function usePushNotifications() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionState>('undetermined');

  // Appen ble åpnet ved å trykke på et varsel mens den var lukket
  const lastResponse = Notifications.useLastNotificationResponse();

  const openFromNotification = useCallback(
    (response: Notifications.NotificationResponse) => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    },
    [router],
  );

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
      const { data } = await Notifications.getDevicePushTokenAsync();
      setToken(data);
      return data;
    } catch (e) {
      console.warn('Push setup failed', e);
      return null;
    }
  }, []);

  // Bruker trykker på varsel mens appen kjører
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => sub.remove();
  }, [openFromNotification]);

  // Bruker trykker på varsel mens appen var lukket
  useEffect(() => {
    if (lastResponse) openFromNotification(lastResponse);
  }, [lastResponse, openFromNotification]);

  return { token, permission, enable };
}
