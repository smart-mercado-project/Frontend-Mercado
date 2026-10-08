import Ionicons from '@react-native-vector-icons/ionicons';
import { useState, type ComponentProps } from 'react';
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

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type AuthTextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  icon: IoniconName;
  labelTone?: 'accent' | 'default';
  labelAction?: { label: string; onPress: () => void };
  errorMessage?: string;
};

export function AuthTextField({
  label,
  icon,
  labelTone = 'default',
  labelAction,
  errorMessage,
  secureTextEntry,
  onBlur,
  onFocus,
  ...inputProps
}: AuthTextFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const hasError = Boolean(errorMessage);

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text
          style={[styles.label, labelTone === 'accent' && styles.labelAccent]}
        >
          {label.toUpperCase()}
        </Text>
        {labelAction ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={labelAction.onPress}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.labelAction}>{labelAction.label}</Text>
          </Pressable>
        ) : null}
      </View>

      <View
        style={[
          styles.field,
          isFocused && !hasError && styles.fieldFocused,
          hasError && styles.fieldError,
        ]}
      >
        <View style={styles.iconTile}>
          <Ionicons color={colors.gold.action} name={icon} size={18} />
        </View>
        <TextInput
          {...inputProps}
          accessibilityHint={errorMessage ?? inputProps.accessibilityHint}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={colors.inverse.textSubtle}
          secureTextEntry={secureTextEntry && !isRevealed}
          selectionColor={colors.gold.action}
          style={styles.input}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityLabel={isRevealed ? 'Ocultar senha' : 'Mostrar senha'}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setIsRevealed((revealed) => !revealed)}
            style={({ pressed }) => [
              styles.revealButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              color={colors.gold.action}
              name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
              size={20}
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
  container: { gap: spacing.sm },
  labelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text.inverse,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.wide,
  },
  labelAccent: { color: colors.gold.action },
  labelAction: {
    color: colors.gold.copper,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.medium,
  },
  field: {
    alignItems: 'center',
    backgroundColor: colors.inverse.field,
    borderColor: colors.inverse.border,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
  },
  fieldFocused: { borderColor: colors.inverse.borderAccent },
  fieldError: { borderColor: colors.inverse.danger },
  iconTile: {
    alignItems: 'center',
    backgroundColor: colors.inverse.accentSurface,
    borderColor: colors.inverse.borderAccent,
    borderRadius: radii.sm,
    borderWidth: borderWidths.thin,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  input: {
    color: colors.text.inverse,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    minHeight: 48,
    outlineWidth: 0,
  },
  revealButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  error: {
    color: colors.inverse.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.65 },
});
