import { StyleSheet, Text, View } from 'react-native';

import { adsSupport, loadAdsModule } from '@/services/ads/adSupport';
import {
  AD_SLOTS_ENABLED,
  bannerUnitId,
  type AdSlotName,
} from '@/services/ads/adUnits';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type AdSlotProps = { slot: AdSlotName };

/**
 * A banner on a discovery screen, and nowhere else.
 *
 * The rule the revenue model settled on is that nothing paid may enter a
 * ranking, a verdict or a substitution suggestion, so this component belongs
 * only on screens where the shopper is looking rather than deciding: Home
 * before a purchase, the empty cart, and a purchase just completed. A test
 * fails the build if it appears anywhere else.
 *
 * It is drawn so it cannot pass for the app: the word sits above the card
 * rather than inside it, and the dashed, hatched frame looks like nothing
 * else here. A sponsored card shaped like a product card is the failure the
 * whole model is written to avoid.
 *
 * Nothing renders when the slot is switched off, or on web and in Expo Go
 * where the SDK does not exist. An empty frame labelled PUBLICIDADE would
 * promise an ad the screen cannot show.
 */
export function AdSlot({ slot }: AdSlotProps) {
  const support = adsSupport();

  if (!AD_SLOTS_ENABLED[slot] || !support.available) return null;

  const ads = loadAdsModule();

  if (!ads) return null;

  const { BannerAd, BannerAdSize } = ads;

  return (
    <View accessibilityLabel="Publicidade" style={styles.container}>
      <Text style={styles.label}>Publicidade</Text>
      <View style={styles.frame}>
        <BannerAd
          // Only the slot's own size: a banner that resizes on arrival would
          // shove the screen's content under the shopper's thumb.
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          unitId={bannerUnitId(slot)}
          requestOptions={{
            // The model rules out targeting by purchase history, and the
            // privacy policy says so. This is where that promise is kept.
            requestNonPersonalizedAdsOnly: true,
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  frame: {
    alignItems: 'center',
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderStyle: 'dashed',
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingVertical: spacing.sm,
  },
});
