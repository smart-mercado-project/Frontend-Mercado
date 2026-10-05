import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

export type AuthMode = 'login' | 'register';

type AuthModeSwitchProps = {
  prompt: string;
  mode: AuthMode;
  onChange: (mode: AuthMode) => void;
};

const options: { mode: AuthMode; label: string }[] = [
  { mode: 'login', label: 'Entrar' },
  { mode: 'register', label: 'Criar conta' },
];

export function AuthModeSwitch({
  prompt,
  mode,
  onChange,
}: AuthModeSwitchProps) {
  return (
    <View style={styles.container}>
      <View style={styles.divider} />
      <Text style={styles.prompt}>{prompt.toUpperCase()}</Text>
      <View accessibilityRole="tablist" style={styles.track}>
        {options.map((option) => {
          const isActive = option.mode === mode;

          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              key={option.mode}
              onPress={() => {
                if (!isActive) onChange(option.mode);
              }}
              style={({ pressed }) => [
                styles.option,
                isActive && styles.optionActive,
                pressed && !isActive && styles.pressed,
              ]}
            >
              <Text style={[styles.label, isActive && styles.labelActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  divider: {
    borderColor: colors.inverse.divider,
    borderStyle: 'dashed',
    borderTopWidth: borderWidths.thin,
    marginBottom: spacing.xs,
  },
  prompt: {
    color: colors.gold.copper,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    textAlign: 'center',
  },
  track: {
    backgroundColor: colors.inverse.field,
    borderColor: colors.inverse.border,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs + 2,
  },
  option: {
    alignItems: 'center',
    borderRadius: radii.md,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
  },
  optionActive: { backgroundColor: colors.gold.action },
  label: {
    color: colors.inverse.textMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  labelActive: {
    color: colors.brand.primary,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.7 },
});
