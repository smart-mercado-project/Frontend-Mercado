import { StyleSheet, Text, View } from 'react-native';

import { Card, SectionHeader } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <SectionHeader
        title="Perfil"
        description="Seus dados e preferências de compra."
      />
      <Card>
        <Text style={styles.title}>Em breve</Text>
        <Text style={styles.description}>
          A tela de perfil ainda está sendo construída. O UI Kit do Mercadô
          continua disponível em /ui-kit para revisão.
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface.canvas,
    flex: 1,
    gap: spacing.lg,
    padding: spacing.xl,
  },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  description: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
    marginTop: spacing.xs,
  },
});
