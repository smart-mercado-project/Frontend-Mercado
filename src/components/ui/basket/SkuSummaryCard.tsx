import { StyleSheet, Text, View } from 'react-native';

import type { CatalogSku } from '@/services/domains/catalog';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SkuSummaryCardProps = {
  /** The presentation the catalog resolved, or null when nothing matched. */
  sku: CatalogSku | null;
};

/**
 * The package the catalog resolved, read-only, so the shopper can confirm it
 * is the one in their hand, with credit to the source its data came from.
 * A product the catalog does not know has nothing to confirm, so nothing is
 * shown: words such as "sem cadastro" describe the system, not the product.
 */
export function SkuSummaryCard({ sku }: SkuSummaryCardProps) {
  if (!sku) return null;

  const details = [sku.brand, sku.variant].filter(Boolean).join(' · ');
  const source = sku.source?.displayName;

  if (!details && !source) return null;

  return (
    <View style={styles.card}>
      {details ? <Text style={styles.details}>{details}</Text> : null}
      {source ? (
        <Text style={styles.attribution}>Dados de {source}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.muted,
    borderColor: colors.border.subtle,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    gap: spacing.xs,
    padding: spacing.md,
  },
  details: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  attribution: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontStyle: 'italic',
  },
});
