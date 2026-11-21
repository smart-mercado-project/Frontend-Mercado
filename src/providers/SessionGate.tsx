import { useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type PropsWithChildren } from 'react';

import { restoreSession } from '@/services/domains/auth/auth.service';
import { startPushRegistration } from '@/services/domains/notifications/pushRegistration';
import { hasAccessToken } from '@/services/http/api';

void SplashScreen.preventAutoHideAsync();

/**
 * Segments a visitor without a session may reach: the entry route, the login
 * screen, everything under `(auth)`, and the policy and terms.
 *
 * The documents have to be public because the place they are read from is
 * sign-up, where by definition there is no session yet. Sending that visitor
 * to the login screen would mean asking them to accept what they were not
 * allowed to read.
 */
const PUBLIC_SEGMENTS = new Set(['login', '(auth)', 'legal']);

const isPublicRoute = (segments: string[]) =>
  segments.length === 0 || PUBLIC_SEGMENTS.has(segments[0]);

/**
 * Decides where the app may be before any screen renders.
 *
 * The entry used to be decided by the `/` route alone, so it only applied when
 * the app happened to start there: a launch that resolves to another route
 * landed inside the tabs with no session, and the shopper only reached the
 * login screen once a request came back 401.
 *
 * The access token lives in memory, so a cold start restores it from the
 * refresh token in the keychain before deciding.
 */
export function SessionGate({ children }: PropsWithChildren) {
  const router = useRouter();
  const segments = useSegments();
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    let active = true;

    const restore = async () => {
      const hasSession = await restoreSession();
      if (hasSession) void startPushRegistration();

      if (!active) return;

      setRestored(true);
      await SplashScreen.hideAsync();
    };

    void restore();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!restored) return;
    if (hasAccessToken() || isPublicRoute(segments)) return;

    router.replace('/login');
  }, [restored, segments, router]);

  // The splash screen stands in until the session is known, so no protected
  // screen is ever painted for a visitor who is about to be sent to login.
  if (!restored) return null;

  return <>{children}</>;
}
