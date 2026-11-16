import { Stack } from 'expo-router';

import { colors } from '@/theme/colors';

/** Each document draws its own header, so the navigator adds none. */
export default function LegalLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.surface.canvas },
      }}
    />
  );
}
