import { useIsFocused } from 'expo-router';
import { StatusBar, type StatusBarStyle } from 'expo-status-bar';

/**
 * The status bar icons for the screen on top. Screens under it in the stack
 * stay mounted, so a status bar they kept would win over the one the shopper
 * is looking at; this one exists only while its screen is focused, and the
 * app's default (dark icons, in the root layout) returns when it leaves.
 */
export function FocusedStatusBar({ style }: { style: StatusBarStyle }) {
  return useIsFocused() ? <StatusBar style={style} /> : null;
}
