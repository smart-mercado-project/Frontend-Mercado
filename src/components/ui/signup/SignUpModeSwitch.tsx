import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SignUpModeSwitchProps = {
  active: 'login' | 'signup';
  onSelectLogin: () => void;
  onSelectSignup: () => void;
};

export function SignUpModeSwitch({
  active,
  onSelectLogin,
  onSelectSignup,
}: SignUpModeSwitchProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.question}>Já possui cadastro?</Text>
      <View style={styles.switch}>
        <ModeTab
          active={active === 'login'}
          label="Entrar"
          onPress={onSelectLogin}
        />
        <ModeTab
          active={active === 'signup'}
          label="Criar conta"
          onPress={onSelectSignup}
        />
      </View>
    </View>
  );
}

function ModeTab({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive]}
    >
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderColor: colors.brand.secondary,
    borderStyle: 'dashed',
    borderTopWidth: borderWidths.thin,
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  question: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  switch: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  tab: {
    alignItems: 'center',
    borderRadius: radii.md,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
  },
  tabActive: { backgroundColor: colors.gold.action },
  tabLabel: {
    color: colors.surface.canvas,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  tabLabelActive: { color: colors.text.primary },
});
