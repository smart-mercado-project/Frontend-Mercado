import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SignUpStepHeaderProps = {
  step: 1 | 2 | 3;
  eyebrow: string;
  title: string;
  onBack?: () => void;
};

export function SignUpStepHeader({
  step,
  eyebrow,
  title,
  onBack,
}: SignUpStepHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        {onBack ? (
          <Pressable
            accessibilityLabel="Voltar"
            accessibilityRole="button"
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Ionicons
              color={colors.surface.canvas}
              name="arrow-back"
              size={14}
            />
            <Text style={styles.backText}>Voltar</Text>
          </Pressable>
        ) : null}
      </View>

      <View
        accessibilityLabel={`Etapa ${step} de 3`}
        accessibilityRole="progressbar"
        style={styles.progress}
      >
        {[1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              styles.progressBar,
              index <= step ? styles.progressBarActive : null,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomColor: colors.brand.secondary,
    borderBottomWidth: borderWidths.thin,
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  headingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  heading: { flex: 1, gap: spacing.xs },
  eyebrow: {
    color: colors.gold.deep,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
  },
  back: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  backText: {
    color: colors.surface.canvas,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  pressed: { opacity: 0.84 },
  progress: { flexDirection: 'row', gap: spacing.sm },
  progressBar: {
    backgroundColor: colors.brand.secondary,
    borderRadius: radii.pill,
    flex: 1,
    height: 6,
  },
  progressBarActive: { backgroundColor: colors.gold.champagne },
});
