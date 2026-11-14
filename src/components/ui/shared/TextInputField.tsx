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
import { useState, type ReactNode } from 'react';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type TextInputFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  errorMessage?: string;
  helperText?: string;
  /** Rendered inside the field, before the text (an icon, for instance). */
  leading?: ReactNode;
  /** Rendered inside the field, after the text (a visibility toggle). */
  trailing?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  labelStyle?: StyleProp<TextStyle>;
  fieldStyle?: StyleProp<ViewStyle>;
};

export function TextInputField({
  label,
  errorMessage,
  helperText,
  leading,
  trailing,
  containerStyle,
  inputStyle,
  labelStyle,
  fieldStyle,
  ...textInputProps
}: TextInputFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(errorMessage);
  const { onBlur, onFocus, ...inputProps } = textInputProps;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[styles.label, labelStyle]}>{label}</Text>
      <View
        style={[
          styles.field,
          isFocused && !hasError && styles.fieldFocused,
          hasError && styles.fieldError,
          fieldStyle,
        ]}
      >
        {leading}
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
          placeholderTextColor={colors.text.placeholder}
          selectionColor={colors.brand.secondary}
          style={[
            styles.input,
            inputStyle,
            // The placeholder takes the input's weight; keep it regular.
            !inputProps.value && styles.inputEmpty,
          ]}
        />
        {trailing}
      </View>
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
  field: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.md,
  },
  fieldError: { borderColor: colors.status.danger },
  fieldFocused: {
    borderColor: colors.brand.secondary,
    borderWidth: borderWidths.medium,
  },
  input: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    paddingVertical: spacing.md,
  },
  inputEmpty: { fontWeight: typography.weight.regular },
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
