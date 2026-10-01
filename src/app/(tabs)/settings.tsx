import { StyleSheet, Text, View } from 'react-native';

import { Card, SectionHeader } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { spacing, typography } from '@/theme/tokens';

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <SectionHeader
        title="Settings"
        description="App preferences can be added here."
      />
      <Card>
        <Text style={styles.title}>Project foundation is ready</Text>
        <Text style={styles.description}>
          The Mercado UI kit is available in the first tab for review.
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
