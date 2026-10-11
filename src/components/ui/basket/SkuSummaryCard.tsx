import { StyleSheet, Text, View } from 'react-native';

import type { CatalogSku } from '@/services/domains/catalog';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

type SkuSummaryCardProps = {
  /** The presentation the catalog resolved, or null when nothing matched. */
  sku: CatalogSku | null;
  /** Code read from the package, kept even when the catalog missed it. */
  scannedCode: string | null;
};

/**
 * What the catalog knows, read-only, so the shopper can confirm this is the
 * package in their hand before touching the editable fields.
 */
export function SkuSummaryCard({ sku, scannedCode }: SkuSummaryCardProps) {
  const details = sku
    ? [sku.brand, sku.variant].filter(Boolean).join(' · ') || sku.name
    : null;

  return (
    <View style={styles.card}>
      <Text style={styles.status}>
        {sku ? 'Encontrado no catálogo' : 'Produto sem cadastro'}
      </Text>
      {details ? <Text style={styles.details}>{details}</Text> : null}
      <Text style={styles.code}>
        {scannedCode ? `Código ${scannedCode}` : 'Sem código de barras'}
      </Text>
      {sku?.source?.displayName ? (
        <Text style={styles.attribution}>
          Dados de {sku.source.displayName}
        </Text>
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
  status: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    lineHeight: typography.lineHeight.label,
    textTransform: 'uppercase',
  },
  details: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  code: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  attribution: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontStyle: 'italic',
  },
});
