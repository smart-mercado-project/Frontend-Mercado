import { useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInput as TextInputRef,
} from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SignUpCodeInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  length: number;
  label: string;
  errorMessage?: string;
  editable?: boolean;
};

export function SignUpCodeInput({
  value,
  onChangeText,
  length,
  label,
  errorMessage,
  editable = true,
}: SignUpCodeInputProps) {
  const inputRef = useRef<TextInputRef>(null);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="none"
        onPress={() => inputRef.current?.focus()}
        style={styles.boxes}
      >
        {digits.map((digit, index) => (
          <View
            key={index}
            style={[
              styles.box,
              index === activeIndex && !errorMessage && styles.boxActive,
              errorMessage && styles.boxError,
            ]}
          >
            <Text style={styles.digit}>{digit}</Text>
          </View>
        ))}
      </Pressable>

      <TextInput
        accessibilityLabel={label}
        autoComplete="one-time-code"
        caretHidden
        editable={editable}
        keyboardType="number-pad"
        maxLength={length}
        onChangeText={(text) =>
          onChangeText(text.replace(/\D/g, '').slice(0, length))
        }
        ref={inputRef}
        style={styles.hiddenInput}
        textContentType="oneTimeCode"
        value={value}
      />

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
  boxes: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  box: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flex: 1,
    justifyContent: 'center',
    maxWidth: 48,
    minHeight: 52,
  },
  boxActive: {
    borderColor: colors.gold.champagne,
    borderWidth: borderWidths.medium,
  },
  boxError: { borderColor: colors.inverse.danger },
  digit: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
  },
  hiddenInput: {
    height: 1,
    opacity: 0,
    position: 'absolute',
    width: 1,
  },
  error: {
    color: colors.inverse.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
});
