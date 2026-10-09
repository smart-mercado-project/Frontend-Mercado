import Ionicons from '@react-native-vector-icons/ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

import { SignUpStepHeader } from './SignUpStepHeader';

type SignUpCodeStepProps = {
  email: string;
  onValidated: () => void;
  onBack: () => void;
};

export function SignUpCodeStep({
  email,
  onValidated,
  onBack,
}: SignUpCodeStepProps) {
  return (
    <View style={styles.container}>
      <SignUpStepHeader
        eyebrow="Etapa 2 de 4 • E-mail"
        onBack={onBack}
        step={2}
        title="Confira seu e-mail"
      />

      <View style={styles.intro}>
        <View style={styles.mailIcon}>
          <Ionicons
            color={colors.gold.champagne}
            name="mail-outline"
            size={22}
          />
        </View>
        <Text style={styles.title}>E-mail da sua conta</Text>
        <Text style={styles.description}>
          Etapa simulada: a API atual ainda não disponibiliza o envio nem a
          validação de código. Este endereço será enviado à API ao criar a
          conta.
        </Text>
        <View style={styles.emailPill}>
          <Text numberOfLines={1} style={styles.email}>
            {email}
          </Text>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onBack}>
            <Text style={styles.edit}>Editar</Text>
          </Pressable>
        </View>
      </View>

      <Button
        fullWidth
        onPress={onValidated}
        size="large"
        title="Continuar para o orçamento"
        variant="accent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  intro: { alignItems: 'center', gap: spacing.sm },
  mailIcon: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.gold.deep,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  description: {
    color: colors.surface.canvas + 'B3',
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    textAlign: 'center',
  },
  emailPill: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  email: {
    color: colors.gold.action,
    flexShrink: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  edit: {
    color: colors.surface.canvas + '99',
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.semibold,
    textDecorationLine: 'underline',
  },
});
