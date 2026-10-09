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

type CodeInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  length: number;
  label: string;
  errorMessage?: string;
  editable?: boolean;
};

/**
 * Renders one box per digit over a single hidden TextInput, so paste, the
 * system SMS/e-mail autofill and backspace keep working as on a normal field.
 */
export function CodeInput({
  value,
  onChangeText,
  length,
  label,
  errorMessage,
  editable = true,
}: CodeInputProps) {
  const inputRef = useRef<TextInputRef>(null);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');
  const focusedIndex = Math.min(value.length, length - 1);

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="none"
        onPress={() => inputRef.current?.focus()}
        style={styles.boxes}
      >
        {digits.map((digit, index) => (
          <View
            key={index}
            style={[
              styles.box,
              index === focusedIndex && styles.boxActive,
              Boolean(errorMessage) && styles.boxError,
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
        onChangeText={(next) =>
          onChangeText(next.replace(/\D/g, '').slice(0, length))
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
    borderColor: colors.brand.deep,
    borderRadius: radii.md,
    borderWidth: borderWidths.medium,
    flex: 1,
    justifyContent: 'center',
    maxWidth: 56,
    paddingVertical: spacing.md,
  },
  boxActive: { borderColor: colors.gold.champagne },
  boxError: { borderColor: colors.status.danger },
  digit: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.bold,
  },
  // Kept in the tree (not display:none) so the keyboard and autofill attach.
  hiddenInput: {
    height: 1,
    opacity: 0,
    position: 'absolute',
    width: 1,
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    textAlign: 'center',
  },
});
