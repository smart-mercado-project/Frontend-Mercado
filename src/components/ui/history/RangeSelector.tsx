import { ScrollView, Pressable, StyleSheet, Text } from 'react-native';

import type { HistoryPreset, HistoryRange } from '@/utils/history/range';
import { formatRangeChip } from '@/utils/history/range';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';

const presets: {
  preset: HistoryPreset;
  label: string;
  accessibilityLabel: string;
}[] = [
  { preset: '7D', label: '7D', accessibilityLabel: 'Últimos 7 dias' },
  { preset: '30D', label: '30D', accessibilityLabel: 'Últimos 30 dias' },
  { preset: '3M', label: '3M', accessibilityLabel: 'Últimos 3 meses' },
  { preset: '6M', label: '6M', accessibilityLabel: 'Últimos 6 meses' },
  { preset: '1Y', label: '1Y', accessibilityLabel: 'Último ano' },
];

type RangeSelectorProps = {
  range: HistoryRange;
  onChange: (range: HistoryRange) => void;
  onOpenCustom: () => void;
};

export function RangeSelector({
  range,
  onChange,
  onOpenCustom,
}: RangeSelectorProps) {
  const customSelected = range.kind === 'custom';

  return (
    <ScrollView
      accessibilityLabel="Período do histórico"
      contentContainerStyle={styles.content}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {presets.map(({ preset, label, accessibilityLabel }) => {
        const selected = range.kind === 'preset' && range.preset === preset;

        return (
          <Pressable
            accessibilityLabel={accessibilityLabel}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={preset}
            onPress={() => onChange({ kind: 'preset', preset })}
            style={[styles.chip, selected && styles.selectedChip]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityLabel={
          customSelected
            ? `Personalizado: ${formatRangeChip(range)}`
            : 'Personalizado'
        }
        accessibilityRole="button"
        accessibilityState={{ selected: customSelected }}
        onPress={onOpenCustom}
        style={[styles.chip, customSelected && styles.selectedChip]}
      >
        <Text
          numberOfLines={1}
          style={[styles.label, customSelected && styles.selectedLabel]}
        >
          {customSelected ? formatRangeChip(range) : 'Personalizado'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.default,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  selectedChip: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  label: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.semibold,
  },
  selectedLabel: { color: colors.text.inverse },
});
