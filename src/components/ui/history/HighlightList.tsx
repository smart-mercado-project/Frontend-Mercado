import Ionicons from '@react-native-vector-icons/ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/shared';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';

function iconForHighlight(text: string) {
  if (text.includes('teto')) return 'shield-checkmark-outline';
  if (text.includes('subiu de') || text.startsWith('Você gastou mais com')) {
    return 'pricetag-outline';
  }
  if (text.startsWith('Você gastou')) {
    return text.includes('a menos')
      ? 'trending-down-outline'
      : 'trending-up-outline';
  }

  return 'pricetag-outline';
}

export function HighlightList({ items }: { items: string[] }) {
  if (items.length === 0) return null;

  return (
    <View style={styles.container}>
      {items.map((item) => (
        <Card key={item} padding="small">
          <View style={styles.row}>
            <View style={styles.iconWrap}>
              <Ionicons
                color={colors.brand.primary}
                name={iconForHighlight(item)}
                size={typography.size.body}
              />
            </View>
            <Text style={styles.item}>{item}</Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.pill,
    height: spacing['3xl'] + spacing.xs,
    justifyContent: 'center',
    width: spacing['3xl'] + spacing.xs,
  },
  item: {
    color: colors.text.primary,
    flex: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
});
