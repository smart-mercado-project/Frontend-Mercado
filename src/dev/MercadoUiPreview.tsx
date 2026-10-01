import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Badge,
  BottomSheet,
  BudgetProgress,
  Button,
  Card,
  EmptyState,
  SectionHeader,
  TextInputField,
} from '@/components/ui/shared';
import Ionicons from '@react-native-vector-icons/ionicons';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

export function MercadoUiPreview() {
  const [sheetVisible, setSheetVisible] = useState(false);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons
              name="basket-outline"
              size={24}
              color={colors.gold.champagne}
            />
          </View>
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>Mercadô</Text>
            <Text style={styles.brandDescriptor}>Native UI kit</Text>
          </View>
          <Badge label="Preview" tone="accent" />
        </View>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>VISUAL SYSTEM</Text>
          <Text style={styles.title}>
            Components for more thoughtful shopping.
          </Text>
          <Text style={styles.description}>
            A sample of shared components and the project visual tokens.
          </Text>
        </View>

        <SectionHeader
          title="Actions"
          description="Button variants for the main action levels."
        />
        <View style={styles.buttonStack}>
          <Button title="Primary action" onPress={() => undefined} fullWidth />
          <Button
            title="Highlighted action"
            onPress={() => undefined}
            variant="accent"
            fullWidth
          />
          <View style={styles.buttonRow}>
            <Button
              title="Secondary"
              onPress={() => undefined}
              variant="secondary"
              style={styles.flexButton}
            />
            <Button
              title="Subtle"
              onPress={() => undefined}
              variant="subtle"
              style={styles.flexButton}
            />
          </View>
        </View>

        <SectionHeader
          title="Text field"
          description="Accessible label, hint, and validation state."
        />
        <Card>
          <TextInputField
            autoCapitalize="none"
            keyboardType="email-address"
            label="Email"
            placeholder="you@example.com"
            helperText="Helper text appears alongside the field."
          />
        </Card>

        <SectionHeader
          title="Cards and badges"
          description="Surfaces for grouping content and status."
        />
        <Card>
          <View style={styles.cardHeader}>
            <View style={styles.productIcon}>
              <Ionicons
                name="cart-outline"
                size={20}
                color={colors.brand.secondary}
              />
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.cardTitle}>Shopping list</Text>
              <Text style={styles.cardDescription}>
                Organize items for your next grocery trip.
              </Text>
            </View>
            <Badge label="Active" tone="success" />
          </View>
        </Card>
        <Card variant="brand">
          <View style={styles.brandCardContent}>
            <Text style={styles.brandCardTitle}>Context card</Text>
            <Text style={styles.brandCardDescription}>
              A wine-colored surface for highlighting important information.
            </Text>
          </View>
        </Card>
        <Card variant="muted">
          <View style={styles.badgeRow}>
            <Badge label="Mercadô" tone="brand" />
            <Badge label="Offer" tone="accent" />
            <Badge label="Warning" tone="warning" />
            <Badge label="Unavailable" tone="danger" />
          </View>
        </Card>

        <SectionHeader
          title="Budget"
          description="Progress, limit, and remaining amount in one component."
        />
        <Card>
          <BudgetProgress spent={124.5} limit={200} />
        </Card>

        <SectionHeader
          title="Empty state"
          description="Guidance and an action for when there is no content yet."
        />
        <Card padding="small">
          <EmptyState
            title="Your list starts here"
            description="Add products to track your shopping and budget."
            icon={
              <Ionicons
                name="list-outline"
                size={28}
                color={colors.brand.primary}
              />
            }
            actionLabel="Create list"
            onAction={() => setSheetVisible(true)}
          />
        </Card>

        <SectionHeader
          title="Bottom sheet"
          description="A modal panel for selecting or editing without leaving the flow."
        />
        <Button
          title="Open bottom sheet"
          onPress={() => setSheetVisible(true)}
          variant="secondary"
          fullWidth
        />

        <View style={styles.tokenNote}>
          <Text style={styles.tokenNoteTitle}>Brand colors</Text>
          <View style={styles.swatches}>
            <ColorSwatch label="Vinho" color={colors.brand.primary} />
            <ColorSwatch
              label="Secondary wine"
              color={colors.brand.secondary}
            />
            <ColorSwatch label="Champagne" color={colors.gold.champagne} />
            <ColorSwatch label="Gold action" color={colors.gold.action} />
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        title="Choose a list"
        description="This panel demonstrates the project bottom sheet pattern."
        footer={
          <Button
            title="Continue"
            onPress={() => setSheetVisible(false)}
            fullWidth
          />
        }
      >
        <Card variant="muted" padding="small">
          <View style={styles.cardHeader}>
            <Ionicons
              name="list-outline"
              size={22}
              color={colors.brand.secondary}
            />
            <View style={styles.cardCopy}>
              <Text style={styles.cardTitle}>Sample list</Text>
              <Text style={styles.cardDescription}>
                Sample component content.
              </Text>
            </View>
            <Badge label="Selected" tone="accent" />
          </View>
        </Card>
        <Button
          title="Create new list"
          onPress={() => setSheetVisible(false)}
          variant="secondary"
          fullWidth
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

function ColorSwatch({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.swatchItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.swatchLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  content: {
    gap: spacing.xl,
    padding: spacing.xl,
    paddingBottom: spacing['4xl'],
  },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  brandMark: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  brandCopy: { flex: 1, gap: 2 },
  brandName: {
    color: colors.brand.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  brandDescriptor: {
    color: colors.text.muted,
    fontSize: typography.size.caption,
  },
  intro: { gap: spacing.sm, paddingVertical: spacing.sm },
  eyebrow: {
    color: colors.brand.secondary,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
    letterSpacing: 1.2,
  },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.display,
    fontWeight: typography.weight.heavy,
    lineHeight: typography.lineHeight.display,
  },
  description: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  buttonStack: { gap: spacing.sm, marginTop: -spacing.md },
  buttonRow: { flexDirection: 'row', gap: spacing.sm },
  flexButton: { flex: 1 },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  productIcon: {
    alignItems: 'center',
    backgroundColor: colors.gold.champagne,
    borderRadius: radii.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  cardCopy: { flex: 1, gap: spacing.xs },
  cardTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  cardDescription: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  brandCardContent: { gap: spacing.xs },
  brandCardTitle: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  brandCardDescription: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tokenNote: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.xl,
    gap: spacing.md,
    padding: spacing.lg,
  },
  tokenNoteTitle: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.body,
    fontWeight: typography.weight.bold,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatchItem: { alignItems: 'center', gap: spacing.xs, minWidth: 60 },
  swatch: {
    borderColor: colors.surface.raised,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thick,
    height: 30,
    width: 30,
  },
  swatchLabel: {
    color: colors.text.inverse,
    fontSize: 10,
    textAlign: 'center',
  },
});
