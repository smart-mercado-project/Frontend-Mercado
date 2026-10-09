import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet } from 'react-native';
import type { ComponentProps } from 'react';

import { TextInputField } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type RecoveryTextFieldProps = ComponentProps<typeof TextInputField> & {
  icon: IoniconName;
};

/** TextInputField dressed for the wine surfaces of the recovery screens. */
export function RecoveryTextField({ icon, ...props }: RecoveryTextFieldProps) {
  return (
    <TextInputField
      {...props}
      fieldStyle={styles.field}
      inputStyle={styles.input}
      labelStyle={styles.label}
      leading={<Ionicons color={colors.gold.champagne} name={icon} size={18} />}
    />
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.gold.champagne,
    fontSize: typography.size.caption,
    letterSpacing: 0.6,
  },
  field: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.secondary,
  },
  input: { color: colors.surface.canvas },
});
