import Ionicons from '@react-native-vector-icons/ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SignUpFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  errorMessage?: string;
  isPassword?: boolean;
};

export function SignUpField({
  label,
  icon,
  errorMessage,
  isPassword = false,
  onBlur,
  onFocus,
  accessibilityHint,
  ...inputProps
}: SignUpFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const hasError = Boolean(errorMessage);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.field,
          isFocused && !hasError && styles.fieldFocused,
          hasError && styles.fieldError,
        ]}
      >
        <View style={styles.iconChip}>
          <Ionicons color={colors.gold.champagne} name={icon} size={17} />
        </View>
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          accessibilityHint={errorMessage ?? accessibilityHint}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={colors.surface.canvas + '66'}
          secureTextEntry={
            isPassword ? !isPasswordVisible : inputProps.secureTextEntry
          }
          selectionColor={colors.gold.champagne}
          style={styles.input}
        />
        {isPassword ? (
          <Pressable
            accessibilityLabel={
              isPasswordVisible ? 'Ocultar senha' : 'Mostrar senha'
            }
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
          >
            <Ionicons
              color={colors.gold.champagne}
              name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
              size={18}
            />
          </Pressable>
        ) : null}
      </View>
      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
  },
  field: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.sm,
  },
  fieldFocused: {
    borderColor: colors.gold.champagne,
    borderWidth: borderWidths.medium,
  },
  fieldError: { borderColor: colors.status.danger },
  iconChip: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.gold.deep,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  input: {
    color: colors.surface.canvas,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    outlineWidth: 0,
    paddingVertical: spacing.md,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
});
