import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type AuthCheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function AuthCheckbox({ label, checked, onChange }: AuthCheckboxProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={6}
      onPress={() => onChange(!checked)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? (
          <Ionicons color={colors.brand.primary} name="checkmark" size={14} />
        ) : null}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 32,
  },
  box: {
    alignItems: 'center',
    backgroundColor: colors.inverse.field,
    borderColor: colors.inverse.border,
    borderRadius: radii.sm / 2,
    borderWidth: borderWidths.medium,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  boxChecked: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.action,
  },
  label: {
    color: colors.inverse.textMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
  },
  pressed: { opacity: 0.7 },
});
