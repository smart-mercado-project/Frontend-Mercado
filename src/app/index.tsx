import { Redirect, Stack } from 'expo-router';

export default function IndexRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Redirect href="/login" />
    </>
  );
}
