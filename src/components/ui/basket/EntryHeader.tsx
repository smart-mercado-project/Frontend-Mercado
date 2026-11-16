import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ArrowLeftIcon from '@assets/svg/basket/arrow-left.svg';
import BrandBasketIcon from '@assets/svg/basket/brand-basket.svg';
import { FocusedStatusBar } from '@/components/ui/shared/FocusedStatusBar';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type EntryHeaderProps = {
  title?: string;
  /** Names the active mode, such as 'leitura por câmera'; a screen whose
   * layout already says it goes without. */
  subtitle?: string;
  /** Where the arrow leads, for whoever hears the screen instead of seeing it. */
  backLabel?: string;
  onBack: () => void;
};

/**
 * The top of a screen, painted up behind the status bar so the system's strip
 * is the header's own colour rather than a block of the screen's background.
 * Its icons turn light to read on it. Every header is built on this frame, so
 * they all keep one colour, one height and one edge.
 */
export function HeaderFrame({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.header, { paddingTop: spacing.md + insets.top }]}
      testID={testID}
    >
      <FocusedStatusBar style="light" />
      {children}
    </View>
  );
}

/**
 * The mark's drawing: a 74-point canvas with the basket's visible ink from
 * 25 to 49 across and 23.8 to 43.8 down. The shadow below it keeps the ink
 * above the canvas's middle.
 */
const MARK_CANVAS = 74;
const MARK_INK = { left: 25.04, top: 23.77, bottom: 43.79 };
/** The canvas as drawn in a header, and the height it may take there. */
const MARK_SIZE = 88;
const MARK_ROOM = 58;
const markScale = MARK_SIZE / MARK_CANVAS;

/**
 * The app's mark, a basket on a canvas that leaves room for its shadow. The
 * mark takes less height than its canvas, which sets the height of every
 * header; beside other content it also gives back the room the shadow takes
 * on its sides.
 */
export function BrandMark({ inline = false }: { inline?: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, inline && styles.inlineMark]}
    >
      <BrandBasketIcon height={MARK_SIZE} width={MARK_SIZE} />
    </View>
  );
}

export function EntryHeader({
  title = 'Adicionar produto',
  subtitle,
  backLabel = 'Voltar para o carrinho',
  onBack,
}: EntryHeaderProps) {
  return (
    <HeaderFrame testID="entry-header">
      <View style={styles.lead}>
        <Pressable
          accessibilityLabel={backLabel}
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ArrowLeftIcon />
        </Pressable>
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <BrandMark />
    </HeaderFrame>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderBottomColor: colors.brand.deep,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  lead: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  mark: {
    marginVertical: -(MARK_SIZE - MARK_ROOM) / 2,
    // Centres the ink, not the canvas, on the row, so the basket lines up
    // with the text beside it.
    transform: [
      {
        translateY:
          (MARK_CANVAS / 2 - (MARK_INK.top + MARK_INK.bottom) / 2) * markScale,
      },
    ],
  },
  inlineMark: { marginHorizontal: -MARK_INK.left * markScale },
  back: {
    alignItems: 'center',
    backgroundColor: colors.surface.inverseControl,
    borderRadius: radii.md,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  titles: { gap: 0 },
  title: {
    color: colors.surface.raised,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.snug,
  },
  subtitle: {
    color: colors.text.inverseSubtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    lineHeight: typography.lineHeight.label,
  },
  pressed: { opacity: 0.65 },
});
