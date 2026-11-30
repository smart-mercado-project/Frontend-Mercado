import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Animated,
  LayoutAnimation,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import ChevronIcon from '@assets/svg/basket/chevron-right.svg';
import HistoryIcon from '@assets/svg/basket/history.svg';
import ListTodoIcon from '@assets/svg/basket/list-todo.svg';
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

/** A card growing or shrinking in place, so the gesture explains itself. */
const animateLayout = () =>
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

type ComparisonListProps = {
  ranking: Ranking;
  count: number;
  units: MeasurementUnit[];
  /** The product open for editing, one at a time, and the field to start at. */
  open: { id: string; focus?: Missing } | null;
  /** A product whose price a label read with the same tap may still bring. */
  readingId?: string | null;
  /** The product that just came in, which draws the eye once. */
  highlightId?: string | null;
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
  /** The list item the product taken counts for, under the title. */
  listLink?: ReactNode;
};

/**
 * The products the shopper put side by side, cheapest by measure first, each
 * a card that opens. Closed, a card says what the product costs per measure
 * and how far above the cheapest it is; open, its price and contents, with
 * the division that proves the rate.
 */
export function ComparisonList({
  ranking,
  count,
  units,
  open,
  readingId = null,
  highlightId = null,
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
  listLink,
}: ComparisonListProps) {
  const card = (
    entry: CompareEntry,
    rated?: RankedEntry,
    missing?: Missing,
  ) => {
    const position = rated ? ranking.ranked.indexOf(rated) : -1;

    return (
      <ComparisonCard
        busy={busy}
        entry={entry}
        focus={open?.id === entry.id ? open.focus : undefined}
        highlight={highlightId === entry.id}
        key={entry.id}
        missing={missing}
        onChange={(patch) => onChange(entry.id, patch)}
        onClose={() => {
          animateLayout();
          onClose();
        }}
        onOpen={(focus) => {
          animateLayout();
          onOpen(entry.id, focus);
        }}
        onRemove={() => {
          animateLayout();
          onRemove(entry.id);
        }}
        onTake={() => onTake(entry)}
        open={open?.id === entry.id}
        rank={position >= 0 ? position + 1 : undefined}
        rated={rated}
        reading={readingId === entry.id}
        units={units}
      />
    );
  };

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

      {listLink}

      {count === 0 ? <Text style={styles.hint}>{COPY.empty}</Text> : null}

      {ranking.ranked.map((rated) => card(rated.entry, rated))}

      {ranking.otherMeasure.length > 0 ? (
        <>
          <Text style={styles.groupLabel}>{COPY.otherMeasure}</Text>
          {ranking.otherMeasure.map((rated) => card(rated.entry, rated))}
        </>
      ) : null}

      {ranking.incomplete.map(({ entry, missing }) =>
        card(entry, undefined, missing),
      )}

      <View style={styles.sources}>
        {onHistory ? (
          <EntryOptionRow
            icon={<HistoryIcon />}
            onPress={onHistory}
            title={captureCopy.entry.history}
          />
        ) : null}
        <EntryOptionRow
          divider={Boolean(onHistory)}
          icon={<SearchIcon height={16} width={16} />}
          onPress={onSearch}
          title={COPY.search}
        />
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

type ComparisonCardProps = {
  entry: CompareEntry;
  rated?: RankedEntry;
  missing?: Missing;
  /** Position in the ranking; absent outside it. */
  rank?: number;
  open: boolean;
  /** The field the cursor starts at when the card opens for what it lacks. */
  focus?: Missing;
  reading: boolean;
  highlight: boolean;
  busy: boolean;
  units: MeasurementUnit[];
  onOpen: (focus?: Missing) => void;
  onClose: () => void;
  onChange: (patch: Partial<CompareEntry>) => void;
  onTake: () => void;
  onRemove: () => void;
};

function ComparisonCard({
  entry,
  rated,
  missing,
  rank,
  open,
  focus,
  reading,
  highlight,
  busy,
  units,
  onOpen,
  onClose,
  onChange,
  onTake,
  onRemove,
}: ComparisonCardProps) {
  const symbol = (code: string) =>
    units.find((unit) => unit.code === code)?.symbol ?? code.toLowerCase();
  const price = parseDecimalInput(entry.price);
  const pack =
    entry.packageQuantity && entry.packageUnit
      ? `${entry.packageQuantity} ${symbol(entry.packageUnit)}`
      : null;
  const detail = [
    entry.inCart ? COPY.inCart : null,
    price === null ? null : formatCurrencyBRL(price),
    entry.priceUnit ? `por ${symbol(entry.priceUnit)}` : pack,
  ]
    .filter(Boolean)
    .join(' · ');
  const winner = rank === 1;
  const name = entry.name || COPY.unnamed;
  // What the card lacks is said where the details go, as what to do; while a
  // label may still bring the price, it says so instead.
  const prompt = missing
    ? reading && missing === 'price'
      ? COPY.readingPrice
      : COPY.prompt[missing]
    : null;

  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const priceRef = useRef<ComponentRef<typeof TextInput>>(null);
  const contentRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Opened for what it lacks, the card puts the cursor there.
  useEffect(() => {
    if (!open || !focus) return;

    const field = { name: nameRef, price: priceRef, content: contentRef }[
      focus
    ];

    field.current?.focus();
  }, [focus, open]);

  // A product that just came in draws the eye once: its outline pulses.
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!highlight) return;

    pulse.setValue(1);
    Animated.timing(pulse, {
      toValue: 0,
      duration: 900,
      useNativeDriver: true,
    }).start();
  }, [highlight, pulse]);

  return (
    <View
      style={[
        styles.card,
        winner && styles.cardWinner,
        missing && styles.cardIncomplete,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.pulse, { opacity: pulse }]}
        testID={highlight ? 'comparison-highlight' : undefined}
      />

      <Pressable
        accessibilityHint={
          open ? 'Fecha o produto' : (prompt ?? 'Abre o preço e o conteúdo')
        }
        accessibilityLabel={[
          rank ? `${rank}º` : null,
          name,
          rated ? formatUnitRate(rated.rate, rated.unitSymbol) : null,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => (open ? onClose() : onOpen(missing))}
        style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
      >
        <View
          style={[
            styles.rank,
            rank ? styles.rankShown : null,
            winner && styles.rankWinner,
          ]}
        >
          {rank ? (
            <Text style={[styles.rankLabel, winner && styles.rankLabelWinner]}>
              {rank}
            </Text>
          ) : null}
        </View>

        <View style={styles.copy}>
          <View style={styles.line}>
            <Text numberOfLines={2} style={styles.name}>
              {name}
            </Text>
            {rated ? (
              <Text style={[styles.rate, winner && styles.rateWinner]}>
                {formatUnitRate(rated.rate, rated.unitSymbol)}
              </Text>
            ) : null}
          </View>
          <View style={styles.line}>
            {prompt ? (
              <Text style={styles.prompt}>{prompt}</Text>
            ) : (
              <Text numberOfLines={1} style={styles.detail}>
                {detail}
              </Text>
            )}
            {winner ? (
              <Text style={styles.badge}>{COPY.cheapest}</Text>
            ) : rated && rank ? (
              <Text style={styles.above}>+{rated.abovePercent}%</Text>
            ) : null}
          </View>
          {entry.priceHint ? (
            <Text style={styles.seen}>
              {COPY.seen(entry.priceHint.daysAgo)}
            </Text>
          ) : null}
        </View>

        <View style={open ? styles.chevronOpen : styles.chevron}>
          <ChevronIcon height={16} width={16} />
        </View>
      </Pressable>

      {open ? (
        <View style={styles.editor}>
          {/* A catalog product is named by the catalog; any other, by the
              shopper, who may still be typing it. */}
          {entry.skuId ? null : (
            <EntryField
              autoCapitalize="sentences"
              label="Nome do produto"
              onChangeText={(text) => onChange({ name: text })}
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

          {rated ? (
            <Pressable
              accessibilityLabel={`${COPY.takeThis}: ${name}`}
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
            accessibilityLabel={`${COPY.remove}: ${name}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onRemove}
            style={styles.remove}
          >
            <Text style={styles.removeLabel}>{COPY.remove}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const RANK_SIZE = 24;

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
  groupLabel: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingTop: spacing.xs,
  },
  sources: { paddingTop: spacing.sm },
  // Each product is a white card on the beige, so it reads as something to
  // open rather than a line of text.
  card: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
  },
  // The cheapest is outlined in the brand's wine, never filled: the colour
  // marks it without shouting over the camera's gold.
  cardWinner: {
    borderColor: colors.brand.secondary,
    borderWidth: 2,
  },
  // Not finished yet: a dashed outline says so before any word does.
  cardIncomplete: {
    borderColor: colors.border.field,
    borderStyle: 'dashed',
  },
  pulse: {
    ...StyleSheet.absoluteFill,
    borderColor: colors.brand.secondary,
    borderRadius: radii.lg,
    borderWidth: 2,
    margin: -1,
  },
  summary: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rank: { height: RANK_SIZE, width: RANK_SIZE },
  rankShown: {
    alignItems: 'center',
    borderColor: colors.brand.secondary,
    borderRadius: RANK_SIZE / 2,
    borderWidth: borderWidths.thin,
    justifyContent: 'center',
  },
  rankWinner: { backgroundColor: colors.brand.secondary },
  rankLabel: {
    color: colors.brand.secondary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  rankLabelWinner: { color: colors.text.inverse },
  copy: { flex: 1, gap: 2 },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  name: {
    color: colors.text.primary,
    flexShrink: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  rate: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  rateWinner: { color: colors.brand.secondary },
  detail: {
    color: colors.text.subtle,
    flexShrink: 1,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  prompt: {
    color: colors.brand.secondary,
    flexShrink: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  badge: {
    backgroundColor: colors.brand.secondary,
    borderRadius: radii.pill,
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.micro,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    textTransform: 'uppercase',
  },
  above: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  seen: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    fontStyle: 'italic',
  },
  chevron: { transform: [{ rotate: '90deg' }] },
  chevronOpen: { transform: [{ rotate: '-90deg' }] },
  editor: {
    borderTopColor: colors.border.subtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.md,
  },
  fields: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1 },
  unit: { width: 104 },
  proof: {
    color: colors.text.secondary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  take: {
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderRadius: radii.md,
    justifyContent: 'center',
    minHeight: 44,
  },
  takeLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  remove: { alignSelf: 'center', paddingVertical: spacing.xs },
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
