/**
 * Which banner each discovery slot asks for.
 *
 * Google's public test unit is the default everywhere, and the real ones
 * arrive only through the environment of a release build. A real unit id in
 * the repository would serve live ads to anyone running the app from source
 * and count their taps as revenue, which is how an AdMob account gets closed.
 *
 * The id is written out rather than read from the SDK so this module stays
 * importable on web and in Expo Go, where the SDK is not there at all.
 * It is Google's documented sample banner unit.
 */
const TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';

export type AdSlotName = 'home' | 'emptyCart' | 'purchaseCompleted';

const REAL_UNIT_IDS: Record<AdSlotName, string | undefined> = {
  home: process.env.EXPO_PUBLIC_ADMOB_BANNER_HOME,
  emptyCart: process.env.EXPO_PUBLIC_ADMOB_BANNER_EMPTY_CART,
  purchaseCompleted: process.env.EXPO_PUBLIC_ADMOB_BANNER_COMPLETED,
};

/**
 * Whether a slot is shown at all. Turning one off here removes it from the
 * screen: the switch per slot the revenue model asked for, in one place.
 */
export const AD_SLOTS_ENABLED: Record<AdSlotName, boolean> = {
  home: true,
  emptyCart: true,
  purchaseCompleted: true,
};

export function bannerUnitId(slot: AdSlotName): string {
  // The development bundle must never load a real unit.
  if (__DEV__) return TEST_BANNER_UNIT_ID;

  // An absent secret reaches the build as an empty string, not as undefined:
  // that is what the workflow substitutes, and what GitHub gives for a secret
  // nobody registered. Asking for '' would quietly load no ad at all.
  return REAL_UNIT_IDS[slot]?.trim() || TEST_BANNER_UNIT_ID;
}
