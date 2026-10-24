import { Redirect, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/colors';
import {
  resolveStartRoute,
  type StartRoute,
} from '@/utils/navigation/startRoute';

/**
 * The entry decides where the app opens: the login screen, the purchase in
 * progress, or the home screen. While it decides, it holds the brand colour
 * the splash was showing, so the hand-off is not a white flash.
 */
export default function IndexRoute() {
  const [route, setRoute] = useState<StartRoute>();

  useEffect(() => {
    let active = true;

    void resolveStartRoute().then((resolved) => {
      if (active) setRoute(resolved);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {route ? <Redirect href={route} /> : <View style={styles.holding} />}
    </>
  );
}

const styles = StyleSheet.create({
  holding: { backgroundColor: colors.brand.primary, flex: 1 },
});
