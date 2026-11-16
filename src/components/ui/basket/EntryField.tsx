import type { ComponentRef, ReactNode, Ref } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type EntryFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /**
   * 'primary' is the uppercase label the design gives required fields;
   * 'inverse' is the same field over the dark capture screen.
   */
  tone?: 'primary' | 'muted' | 'inverse';
  size?: 'small' | 'medium' | 'large';
  /** Fixed affix rendered inside the input, such as the currency symbol. */
  prefix?: string;
  errorMessage?: string;
  helperText?: string;
  containerStyle?: StyleProp<ViewStyle>;
  /** The input itself, for a form that moves the cursor between fields. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

type FieldTone = NonNullable<EntryFieldProps['tone']>;

/**
 * The label over an entry field, shared with the controls that sit beside the
 * fields (the unit picker), so a row of them reads as one form.
 */
export function FieldLabel({
  tone = 'primary',
  children,
}: {
  tone?: FieldTone;
  children: ReactNode;
}) {
  return (
    <Text
      style={
        tone === 'muted'
          ? styles.labelMuted
          : tone === 'inverse'
            ? styles.labelInverse
            : styles.labelPrimary
      }
    >
      {children}
    </Text>
  );
}

/**
 * Field styling owned by the item entry screens: a canvas-filled input on a
 * white card, with the design's uppercase label for the fields it marks
 * required.
 */
export function EntryField({
  label,
  tone = 'primary',
  size = 'medium',
  prefix,
  errorMessage,
  helperText,
  containerStyle,
  ...inputProps
}: EntryFieldProps) {
  const hasError = Boolean(errorMessage);
  // The placeholder takes the input's weight; a regular one keeps an example
  // from passing for a value.
  const empty = !inputProps.value;

  return (
    <View style={[styles.container, containerStyle]}>
      <FieldLabel tone={tone}>{label}</FieldLabel>

      <View style={styles.inputRow}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          {...inputProps}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          accessibilityHint={
            errorMessage ?? helperText ?? inputProps.accessibilityHint
          }
          placeholderTextColor={
            tone === 'inverse'
              ? colors.inverse.textSubtle
              : colors.text.placeholder
          }
          selectionColor={colors.brand.secondary}
          style={[
            styles.input,
            tone === 'inverse' && styles.inputInverse,
            sizeStyles[size],
            prefix ? styles.inputWithPrefix : null,
            hasError && styles.inputError,
            empty && styles.inputEmpty,
          ]}
        />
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
  labelInverse: {
    color: colors.text.inverseFaint,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    lineHeight: typography.lineHeight.label,
    textTransform: 'uppercase',
  },
  inputInverse: {
    backgroundColor: colors.inverse.raised,
    borderColor: colors.border.inverse,
    color: colors.text.inverse,
  },
  labelPrimary: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
    lineHeight: typography.lineHeight.label,
    textTransform: 'uppercase',
  },
  labelMuted: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.label,
    fontWeight: typography.weight.bold,
    lineHeight: typography.lineHeight.label,
  },
  inputRow: { justifyContent: 'center' },
  input: {
    backgroundColor: colors.surface.canvas,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontWeight: typography.weight.bold,
    paddingHorizontal: spacing.md,
  },
  small: { fontSize: typography.size.caption, minHeight: 34 },
  medium: { fontSize: typography.size.bodySmall, minHeight: 42 },
  large: { fontSize: typography.size.subtitle, minHeight: 50 },
  inputWithPrefix: { paddingLeft: 40 },
  prefix: {
    color: colors.text.subtle,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    left: spacing.md,
    position: 'absolute',
    zIndex: 1,
  },
  inputError: { borderColor: colors.status.danger },
  inputEmpty: { fontWeight: typography.weight.regular },
  helper: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
});

const sizeStyles = {
  small: styles.small,
  medium: styles.medium,
  large: styles.large,
} as const;
