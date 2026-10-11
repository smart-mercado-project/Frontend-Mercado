import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DevicePreview } from '@/dev/DevicePreview';
import { QueryProvider } from '@/providers/QueryProvider';
import { registerAuthHandlers } from '@/services/domains/auth/auth.service';
import { setUnauthorizedHandler } from '@/services/http/api';

registerAuthHandlers();

setUnauthorizedHandler(() => {
  router.replace('/login');
});

export default function RootLayout() {
  return (
    <QueryProvider>
      <DevicePreview>
        <StatusBar style="dark" />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="basket" options={{ headerShown: false }} />
        </Stack>
      </DevicePreview>
    </QueryProvider>
  );
}
