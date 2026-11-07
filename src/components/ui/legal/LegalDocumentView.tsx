import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeftIcon from '@assets/svg/basket/arrow-left.svg';
import { LEGAL_VERSION, type LegalDocument } from '@/content/legal';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import { goBack } from '@/utils/navigation/goBack';

type LegalDocumentViewProps = {
  document: LegalDocument;
  /** Where back leads when this screen was opened without a stack under it. */
  fallback: Parameters<typeof goBack>[0];
};

/**
 * Renders one of the documents in `@/content/legal`.
 *
 * It has to read on a phone held in a supermarket queue, so the text is set
 * at body size with real line height rather than the small print the genre
 * invites. A policy nobody can read is not a policy.
 */
export function LegalDocumentView({
  document,
  fallback,
}: LegalDocumentViewProps) {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Voltar"
          accessibilityRole="button"
          onPress={() => goBack(fallback)}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ArrowLeftIcon />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          {document.title}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.summary}>{document.summary}</Text>

        <View style={styles.versionTag}>
          <Text style={styles.versionText}>Versão {LEGAL_VERSION}</Text>
        </View>

        {document.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {section.heading}
            </Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.canvas, flex: 1 },
  header: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    flexDirection: 'row',
    gap: spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  back: {
    alignItems: 'center',
    backgroundColor: colors.inverse.raised,
    borderRadius: radii.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  headerTitle: {
    color: colors.text.inverse,
    flex: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  content: {
    gap: spacing.lg,
    paddingBottom: spacing['4xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  summary: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  versionTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  versionText: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  section: { gap: spacing.sm },
  heading: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  paragraph: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    lineHeight: typography.lineHeight.bodySmall,
  },
  pressed: { opacity: 0.85 },
});
