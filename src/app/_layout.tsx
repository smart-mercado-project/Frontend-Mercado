import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { DevicePreview } from '@/dev/DevicePreview';
import { useNotificationResponses } from '@/hooks/useNotificationResponses';
import { QueryProvider } from '@/providers/QueryProvider';
import { SessionGate } from '@/providers/SessionGate';
import { registerAuthHandlers } from '@/services/domains/auth/auth.service';
import { setUnauthorizedHandler } from '@/services/http/api';

registerAuthHandlers();

setUnauthorizedHandler(() => {
  router.replace('/login');
});

/**
 * A launch that carries no route starts at the entry screen rather than at
 * whichever screen happens to be declared first.
 */
export const unstable_settings = { initialRouteName: 'index' };

/**
 * Rendered inside SessionGate, so a tapped notification is only opened once
 * the session is known and the Stack it navigates in has mounted. Not on web,
 * where expo-notifications throws reading the last response.
 */
function NotificationResponses() {
  useNotificationResponses();
  return null;
}

export default function RootLayout() {
  return (
    <QueryProvider>
      {/* Tracks the keyboard frame by frame, so fields and sheets stay above
          it on Android's edge-to-edge windows as well. */}
      <KeyboardProvider>
        <DevicePreview>
          <StatusBar style="dark" />
          <SessionGate>
            <Stack>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="basket" options={{ headerShown: false }} />
              <Stack.Screen name="history" options={{ headerShown: false }} />
              <Stack.Screen name="legal" options={{ headerShown: false }} />
            </Stack>
            {Platform.OS !== 'web' && <NotificationResponses />}
          </SessionGate>
        </DevicePreview>
      </KeyboardProvider>
    </QueryProvider>
  );
}
