import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { QueryProvider } from '@/providers/QueryProvider';
import { DevicePreview } from '@/dev/DevicePreview';

export default function RootLayout() {
  return (
    <QueryProvider>
      <DevicePreview>
        <StatusBar style="dark" />
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack>
      </DevicePreview>
    </QueryProvider>
  );
}
