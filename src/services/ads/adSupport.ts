import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Why ads are off, for a development hint. Shoppers never see this: without
 * support the slot renders nothing at all, label included.
 */
export type AdsUnavailableReason =
  'disabled-by-env' | 'web' | 'expo-go' | 'native-module-missing';

export type AdsSupport =
  { available: true } | { available: false; reason: AdsUnavailableReason };

type AdsModule = typeof import('react-native-google-mobile-ads');

let loaded: AdsModule | null | undefined;
let decided: AdsSupport | undefined;

/**
 * The SDK is a native module with no web build, so it is required lazily and
 * only where it can exist. Importing it from a module the web bundle reaches
 * would take the whole bundle down.
 */
export function loadAdsModule(): AdsModule | null {
  if (loaded !== undefined) return loaded;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('react-native-google-mobile-ads') as AdsModule;
  } catch {
    loaded = null;
  }

  return loaded;
}

function decide(): AdsSupport {
  if (process.env.EXPO_PUBLIC_ADS === 'off') {
    return { available: false, reason: 'disabled-by-env' };
  }
  if (Platform.OS === 'web') return { available: false, reason: 'web' };
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { available: false, reason: 'expo-go' };
  }
  if (loadAdsModule() === null) {
    return { available: false, reason: 'native-module-missing' };
  }

  return { available: true };
}

/** Decided once: nothing about it changes while the app runs. */
export function adsSupport(): AdsSupport {
  decided ??= decide();

  return decided;
}
