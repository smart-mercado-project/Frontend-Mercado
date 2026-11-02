import { Tabs } from 'expo-router';

import { MercadoTabBar } from '@/components/ui/navigation';
import { NotificationPrompt } from '@/components/ui/notifications/NotificationPrompt';

export default function TabLayout() {
  return (
    <>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigateToTab }) => (
          <MercadoTabBar navigateToTab={navigateToTab} state={state} />
        )}
      >
        <Tabs.Screen name="home" options={{ title: 'Início' }} />
        <Tabs.Screen name="settings" options={{ title: 'Perfil' }} />
        {/* Kept reachable at /ui-kit for review, but off the shopper's bar. */}
        <Tabs.Screen name="ui-kit" options={{ title: 'UI Kit' }} />
      </Tabs>
      <NotificationPrompt />
    </>
  );
}
