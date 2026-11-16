import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getActiveSession } from '@/services/offline/shoppingRepository';
import { colors } from '@/theme/colors';
import { startFromCartLine } from '@/utils/compare/compareCartLine';

/**
 * Comparing lives in the add screen now, where the camera is. This address
 * stays for links made before: it opens the comparison for the cart line it
 * names, or just the add screen when that line is gone.
 */
export default function CompareScreen() {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const open = async () => {
      try {
        const session = await getActiveSession();
        const item = session?.items.find((line) => line.id === itemId);

        if (active && session && item) startFromCartLine(item, session.id);
      } catch {
        // Without the purchase there is nothing to compare against; the add
        // screen still opens.
      } finally {
        if (active) router.replace('/basket/add-item');
      }
    };

    void open();

    return () => {
      active = false;
    };
  }, [itemId, router]);

  return (
    <View style={styles.screen}>
      <ActivityIndicator color={colors.brand.secondary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: colors.surface.canvas,
    flex: 1,
    justifyContent: 'center',
  },
});
