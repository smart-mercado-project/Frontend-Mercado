import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

type SignUpSuccessStepProps = {
  onEnter: () => void;
};

export function SignUpSuccessStep({ onEnter }: SignUpSuccessStepProps) {
  return (
    <View style={styles.container}>
      <View accessibilityElementsHidden style={styles.successMark}>
        <Ionicons
          color={colors.brand.primary}
          name="checkmark-circle-outline"
          size={38}
        />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Cadastro concluído!
      </Text>
      <Text style={styles.description}>
        Sua conta no Mercadô foi criada com sucesso e já está pronta para uso.
      </Text>
      <Button
        fullWidth
        onPress={onEnter}
        size="large"
        title="Entrar no Mercadô"
        variant="accent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.lg,
    justifyContent: 'center',
    minHeight: 380,
  },
  successMark: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.pill,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  title: {
    color: colors.surface.canvas,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
  },
  description: {
    color: colors.surface.canvas + 'CC',
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    maxWidth: 310,
    textAlign: 'center',
  },
});
