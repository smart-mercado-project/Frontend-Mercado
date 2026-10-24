import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

/**
 * Two steps, because the API has two: it mails a code and it spends that code
 * on the new password. A step in between could only pretend to check it.
 */
export const RECOVERY_STEPS = ['E-MAIL', 'CÓDIGO E SENHA'] as const;

type RecoveryStepperProps = {
  /** 1-based index of the step the user is on. */
  currentStep: number;
};

export function RecoveryStepper({ currentStep }: RecoveryStepperProps) {
  return (
    <View
      accessibilityLabel={`Etapa ${currentStep} de ${RECOVERY_STEPS.length}: ${RECOVERY_STEPS[currentStep - 1]}`}
      accessibilityRole="progressbar"
      style={styles.container}
    >
      {RECOVERY_STEPS.map((label, index) => {
        const step = index + 1;
        const isDone = step < currentStep;
        const isCurrent = step === currentStep;

        return (
          <View key={label} style={styles.step}>
            {index > 0 ? (
              <View
                style={[
                  styles.line,
                  isDone || isCurrent ? styles.lineActive : null,
                ]}
              />
            ) : null}

            <View style={styles.stepContent}>
              <View
                style={[
                  styles.bullet,
                  isCurrent && styles.bulletCurrent,
                  isDone && styles.bulletDone,
                ]}
              >
                {isDone ? (
                  <Ionicons
                    color={colors.brand.primary}
                    name="checkmark"
                    size={16}
                  />
                ) : (
                  <Text
                    style={[
                      styles.bulletLabel,
                      isCurrent && styles.bulletLabelCurrent,
                    ]}
                  >
                    {step}
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  (isCurrent || isDone) && styles.labelActive,
                ]}
              >
                {label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row' },
  step: { alignItems: 'center', flex: 1, flexDirection: 'row' },
  stepContent: { alignItems: 'center', gap: spacing.xs, width: 110 },
  line: {
    backgroundColor: colors.brand.deep,
    flex: 1,
    height: borderWidths.thin,
    marginBottom: spacing.xl,
  },
  lineActive: { backgroundColor: colors.gold.deep },
  bullet: {
    alignItems: 'center',
    borderColor: colors.brand.deep,
    borderRadius: radii.pill,
    borderWidth: borderWidths.medium,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  bulletCurrent: { borderColor: colors.gold.champagne },
  bulletDone: {
    backgroundColor: colors.gold.champagne,
    borderColor: colors.gold.champagne,
  },
  bulletLabel: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.bold,
  },
  bulletLabelCurrent: { color: colors.gold.champagne },
  label: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: 10,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  labelActive: { color: colors.gold.champagne },
});
