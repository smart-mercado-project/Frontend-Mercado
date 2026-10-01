import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useState } from 'react';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type TextInputFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  errorMessage?: string;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function TextInputField({
  label,
  errorMessage,
  helperText,
  containerStyle,
  inputStyle,
  ...textInputProps
}: TextInputFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(errorMessage);
  const { onBlur, onFocus, ...inputProps } = textInputProps;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={textInputProps.accessibilityLabel ?? label}
        accessibilityHint={
          errorMessage ?? helperText ?? textInputProps.accessibilityHint
        }
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        placeholderTextColor={colors.text.muted}
        selectionColor={colors.brand.secondary}
        style={[
          styles.input,
          isFocused && !hasError && styles.inputFocused,
          hasError && styles.inputError,
          inputStyle,
        ]}
      />
      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errorMessage}
        </Text>
      ) : helperText ? (
        <Text style={styles.helper}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  input: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    minHeight: 50,
    paddingHorizontal: spacing.md,
  },
  inputError: { borderColor: colors.status.danger },
  inputFocused: {
    borderColor: colors.brand.secondary,
    borderWidth: borderWidths.medium,
  },
  helper: {
    color: colors.text.muted,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
});
