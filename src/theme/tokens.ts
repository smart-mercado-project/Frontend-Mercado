import { Platform } from 'react-native';

import { colors } from '@/theme/colors';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  '2xl': 32,
  pill: 999,
} as const;

export const borderWidths = {
  thin: 1,
  medium: 1.5,
  thick: 2,
} as const;

export const typography = {
  family: {
    body: Platform.select({
      ios: 'System',
      android: 'sans-serif',
      default: 'sans-serif',
    }),
    display: Platform.select({
      ios: 'System',
      android: 'sans-serif',
      default: 'sans-serif',
    }),
  },
  size: {
    micro: 10,
    label: 11,
    caption: 12,
    meta: 13,
    bodySmall: 14,
    body: 16,
    subtitle: 18,
    title: 22,
    display: 28,
    hero: 40,
    amount: 52,
    /** Cart total on the budget header. */
    total: 34,
    /** Remaining balance beside it. */
    balance: 26,
  },
  lineHeight: {
    micro: 15,
    label: 16.5,
    caption: 16,
    meta: 19.5,
    bodySmall: 20,
    body: 24,
    subtitle: 24,
    title: 28,
    display: 34,
    hero: 46,
    amount: 58,
    total: 34,
    balance: 26,
  },
  weight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    heavy: '800',
  },
  letterSpacing: {
    snug: -0.4,
    tight: -0.3,
    loose: 0.35,
    /** Tightening the large budget figures carry in the design. */
    hero: -0.85,
    /** Tracking for the small uppercase labels on the entry screens. */
    caps: 0.5,
    wide: 1,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: colors.brand.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 2,
  },
  action: {
    shadowColor: colors.gold.action,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
  },
  /** Floating pill that switches between capture and manual entry. */
  floating: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 6,
  },
  sheet: {
    shadowColor: colors.brand.primary,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
  },
  /** The bottom bar lifting off the screen below it. */
  navigation: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 8,
  },
  /** Gold glow under the raised purchase button. */
  navigationAction: {
    shadowColor: colors.gold.action,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 10,
  },
} as const;

export const theme = {
  colors,
  spacing,
  radii,
  borderWidths,
  typography,
  shadows,
} as const;
