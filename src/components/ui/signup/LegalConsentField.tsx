import Ionicons from '@react-native-vector-icons/ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type LegalConsentFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  errorMessage?: string;
};

/**
 * The acceptance that opens an account.
 *
 * The box and the two documents are separate targets on purpose: tapping the
 * words has to open what they name, not tick the box. An accept whose link
 * silently agrees instead of showing the text is not an informed one.
 */
export function LegalConsentField({
  checked,
  onChange,
  errorMessage,
}: LegalConsentFieldProps) {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          accessibilityLabel="Li e aceito os termos de uso e a política de privacidade"
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          hitSlop={8}
          onPress={() => onChange(!checked)}
          style={({ pressed }) => [styles.boxTarget, pressed && styles.pressed]}
        >
          <View
            style={[
              styles.box,
              checked && styles.boxChecked,
              Boolean(errorMessage) && !checked && styles.boxInvalid,
            ]}
          >
            {checked ? (
              <Ionicons
                color={colors.brand.primary}
                name="checkmark"
                size={14}
              />
            ) : null}
          </View>
        </Pressable>

        <Text style={styles.label}>
          Li e aceito os{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.push('/legal/terms')}
            style={styles.link}
          >
            Termos de Uso
          </Text>{' '}
          e a{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.push('/legal/privacy')}
            style={styles.link}
          >
            Política de Privacidade
          </Text>
          .
        </Text>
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
  row: { flexDirection: 'row', gap: spacing.sm },
  boxTarget: { paddingTop: 2 },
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
  boxInvalid: { borderColor: colors.inverse.danger },
  label: {
    color: colors.inverse.textMuted,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  link: {
    color: colors.gold.champagne,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  error: {
    color: colors.inverse.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  pressed: { opacity: 0.7 },
});
