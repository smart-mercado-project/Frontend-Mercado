import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Animated,
  Easing,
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
  // While a product is open, the cards hold their places as its price is
  // typed, which would otherwise move them at each digit, and move once the
  // typing pauses. Positions follow the cards on screen.
  const live = orderOf(ranking);
  const [held, setHeld] = useState<Order | null>(null);

  if (open && !held) setHeld(live);
  if (!open && held) setHeld(null);

  useEffect(() => {
    if (!held) return;

    const timer = setTimeout(() => {
      const settled = orderOf(ranking);

      if (!sameOrder(keepOrder(held, settled), settled)) setHeld(settled);
    }, REORDER_DELAY_MS);

    return () => clearTimeout(timer);
  }, [held, ranking]);

  const order = held ? keepOrder(held, live) : live;
  const rankedIds = new Set(live.ranked);
  const shownRanked = order.ranked.filter((id) => rankedIds.has(id));
  const rows = new Map<
    string,
    { entry: CompareEntry; rated?: RankedEntry; missing?: Missing }
  >([
    ...[...ranking.ranked, ...ranking.otherMeasure].map(
      (rated) => [rated.entry.id, { entry: rated.entry, rated }] as const,
    ),
    ...ranking.incomplete.map(
      ({ entry, missing }) => [entry.id, { entry, missing }] as const,
    ),
  ]);

  // Each card keeps one place in the tree, the order it came in, and moves on
  // screen by its offset alone: a card moved in the tree would lose the field
  // being typed in, and the keyboard would drop and rise again.
  const [slots, setSlots] = useState<string[]>([]);
  const nextSlots = [
    ...slots.filter((id) => rows.has(id)),
    ...[...rows.keys()].filter((id) => !slots.includes(id)),
  ];

  if (nextSlots.join() !== slots.join()) setSlots(nextSlots);

  const [heights, setHeights] = useState<Record<string, number>>({});
  const measure = (key: string, height: number) =>
    setHeights((known) =>
      known[key] === height ? known : { ...known, [key]: height },
    );
  // Top to bottom as shown: the ranked, the other measure under its label,
  // then the ones still missing something.
  const shown = [
    ...order.ranked,
    ...(order.otherMeasure.length > 0 ? [OTHER_LABEL] : []),
    ...order.otherMeasure,
    ...order.incomplete,
  ];
  const offsets = new Map<string, number>();
  let boardHeight = 0;

  for (const key of shown) {
    if (boardHeight > 0) boardHeight += spacing.sm;
    offsets.set(key, boardHeight);
    boardHeight += heights[key] ?? 0;
  }

  const card = (
    entry: CompareEntry,
    rated?: RankedEntry,
    missing?: Missing,
  ) => {
    const position = shownRanked.indexOf(entry.id);

    return (
      <ComparisonCard
        busy={busy}
        entry={entry}
        focus={open?.id === entry.id ? open.focus : undefined}
        highlight={highlightId === entry.id}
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
        onRemove={() => onRemove(entry.id)}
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

      {shown.length > 0 ? (
        <Board height={boardHeight}>
          {nextSlots.map((id) => {
            const row = rows.get(id)!;

            return (
              <Slot
                key={id}
                onHeight={(height) => measure(id, height)}
                y={offsets.get(id) ?? 0}
              >
                {card(row.entry, row.rated, row.missing)}
              </Slot>
            );
          })}
          {offsets.has(OTHER_LABEL) ? (
            <Slot
              key={OTHER_LABEL}
              onHeight={(height) => measure(OTHER_LABEL, height)}
              y={offsets.get(OTHER_LABEL) ?? 0}
            >
              <Text style={styles.groupLabel}>{COPY.otherMeasure}</Text>
            </Slot>
          ) : null}
        </Board>
      ) : null}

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

/** The pause in typing after which the cards move to their new places. */
const REORDER_DELAY_MS = 700;

/** How long a card takes to slide to its new place, as a card opening. */
const MOVE_MS = 300;

/** The key of the label over the products in another measure. */
const OTHER_LABEL = 'other-measure-label';

const move = (value: Animated.Value, toValue: number, native: boolean) =>
  Animated.timing(value, {
    toValue,
    duration: MOVE_MS,
    easing: Easing.inOut(Easing.ease),
    useNativeDriver: native,
  });

/** The room the cards take, growing and shrinking with them. */
function Board({ height, children }: { height: number; children: ReactNode }) {
  const [animated] = useState(() => new Animated.Value(height));
  const measured = useRef(height > 0);

  useEffect(() => {
    // The first size is taken as it is; only changes after it are animated.
    if (!measured.current) {
      measured.current = height > 0;
      animated.setValue(height);

      return;
    }
    move(animated, height, false).start();
  }, [animated, height]);

  return (
    <Animated.View style={[styles.board, { height: animated }]}>
      {children}
    </Animated.View>
  );
}

/**
 * One card on the board, slid to its offset. A card that just came in fades
 * in where it belongs, while the ones below slide down to make room.
 */
function Slot({
  y,
  onHeight,
  children,
}: {
  y: number;
  onHeight: (height: number) => void;
  children: ReactNode;
}) {
  const [translate] = useState(() => new Animated.Value(y));
  const [opacity] = useState(() => new Animated.Value(0));
  const placed = useRef(false);

  useEffect(() => {
    if (placed.current) move(translate, y, true).start();
    else translate.setValue(y);
  }, [translate, y]);

  return (
    <Animated.View
      onLayout={({ nativeEvent }) => {
        onHeight(nativeEvent.layout.height);
        if (placed.current) return;
        placed.current = true;
        Animated.timing(opacity, {
          toValue: 1,
          duration: MOVE_MS,
          useNativeDriver: true,
        }).start();
      }}
      style={[styles.slot, { opacity, transform: [{ translateY: translate }] }]}
    >
      {children}
    </Animated.View>
  );
}

function sameOrder(a: Order, b: Order): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The ids of each part of the list, top to bottom. */
type Order = {
  ranked: string[];
  otherMeasure: string[];
  incomplete: string[];
};

function orderOf(ranking: Ranking): Order {
  return {
    ranked: ranking.ranked.map((rated) => rated.entry.id),
    otherMeasure: ranking.otherMeasure.map((rated) => rated.entry.id),
    incomplete: ranking.incomplete.map(({ entry }) => entry.id),
  };
}

/**
 * The order held, without the products removed since, and with the ones
 * added since at the end of the part they belong to.
 */
function keepOrder(held: Order, live: Order): Order {
  const liveIds = new Set(Object.values(live).flat());
  const heldIds = new Set(Object.values(held).flat());
  const keep = (section: keyof Order) => [
    ...held[section].filter((id) => liveIds.has(id)),
    ...live[section].filter((id) => !heldIds.has(id)),
  ];

  return {
    ranked: keep('ranked'),
    otherMeasure: keep('otherMeasure'),
    incomplete: keep('incomplete'),
  };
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
  board: { position: 'relative' },
  slot: { left: 0, position: 'absolute', right: 0, top: 0 },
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
