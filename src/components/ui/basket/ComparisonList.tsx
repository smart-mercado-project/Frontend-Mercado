import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import HistoryIcon from '@assets/svg/basket/history.svg';
import ListTodoIcon from '@assets/svg/basket/list-todo.svg';
import PenLineIcon from '@assets/svg/basket/pen-line.svg';
import SearchIcon from '@assets/svg/basket/search.svg';
import { EntryField } from '@/components/ui/basket/EntryField';
import { EntryOptionRow } from '@/components/ui/basket/EntryOptionRow';
import { UnitPicker } from '@/components/ui/basket/UnitPicker';
import { captureCopy } from '@/constants/captureCopy';
import type {
  MeasurementDimension,
  MeasurementUnit,
} from '@/services/domains/referenceData';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import type {
  CompareEntry,
  Missing,
  RankedEntry,
  Ranking,
} from '@/utils/compare/ranking';
import {
  formatCurrencyBRL,
  formatUnitRate,
  parseDecimalInput,
} from '@/utils/format/number';

const COPY = captureCopy.compare;

/** Contents a product can be compared by, as in the item form. */
const CONTENT_DIMENSIONS = new Set<MeasurementDimension>([
  'MASS',
  'VOLUME',
  'COUNT',
  'LENGTH',
  'WASH',
]);

type ComparisonListProps = {
  ranking: Ranking;
  count: number;
  units: MeasurementUnit[];
  /** The product open for editing, one at a time, and the field to start at. */
  open: { id: string; focus?: Missing } | null;
  busy?: boolean;
  onOpen: (id: string, focus?: Missing) => void;
  onClose: () => void;
  onChange: (id: string, patch: Partial<CompareEntry>) => void;
  onTake: (entry: CompareEntry) => void;
  onRemove: (id: string) => void;
  onExit: () => void;
  onSearch: () => void;
  /** Absent when there is no history to pull from. */
  onHistory?: () => void;
  /** Absent when the purchase has no list. */
  onList?: () => void;
};

/**
 * The products the shopper put side by side, cheapest by measure first. Each
 * row shows its rate and how far above the cheapest it is; tapping one opens
 * its price and contents, with the division that proves the rate.
 */
export function ComparisonList({
  ranking,
  count,
  units,
  open,
  busy = false,
  onOpen,
  onClose,
  onChange,
  onTake,
  onRemove,
  onExit,
  onSearch,
  onHistory,
  onList,
}: ComparisonListProps) {
  const row = (
    entry: CompareEntry,
    index: number,
    rated?: RankedEntry,
    missing?: Missing,
  ) => (
    <ComparisonRow
      busy={busy}
      divider={index > 0}
      entry={entry}
      key={entry.id}
      missing={missing}
      onChange={(patch) => onChange(entry.id, patch)}
      onRemove={() => onRemove(entry.id)}
      onTake={() => onTake(entry)}
      focus={open?.id === entry.id ? open.focus : undefined}
      onClose={onClose}
      onOpen={(focus) => onOpen(entry.id, focus)}
      open={open?.id === entry.id}
      rank={rated && ranking.ranked.includes(rated) ? index + 1 : undefined}
      rated={rated}
      units={units}
    />
  );

  return (
    <View style={styles.list}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          {COPY.title(count)}
        </Text>
        <Pressable
          accessibilityLabel={COPY.exit}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onExit}
          style={({ pressed }) => [styles.exit, pressed && styles.pressed]}
        >
          <Text style={styles.exitLabel}>{COPY.exit}</Text>
        </Pressable>
      </View>

      {count === 0 ? <Text style={styles.hint}>{COPY.empty}</Text> : null}

      {ranking.ranked.length > 0 ? (
        <View>
          {ranking.ranked.map((rated, index) => row(rated.entry, index, rated))}
        </View>
      ) : null}

      {ranking.otherMeasure.length > 0 ? (
        <View style={styles.group}>
          <Text style={styles.groupLabel}>{COPY.otherMeasure}</Text>
          {ranking.otherMeasure.map((rated, index) =>
            row(rated.entry, index, rated),
          )}
        </View>
      ) : null}

      {ranking.incomplete.length > 0 ? (
        <View style={styles.group}>
          {ranking.incomplete.map(({ entry, missing }, index) =>
            row(entry, index, undefined, missing),
          )}
        </View>
      ) : null}

      <View style={styles.sources}>
        <EntryOptionRow
          icon={<SearchIcon height={16} width={16} />}
          onPress={onSearch}
          title={COPY.search}
        />
        {onHistory ? (
          <EntryOptionRow
            divider
            icon={<HistoryIcon />}
            onPress={onHistory}
            title={captureCopy.entry.history}
          />
        ) : null}
        {onList ? (
          <EntryOptionRow
            divider
            icon={<ListTodoIcon />}
            onPress={onList}
            title={captureCopy.entry.list}
          />
        ) : null}
      </View>
    </View>
  );
}

type ComparisonRowProps = {
  entry: CompareEntry;
  rated?: RankedEntry;
  missing?: Missing;
  /** Position in the ranking; absent outside it. */
  rank?: number;
  open: boolean;
  /** The field the cursor starts at when the row opens for what it lacks. */
  focus?: Missing;
  divider: boolean;
  busy: boolean;
  units: MeasurementUnit[];
  onOpen: (focus?: Missing) => void;
  onClose: () => void;
  onChange: (patch: Partial<CompareEntry>) => void;
  onTake: () => void;
  onRemove: () => void;
};

function ComparisonRow({
  entry,
  rated,
  missing,
  rank,
  open,
  focus,
  divider,
  busy,
  units,
  onOpen,
  onClose,
  onChange,
  onTake,
  onRemove,
}: ComparisonRowProps) {
  const symbol = (code: string) =>
    units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase();
  const price = parseDecimalInput(entry.price);
  const pack =
    entry.packageQuantity && entry.packageUnit
      ? `${entry.packageQuantity} ${symbol(entry.packageUnit)}`
      : null;
  const detail = [
    price === null ? null : formatCurrencyBRL(price),
    entry.priceUnit ? `por ${symbol(entry.priceUnit)}` : pack,
  ]
    .filter(Boolean)
    .join(' · ');
  const winner = rank === 1;
  const seenDays = entry.priceHint?.daysAgo ?? null;

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const priceRef = useRef<ComponentRef<typeof TextInput>>(null);
  const contentRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Opened for what it lacks, the row puts the cursor there.
  useEffect(() => {
    if (!open || !focus) return;

    const field = { name: nameRef, price: priceRef, content: contentRef }[
      focus
    ];

    field.current?.focus();
  }, [focus, open]);

  return (
    <View
      style={[
        styles.row,
        divider && styles.divider,
        winner && styles.rowWinner,
      ]}
    >
      <Pressable
        accessibilityHint={
          open ? 'Fecha o produto' : 'Abre o preço e o conteúdo'
        }
        accessibilityLabel={[
          rank ? `${rank}º` : null,
          entry.name || COPY.unnamed,
          rated ? formatUnitRate(rated.rate, rated.unitSymbol) : null,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => (open ? onClose() : onOpen())}
        style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
      >
        <Text style={[styles.rank, winner && styles.rankWinner]}>
          {rank ?? ''}
        </Text>
        <View style={styles.copy}>
          <Text numberOfLines={2} style={styles.name}>
            {entry.name || COPY.unnamed}
          </Text>
          {entry.inCart ? <Text style={styles.tag}>{COPY.inCart}</Text> : null}
          {detail ? <Text style={styles.detail}>{detail}</Text> : null}
          {seenDays !== null ? (
            <Text style={styles.hintSmall}>{COPY.seen(seenDays)}</Text>
          ) : null}
        </View>
        <View style={styles.rate}>
          {rated ? (
            <>
              <Text style={[styles.rateValue, winner && styles.rateWinner]}>
                {formatUnitRate(rated.rate, rated.unitSymbol)}
              </Text>
              {rank && rank > 1 ? (
                <Text style={styles.above}>+{rated.abovePercent}%</Text>
              ) : null}
            </>
          ) : null}
        </View>
      </Pressable>

      {/* Saying it: a row that opens shows a button that says so, and one
          that lacks something shows the very thing to do. */}
      {open ? null : (
        <View style={styles.rowAction}>
          {missing ? (
            <Pressable
              accessibilityLabel={`${COPY.fix[missing]}: ${entry.name || COPY.unnamed}`}
              accessibilityRole="button"
              onPress={() => onOpen(missing)}
              style={({ pressed }) => [styles.fix, pressed && styles.pressed]}
            >
              <Text style={styles.fixLabel}>{COPY.fix[missing]}</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel={`${COPY.edit}: ${entry.name}`}
              accessibilityRole="button"
              onPress={() => onOpen()}
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
            >
              <PenLineIcon />
              <Text style={styles.editLabel}>{COPY.edit}</Text>
            </Pressable>
          )}
        </View>
      )}

      {open ? (
        <View style={styles.editor}>
          {/* A catalog product is named by the catalog; any other, by the
              shopper, who may still be typing it. */}
          {entry.skuId ? null : (
            <EntryField
              autoCapitalize="sentences"
              label="Nome do produto"
              onChangeText={(name) => onChange({ name })}
              placeholder="Ex.: Arroz branco"
              ref={nameRef}
              size="small"
              value={entry.name}
            />
          )}
          <View style={styles.fields}>
            <EntryField
              accessibilityLabel={`Preço — ${entry.name}`}
              containerStyle={styles.field}
              keyboardType="decimal-pad"
              label={
                entry.priceUnit
                  ? `Preço por ${symbol(entry.priceUnit)}`
                  : 'Preço'
              }
              onChangeText={(text) =>
                onChange({ price: text, priceHint: undefined })
              }
              placeholder="0,00"
              prefix="R$"
              ref={priceRef}
              size="small"
              value={entry.price}
            />
            {entry.priceUnit ? null : (
              <>
                <EntryField
                  accessibilityLabel={`Conteúdo — ${entry.name}`}
                  containerStyle={styles.field}
                  keyboardType="decimal-pad"
                  label="Conteúdo"
                  onChangeText={(text) => onChange({ packageQuantity: text })}
                  placeholder="500"
                  ref={contentRef}
                  size="small"
                  value={entry.packageQuantity}
                />
                <View style={styles.unit}>
                  <UnitPicker
                    label={`Unidade — ${entry.name}`}
                    onChange={(packageUnit) => onChange({ packageUnit })}
                    title="Unidade"
                    units={units.filter((unit) =>
                      CONTENT_DIMENSIONS.has(unit.dimension),
                    )}
                    value={entry.packageUnit}
                  />
                </View>
              </>
            )}
          </View>

          {rated && price !== null && !entry.priceUnit && pack ? (
            <Text style={styles.proof}>
              {`${formatCurrencyBRL(price)} ÷ ${pack} = ${formatUnitRate(rated.rate, rated.unitSymbol)}`}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {rated ? (
              <Pressable
                accessibilityLabel={`${COPY.takeThis}: ${entry.name}`}
                accessibilityRole="button"
                disabled={busy}
                onPress={onTake}
                style={({ pressed }) => [
                  styles.take,
                  pressed && styles.pressed,
                  busy && styles.disabled,
                ]}
              >
                <Text style={styles.takeLabel}>{COPY.takeThis}</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityLabel={`${COPY.done}: ${entry.name || COPY.unnamed}`}
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
            >
              <Text style={styles.editLabel}>{COPY.done}</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`${COPY.remove}: ${entry.name || COPY.unnamed}`}
              accessibilityRole="button"
              hitSlop={8}
              onPress={onRemove}
            >
              <Text style={styles.removeLabel}>{COPY.remove}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  title: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  exit: { paddingVertical: spacing.xs },
  exitLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  hint: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  group: { gap: spacing.xs, paddingTop: spacing.sm },
  groupLabel: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  sources: { paddingTop: spacing.sm },
  row: { borderRadius: radii.md },
  rowWinner: { backgroundColor: colors.surface.selected },
  divider: {
    borderTopColor: colors.border.subtle,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  summary: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  rank: {
    color: colors.text.subtle,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
    minWidth: 16,
  },
  rankWinner: { color: colors.brand.primary },
  copy: { flex: 1, gap: 2 },
  name: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  tag: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.bold,
    textTransform: 'uppercase',
  },
  detail: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  hintSmall: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontStyle: 'italic',
  },
  rate: { alignItems: 'flex-end', gap: 2 },
  rateValue: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  rateWinner: { color: colors.brand.primary },
  above: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  rowAction: {
    alignItems: 'flex-end',
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  // A quiet outline: there, but lighter than the product it belongs to.
  edit: {
    alignItems: 'center',
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  editLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  // What is missing is the next thing to do, so it stands out.
  fix: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  fixLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  editor: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  fields: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1 },
  unit: { width: 104 },
  proof: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  take: {
    backgroundColor: colors.brand.primary,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  takeLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  removeLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
