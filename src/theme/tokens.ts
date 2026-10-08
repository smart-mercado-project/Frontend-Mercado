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
    caption: 12,
    bodySmall: 14,
    body: 16,
    subtitle: 18,
    title: 22,
    display: 28,
    hero: 40,
    amount: 52,
  },
  lineHeight: {
    caption: 16,
    bodySmall: 20,
    body: 24,
    subtitle: 24,
    title: 28,
    display: 34,
    hero: 46,
    amount: 58,
  },
  weight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    heavy: '800',
  },
  letterSpacing: {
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
  sheet: {
    shadowColor: colors.brand.primary,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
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
