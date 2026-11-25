import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import ChevronIcon from '@assets/svg/basket/chevron-right.svg';
import HistoryIcon from '@assets/svg/basket/history.svg';
import ListTodoIcon from '@assets/svg/basket/list-todo.svg';
import PenLineIcon from '@assets/svg/basket/pen-line.svg';
import PlusIcon from '@assets/svg/basket/plus-on-light.svg';
import ScaleIcon from '@assets/svg/basket/scale-small.svg';
import {
  BarcodeScannerView,
  CaptureDock,
  CartItemForm,
  EMPTY_DRAFT,
  EntryHeader,
  ItemAddedSheet,
  ProductHistorySheet,
  QuickAddCard,
  draftFromHistoryEntry,
  draftFromSku,
  type BarcodeScannerHandle,
  type CartItemDraft,
  type CartItemFormHandle,
  type LabelPhoto,
  type QuickAddProduct,
  type ScannedBarcode,
} from '@/components/ui/basket';
import { ChecklistSheet } from '@/components/ui/basket/ChecklistSheet';
import { ComparisonList } from '@/components/ui/basket/ComparisonList';
import { EntryOptionRow } from '@/components/ui/basket/EntryOptionRow';
import { EntrySearchField } from '@/components/ui/basket/EntrySearchField';
import { LabelPrompt } from '@/components/ui/basket/LabelPrompt';
import { ListLinkField } from '@/components/ui/basket/ListLinkField';
import { LabelReadingPanel } from '@/components/ui/basket/LabelReadingPanel';
import {
  useLabelReading,
  type CaptureOptions,
  type LabelTarget,
  type PrintedCode,
} from '@/hooks/useLabelReading';
import { discardPhoto } from '@/services/device/capturedPhoto';
import { captureCopy } from '@/constants/captureCopy';
import { useItemHistory } from '@/hooks/useItemHistory';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import { useProduceRecognitionSupport } from '@/hooks/useProduceRecognitionSupport';
import {
  lookUpBarcode,
  searchSkus,
  type CatalogSku,
} from '@/services/domains/catalog';
import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import type { LabelReading } from '@/services/domains/labelReading';
import {
  nameFromSlug,
  produceUnitOf,
  type ProduceGuess,
  type ProduceUnit,
} from '@/services/domains/produce';
import { homeActiveSessionKey } from '@/services/domains/homeQueries';
import { recordPriceObservations } from '@/services/domains/priceObservations';
import {
  UNIT_CODES,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import { measurementUnitsQuery } from '@/services/domains/referenceQueries';
import {
  substituteCartItem,
  type AddCartItemInput,
  type CaptureFeedback,
  type CartItem,
  type ChecklistItem,
  type ChecklistStatus,
  type ShoppingSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import {
  entryMethodFor,
  priceSourceFor,
  type AddPath,
} from '@/utils/capture/itemOrigin';
import {
  reportCaptureTimings,
  stopwatch,
} from '@/utils/capture/captureTimings';
import { decideRead, type ReadDecision } from '@/utils/capture/readDecision';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { toPriceField } from '@/utils/format/money';
import { checklistItemForSku } from '@/utils/shopping/checklist';
import { comparisonStore, useComparison } from '@/stores/comparisonStore';
import {
  lineForEntry,
  observationsFor,
  packageKey,
} from '@/utils/compare/entries';
import {
  rankEntries,
  rateOf,
  type CompareEntry,
  type Missing,
} from '@/utils/compare/ranking';
import { describePackage } from '@/utils/format/measurement';
import {
  exceedsDecimalScale,
  formatStoredDecimal,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';
import { goBack } from '@/utils/navigation/goBack';
import {
  isSupportedIdentifier,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';
import {
  addCartItem,
  getActiveSession,
  listItemHistory,
  startSession,
  updateChecklistStatus,
} from '@/services/offline/shoppingRepository';

const {
  lookup: LOOKUP,
  label: LABEL,
  search: SEARCH,
  add: ADD,
  camera: CAMERA,
  entry: ENTRY,
  compare: COMPARE,
} = captureCopy;

/** How much of the screen's bottom the capture dock covers, above the inset. */
const DOCK_ROOM = 84;

/**
 * How long a tap on Ler waits for a product code in the reading box. While a
 * photo is taken too, the wait costs nothing: it ends about when the photo
 * does. Without label reading, the code is all the tap is for.
 */
const CODE_WINDOW_MS = 800;
const CODE_ONLY_WINDOW_MS = 2_000;

/** Package contents the form can hold: what a price is compared by. */
const CONTENT_UNITS = new Set([
  'G',
  'KG',
  'ML',
  'L',
  'UNIT',
  'M',
  'CM',
  'WASH',
]);

/** The form, filled with what a shelf label said about an unknown product. */
function draftFromReading(reading: LabelReading): CartItemDraft {
  const selected = reading.prices.find((option) => option.selected)?.amount;
  const content = reading.product?.packageContent;
  const usable = content && CONTENT_UNITS.has(content.unit);

  return {
    ...EMPTY_DRAFT,
    name: reading.product?.name ?? '',
    brand: reading.product?.brand ?? '',
    packageQuantity: usable ? formatStoredDecimal(content.quantity) : '',
    packageUnit: usable ? content.unit : '',
    priceAmount: selected ? toPriceField(selected) : '',
  };
}

/** Whether the shopper changed any field since the device filled the form. */
function edited(filled: CartItemDraft, shown: CartItemDraft): boolean {
  return (Object.keys(filled) as (keyof CartItemDraft)[]).some(
    (field) => shown[field] !== filled[field],
  );
}

/**
 * The fields the API's answer fills in a form the device filled first: each
 * one still holding what the device put there takes the answer's value, and
 * what the shopper typed stays. A price the answer did not choose leaves the
 * field as it is.
 */
function answeredFields(
  filled: CartItemDraft,
  shown: CartItemDraft,
  answer: CartItemDraft,
): Partial<CartItemDraft> {
  const untouched = (field: keyof CartItemDraft) =>
    shown[field] === filled[field];

  return {
    ...(untouched('name') ? { name: answer.name } : {}),
    ...(untouched('brand') ? { brand: answer.brand } : {}),
    ...(untouched('packageQuantity') && untouched('packageUnit')
      ? {
          packageQuantity: answer.packageQuantity,
          packageUnit: answer.packageUnit,
        }
      : {}),
    ...(untouched('priceAmount') && answer.priceAmount
      ? { priceAmount: answer.priceAmount }
      : {}),
  };
}

/** A line waiting for its price; how it was filled in is decided on adding. */
type PendingLine = Omit<AddCartItemInput, 'entryMethod' | 'priceSource'>;

/**
 * The produce item the product on screen is named after, and what the model
 * answered when the identity came from the photo. Renaming the item in the
 * form drops the item, not the model's answer: that is a rejected suggestion.
 */
type ProduceLine = { slug: string; name: string; feedback?: CaptureFeedback };

/** Paths whose price, when read, came from a produce sign. */
const SIGN_PATHS: readonly AddPath[] = ['produceSign', 'produceCamera'];

function feedbackFor(guess: ProduceGuess): CaptureFeedback {
  return {
    modelVersion: guess.modelVersion,
    suggestedLabel: guess.label,
    confidence: Math.min(1, Math.max(0, guess.probability)).toFixed(4),
  };
}

/** Whole days since a date, never negative. */
function daysSince(isoDate: string): number {
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000),
  );
}

/** Scales the API stores: money with two decimals, amounts with six. */
const MONEY_SCALE = 2;
const QUANTITY_SCALE = 6;

/**
 * The API rejects a line that cites an SKU with details that do not match the
 * catalog, so an edited identity is sent as a manual line instead.
 */
function identityMatches(sku: CatalogSku, values: CartItemValues): boolean {
  return (
    sku.name === values.name &&
    (sku.brand ?? undefined) === values.brand &&
    (sku.variant ?? undefined) === values.variant
  );
}

/**
 * One screen for every way into the basket, in two parts that each do one
 * thing. The dark part is for looking: the camera, read with Ler. The beige
 * card is for typing or choosing: the search at its head, then, one at a time,
 * the ways in (Adicionar manualmente, Do histórico, Da minha lista), the
 * results ending in Adicionar "<termo>", or the form. Every line in the card
 * is the same row, so it reads as one list whatever it holds.
 *
 * A product that resolves rises as a card over the capture, so adding one and
 * reading the next costs no navigation at all.
 */
export default function AddCartItemScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Home usually loaded both already: the screen opens with them and refreshes
  // the trip in the background.
  const [units, setUnits] = useState<MeasurementUnit[]>(
    () => queryClient.getQueryData(measurementUnitsQuery.queryKey) ?? [],
  );
  const [sessionId, setSessionId] = useState<string | null>(
    () =>
      queryClient.getQueryData<ShoppingSession | null>(homeActiveSessionKey)
        ?.id ?? null,
  );
  /** The trip as the server says now; adding waits for it before starting one. */
  const sessionLoad = useRef<Promise<string | null> | null>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogSku[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  /** The term behind the results on screen; the field may differ by now. */
  const [searchedTerm, setSearchedTerm] = useState('');

  const [quickAdd, setQuickAdd] = useState<QuickAddProduct | null>(null);
  const [pending, setPending] = useState<PendingLine | null>(null);
  const [quickAddError, setQuickAddError] = useState<string>();

  const [manualOpen, setManualOpen] = useState(false);
  const [draft, setDraft] = useState<CartItemDraft>(EMPTY_DRAFT);
  const [sku, setSku] = useState<CatalogSku | null>(null);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** The way the product on screen arrived, recorded with the line. */
  const [entryPath, setEntryPath] = useState<AddPath>('manual');

  const [historyOpen, setHistoryOpen] = useState(false);
  const [addedLabel, setAddedLabel] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const formRef = useRef<CartItemFormHandle>(null);
  /** Counts barcode lookups, so only the latest one may act on its answer. */
  const lookupAttempt = useRef(0);

  const support = useLabelReadingSupport();
  const recognition = useProduceRecognitionSupport();
  /** The produce item behind the product on screen, if any. */
  const [produce, setProduce] = useState<ProduceLine | null>(null);
  /** The shelf-label reading behind the product on screen, if any. */
  const [reading, setReading] = useState<LabelReading | null>(null);
  /** What the code printed on that label said about the product on screen. */
  const [productCheck, setProductCheck] = useState<'same' | 'other'>();
  /** Remounts the quick-add card so a new reading refills its price. */
  const [readingKey, setReadingKey] = useState(0);
  /** The quick-add quantity, kept when the card comes back after a reading. */
  const [quickQuantity, setQuickQuantity] = useState(1);
  /** The price the form holds from a reading, so its chip shows as chosen. */
  const [formPrice, setFormPrice] = useState('');
  const readPrices = reading?.prices.map((option) => option.amount) ?? [];
  const label = useLabelReading();
  // While the API confirms a price the device already read (`checking`), the
  // reading is over for the screen: the card shows that price.
  const labelActive =
    label.state.status !== 'idle' && label.state.status !== 'checking';
  /**
   * The label of a product on screen, or of an unknown code, is framed on
   * purpose: the camera stops reading codes and the dock offers a way back.
   */
  const framing =
    label.state.status !== 'idle' &&
    label.state.status !== 'checking' &&
    Boolean(label.state.target.skuId || label.state.target.barcode);
  /** The scanned product whose card shows a price the API is still confirming. */
  const provisionalFor = useRef<string | null>(null);
  /** Counts the photos read, so only a photo's own early reading acts on it. */
  const photoAttempt = useRef(0);
  /**
   * The photo whose printed code is being looked up before the API answers,
   * and whether the API failed meanwhile.
   */
  const codeLookup = useRef<{ photo: number; failed: boolean } | null>(null);
  /** The photo whose printed code brought up the card on screen. */
  const codeCard = useRef<number | null>(null);
  /**
   * The form the device filled from a photo before the API answered, and what
   * it put there: a field still holding it takes the API's value.
   */
  const provisionalForm = useRef<{
    photo: number;
    filled: CartItemDraft;
  } | null>(null);
  /** The API replaced the price the device had put in the form. */
  const [priceCorrected, setPriceCorrected] = useState(false);
  const { listItem } = useLocalSearchParams<{ listItem?: string }>();
  /** The list the purchase started from, and what the cart holds of it. */
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [listName, setListName] = useState<string>();
  const [cartLines, setCartLines] = useState<CartItem[]>([]);
  /** The planned item the next product is bought for, chosen by the shopper. */
  /**
   * The planned item the product being added is bought for: unset, it is the
   * one planned as this very product; `none`, a product the list did not
   * plan. The checklist that opened the screen sets it from the start.
   */
  const [listLink, setListLink] = useState<string | undefined>(listItem);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [checklistError, setChecklistError] = useState<string>();
  const scannerRef = useRef<BarcodeScannerHandle>(null);
  /** The camera is taking the photo, before the reading starts. */
  const [shooting, setShooting] = useState(false);
  const keyboardVisible = useKeyboardVisible();
  const insets = useSafeAreaInsets();
  // The same query the history sheet opens with, so both share one cache.
  const history = useItemHistory('', true);

  /**
   * A comparison in progress. It belongs to this screen: leaving it ends the
   * comparison (see the focus effect below). While it runs, whatever the
   * camera, the search or a sign brings up goes into it instead of onto the
   * quick-add card.
   */
  const comparison = useComparison();
  const comparing = comparison !== null;
  const comparingRef = useRef(comparing);
  comparingRef.current = comparing;
  const ranking = useMemo(
    () => rankEntries(comparison?.entries ?? []),
    [comparison],
  );
  /** The product open for editing in the comparison, one at a time. */
  const [openEntry, setOpenEntry] = useState<{
    id: string;
    focus?: Missing;
  } | null>(null);
  /** The product that just came in, which draws the eye once. */
  const [highlightId, setHighlightId] = useState<string | null>(null);
  /** The search, opened from inside the comparison to put a product in. */
  const [compareSearch, setCompareSearch] = useState(false);
  /**
   * The product the card would show, put in the comparison while its price
   * may still be on its way: a label read with the same tap lands later, and
   * fills this one until the shopper edits it or reads the next.
   */
  const live = useRef<{ id: string; product: QuickAddProduct } | null>(null);

  // The whole screen scrolls, camera included; only the dock stays put.
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  /** Where the card starts in the scroll, right under the camera. */
  const cardTop = useRef(0);
  /** How tall the camera's band is, to tell when it has scrolled away. */
  const bandHeight = useRef(0);
  /** Less than half the camera is in sight: Ler would read blind. */
  const [cameraAway, setCameraAway] = useState(false);
  /**
   * Counts the times the form was opened. It starts under the camera, out of
   * sight on most phones, so each opening scrolls it up; a shopper who tapped
   * and saw nothing change was one of the things the recordings showed.
   */
  const [formOpens, setFormOpens] = useState(0);

  const scrollToCard = useCallback(
    () => scrollRef.current?.scrollTo({ y: cardTop.current, animated: true }),
    [],
  );
  const scrollToCamera = useCallback(
    () => scrollRef.current?.scrollTo({ y: 0, animated: true }),
    [],
  );

  useEffect(() => {
    let active = true;
    const cached = queryClient.getQueryData<ShoppingSession | null>(
      homeActiveSessionKey,
    );

    if (cached) keepList(cached);

    const session = queryClient.fetchQuery({
      queryKey: homeActiveSessionKey,
      queryFn: getActiveSession,
      staleTime: 0,
    });

    sessionLoad.current = session.then(
      (loaded) => loaded?.id ?? null,
      () => null,
    );

    const load = async () => {
      try {
        const [loadedUnits, loaded] = await Promise.all([
          queryClient.fetchQuery(measurementUnitsQuery),
          session,
        ]);

        if (!active) return;

        setUnits(loadedUnits);
        setSessionId(loaded?.id ?? null);
        if (loaded) keepList(loaded);

        // The checklist that opened the screen adds its item at once.
        const planned = loaded?.checklist?.find((item) => item.id === listItem);

        if (planned) void addFromList(planned);
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          describeRequestError(error, {
            fallback: ADD.loadFailed,
          }),
        );
      }
    };

    void load();

    return () => {
      active = false;
    };
    // Loads once per visit; the query client is stable and keepList only sets
    // state, so neither needs to rerun it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * The quick path promises to keep reading, so it says what landed in the
   * cart and gets out of the way on its own. A trip of twenty items would
   * otherwise mean twenty modals.
   */
  useEffect(() => {
    if (!confirmation) return;

    const timer = setTimeout(() => setConfirmation(null), 2600);

    return () => clearTimeout(timer);
  }, [confirmation]);

  const closeQuickAdd = () => {
    // A price still being confirmed belongs to this card; its answer would
    // land on whatever comes next.
    if (label.state.status === 'checking') label.cancel();
    provisionalFor.current = null;
    codeLookup.current = null;
    codeCard.current = null;
    setQuickAdd(null);
    setPending(null);
    setQuickAddError(undefined);
    setReading(null);
    setProductCheck(undefined);
    setProduce(null);
  };

  /**
   * Offers the product for a price and a quantity, without leaving.
   * `keepReading` is for the product a reading still in flight brought up.
   */
  const offer = (
    product: QuickAddProduct,
    payload: PendingLine,
    path: AddPath,
    keepReading = false,
  ) => {
    // Another product on screen: a reading still in flight was for the last one,
    // and the card starts over, even if it stayed up to show a price being
    // confirmed.
    if (!keepReading) label.cancel();
    provisionalFor.current = null;
    codeLookup.current = null;
    codeCard.current = null;
    provisionalForm.current = null;
    setReadingKey((key) => key + 1);
    setEntryPath(path);
    setReading(null);
    setProductCheck(undefined);
    setProduce(null);
    setQuickQuantity(1);
    setManualOpen(false);
    setHistoryOpen(false);
    setAddedLabel(null);
    setConfirmation(null);
    setQuickAddError(undefined);
    setQuickAdd(product);
    setPending(payload);
  };

  /**
   * Opens the full form, carrying whatever is already known. `keepReading` is
   * for a form a reading still in flight filled.
   */
  const openDetails = (
    nextDraft: CartItemDraft,
    resolved: CatalogSku | null,
    code: string | null,
    path: AddPath,
    nextNotice: string | null = null,
    keepReading = false,
  ) => {
    if (!keepReading) label.cancel();
    provisionalFor.current = null;
    codeLookup.current = null;
    codeCard.current = null;
    provisionalForm.current = null;
    setPriceCorrected(false);
    setEntryPath(path);
    setReading(null);
    setProductCheck(undefined);
    setProduce(null);
    setDraft(nextDraft);
    setSku(resolved);
    setScannedCode(code);
    setNotice(nextNotice);
    setQuickAdd(null);
    setPending(null);
    setHistoryOpen(false);
    setAddedLabel(null);
    setConfirmation(null);
    formRef.current?.fillIdentity(nextDraft);
    setManualOpen(true);
    setFormOpens((count) => count + 1);
  };

  const offerSku = (
    found: CatalogSku,
    code: string | null,
    path: AddPath,
    keepReading = false,
  ) =>
    offer(
      {
        name: found.name,
        brand: found.brand,
        variant: found.variant,
        packageContent: found.packageContent,
        unit: UNIT_CODES.package,
        origin: 'catalog',
        barcode: code ?? undefined,
      },
      // The SKU already names the product, and the API refuses a line that
      // carries both a SKU and a barcode.
      {
        skuId: found.id,
        name: found.name,
        brand: found.brand,
        variant: found.variant,
        packageContent: found.packageContent,
        quantity: '1.000000',
        unit: UNIT_CODES.package,
        priceAmount: '0.00',
      },
      path,
      keepReading,
    );

  const lookUp = async (code: string) => {
    const attempt = ++lookupAttempt.current;

    setBusy(true);
    setErrorMessage(undefined);

    try {
      const found = await lookUpBarcode(code);

      // The shopper moved on to a label meanwhile; this code is no longer
      // what they are adding.
      if (attempt !== lookupAttempt.current) return;

      if (found) {
        offerSku(found, code, 'barcode');
      } else {
        // An unknown code still gets the quick path: only the name is missing,
        // and the form is one tap away for whoever wants to fill the rest. The
        // shopper types the identity, so the line is a manual one.
        openDetails(EMPTY_DRAFT, null, code, 'manual', LOOKUP.notFound);
      }
    } catch (error) {
      if (attempt !== lookupAttempt.current) return;

      openDetails(
        EMPTY_DRAFT,
        null,
        code,
        'manual',
        describeRequestError(error, {
          fallback: LOOKUP.failed,
          networkMessage: LOOKUP.offline,
        }) ?? LOOKUP.failed,
      );
    } finally {
      setBusy(false);
    }
  };

  // The camera is memoized; its callback stays the same across renders.
  const handleManualEntry = useCallback(() => {
    codeLookup.current = null;
    setEntryPath('manual');
    setManualOpen(true);
    setFormOpens((count) => count + 1);
  }, []);

  useEffect(() => {
    if (formOpens === 0) return;

    // A frame later, once the form is laid out and the scroll can reach it.
    const frame = requestAnimationFrame(scrollToCard);

    return () => cancelAnimationFrame(frame);
  }, [formOpens, scrollToCard]);

  // A label is read through the camera, which the form may have scrolled away.
  useEffect(() => {
    if (labelActive) scrollToCamera();
  }, [labelActive, scrollToCamera]);

  /** One field serves both lookups: a usable code goes straight to the scan. */
  const runSearch = async () => {
    const term = query.trim();

    if (!term) return;

    codeLookup.current = null;

    if (isSupportedIdentifier(term)) {
      await lookUp(term);

      return;
    }

    setSearching(true);
    setSearchedTerm(term);
    setErrorMessage(undefined);

    try {
      setResults(await searchSkus(term));
      setSearched(true);
    } catch (error) {
      setResults([]);
      setSearched(true);
      setErrorMessage(
        describeRequestError(error, {
          fallback: SEARCH.failed,
        }),
      );
    } finally {
      setSearching(false);
    }
  };

  const selectHistoryEntry = (entry: ItemHistoryEntry) => {
    // In a comparison the last price is only a suggestion, dated, to be
    // confirmed at the shelf.
    if (comparingRef.current) {
      const contents = {
        packageQuantity: formatStoredDecimal(entry.packageContent?.quantity),
        packageUnit: entry.packageContent?.unit ?? '',
      };

      const id = comparisonStore.nextId();

      setHighlightId(id);
      comparisonStore.dispatch({
        type: 'add',
        entry: {
          id,
          skuId: entry.skuId ?? undefined,
          name: entry.name,
          brand: entry.brand,
          variant: entry.variant,
          price: toPriceField(entry.lastPrice.amount),
          ...contents,
          priceUnit:
            !contents.packageUnit && entry.lastPrice.unit !== UNIT_CODES.package
              ? entry.lastPrice.unit
              : undefined,
          catalogPackage: entry.skuId ? packageKey(contents) : undefined,
          priceHint: {
            observedAt: entry.lastPrice.observedAt,
            daysAgo: daysSince(entry.lastPrice.observedAt),
          },
          origin: 'history',
        },
      });
      setHistoryOpen(false);

      return;
    }

    offer(
      {
        name: entry.name,
        brand: entry.brand,
        variant: entry.variant,
        packageContent: entry.packageContent,
        unit: entry.lastPrice.unit,
        suggestedPrice: Number(entry.lastPrice.amount)
          .toFixed(MONEY_SCALE)
          .replace('.', ','),
        origin: 'history',
      },
      {
        skuId: entry.skuId ?? undefined,
        name: entry.name,
        brand: entry.brand,
        variant: entry.variant,
        packageContent: entry.packageContent,
        quantity: '1.000000',
        unit: entry.lastPrice.unit,
        priceAmount: entry.lastPrice.amount,
      },
      'history',
    );
  };

  /**
   * Puts a label reading where it belongs. With a scanned product it fills the
   * quick-add price; a product the label's code names, read on the photo or in
   * its text (the API names it with the reading), becomes that product;
   * anything else fills the form for a new, manual line. A form the device
   * already filled from the same photo (`early`), or the card its printed code
   * brought up (`cardFromCode`), takes the answer in place.
   */
  const applyReading = (
    result: LabelReading,
    target: LabelTarget,
    printedCode?: PrintedCode,
    quiet = false,
    early: CartItemDraft | null = null,
    cardFromCode = false,
  ) => {
    const printedSku = printedCode?.sku ?? null;
    // The card of the product the printed code named, opened before the API
    // answered; an answer that names another product starts over.
    const fromCode =
      cardFromCode &&
      !target.skuId &&
      (!printedSku || printedSku.id === provisionalFor.current)
        ? provisionalFor.current
        : null;
    const skuId = target.skuId ?? fromCode ?? undefined;
    // The card already shows the price the device read; the API's answer
    // replaces that reading without starting the card over, so a price the
    // shopper typed meanwhile stays.
    const confirming = skuId !== undefined && provisionalFor.current === skuId;
    const namedByText =
      result.catalogProduct?.source === 'LABEL_TEXT'
        ? result.catalogProduct.sku
        : null;
    const shown = early ? formRef.current?.values() : undefined;

    provisionalFor.current = null;

    // The form the device filled stays up for a new product, and for one the
    // shopper already started on even if the answer names it.
    if (
      early &&
      shown &&
      (edited(early, shown) || (!printedSku && !namedByText))
    ) {
      fillFormFromAnswer(result, early, shown, printedCode?.barcode);

      return;
    }

    if (result.confidence === 'NONE') {
      if (confirming) setReading(null);
      // The code alone still names the product; its price is typed.
      if (!skuId && printedSku) {
        offerSku(printedSku, printedCode?.barcode ?? null, 'shelfLabel');
        setNotice(null);

        return;
      }
      // A photo of the package, not of a label: nothing to say.
      if (quiet) return;
      // A code nobody knows, on a label nobody could read: the form, with the
      // code, as for a scan.
      if (target.barcode && !skuId) {
        openDetails(
          EMPTY_DRAFT,
          null,
          target.barcode,
          'manual',
          LOOKUP.notFound,
        );

        return;
      }

      setNotice(unreadable(LABEL.unreadable));

      return;
    }

    setNotice(null);

    if (skuId) {
      setReading(result);
      setProductCheck(
        printedSku
          ? printedSku.id === skuId
            ? 'same'
            : 'other'
          : fromCode
            ? 'same'
            : undefined,
      );
      if (!confirming) setReadingKey((key) => key + 1);

      return;
    }

    if (printedSku) {
      offerSku(printedSku, printedCode?.barcode ?? null, 'shelfLabel');
      setReading(result);
      setProductCheck('same');
      setReadingKey((key) => key + 1);

      return;
    }

    if (namedByText) {
      offerSku(namedByText, null, 'shelfLabel');
      setReading(result);
      setReadingKey((key) => key + 1);

      return;
    }

    const nextDraft = draftFromReading(result);

    // The code the shopper scanned before reading the label stays with the
    // line, so the API can still check it.
    openDetails(
      nextDraft,
      null,
      printedCode?.barcode ?? target.barcode ?? result.gtin ?? null,
      'shelfLabel',
    );
    setReading(result);
    setFormPrice(nextDraft.priceAmount);
  };

  /**
   * The form the device filled, with the API's answer in each field the
   * shopper left as the device put it. A price the answer changed there is
   * said; an answer with nothing read keeps the device's reading.
   */
  const fillFormFromAnswer = (
    result: LabelReading,
    early: CartItemDraft,
    shown: CartItemDraft,
    code: string | undefined,
  ) => {
    const fields = answeredFields(early, shown, draftFromReading(result));
    const price = fields.priceAmount ?? shown.priceAmount;

    formRef.current?.fillFields(fields);
    setDraft({ ...shown, ...fields });
    setFormPrice(price);
    setScannedCode((current) => current ?? code ?? result.gtin ?? null);
    setNotice(null);
    setReading((device) =>
      result.confidence === 'NONE'
        ? device && { ...device, provisional: false, kept: true }
        : result,
    );
    setPriceCorrected(
      Boolean(early.priceAmount) && price !== shown.priceAmount,
    );
  };

  /** A failed reading's advice; in the dark, the torch helps. */
  const unreadable = (advice: string) =>
    scannerRef.current?.torchOn() === false
      ? `${advice} ${CAMERA.dark}`
      : advice;

  /** Lets go of a photo nobody will read. */
  const discardLater = (photo: Promise<LabelPhoto | null>) =>
    void photo.then((taken) => taken && discardPhoto(taken.photo.source));

  /**
   * A code read with a tap on Ler. A product the catalog knows comes up at
   * once, and the label in the same photo, if there is one, fills its price on
   * that card. An unknown code is read from the label in the photo, which fills
   * the form; without a readable label, the form opens with the code.
   */
  const readCode = async (code: string, photo: Promise<LabelPhoto | null>) => {
    const attempt = ++lookupAttempt.current;
    const looked = stopwatch();
    let found: CatalogSku | null;

    setBusy(true);
    setErrorMessage(undefined);

    try {
      found = await lookUpBarcode(code);
    } catch (error) {
      discardLater(photo);
      if (attempt !== lookupAttempt.current) return;

      openDetails(
        EMPTY_DRAFT,
        null,
        code,
        'manual',
        describeRequestError(error, {
          fallback: LOOKUP.failed,
          networkMessage: LOOKUP.offline,
        }) ?? LOOKUP.failed,
      );

      return;
    } finally {
      setBusy(false);
      reportCaptureTimings('code', { lookup: looked() });
    }

    if (attempt !== lookupAttempt.current) {
      discardLater(photo);

      return;
    }

    if (found) {
      offerSku(found, code, 'barcode');

      const taken = await photo;

      if (!taken) return;
      if (attempt !== lookupAttempt.current) {
        discardPhoto(taken.photo.source);

        return;
      }

      // The card is up: the label's reading fills its price in place.
      provisionalFor.current = found.id;
      void readPhoto(taken, { target: { skuId: found.id }, background: true });

      return;
    }

    const taken = await photo;

    if (taken && attempt === lookupAttempt.current) {
      void readPhoto(taken, { target: { barcode: code } });

      return;
    }
    if (taken) discardPhoto(taken.photo.source);

    // An unknown code still gets the quick path: only the name is missing.
    openDetails(EMPTY_DRAFT, null, code, 'manual', LOOKUP.notFound);
  };

  /**
   * Reads what the camera shows when the shopper taps Ler: a product's code in
   * the reading box, if one shows up within a moment, and the photo of the
   * label, taken at the same time. The label of a product on screen is framed
   * on purpose, so only its photo is taken. Without label reading, Ler only
   * reads codes.
   */
  const shoot = async () => {
    const camera = scannerRef.current;

    if (!camera || shooting) return;

    // A code still being looked up must not take the screen from this tap.
    lookupAttempt.current++;
    setShooting(true);

    const takesPhoto = support.available;
    const code = framing
      ? Promise.resolve(undefined)
      : camera.listenForCode(takesPhoto ? CODE_WINDOW_MS : CODE_ONLY_WINDOW_MS);
    const photo: Promise<LabelPhoto | null> = takesPhoto
      ? camera.takeLabelPhoto().catch((error: unknown) => {
          // The camera's own reason, for the capture timings; never the image.
          reportCaptureTimings('photo', {
            outcome: 'failed',
            reason: error instanceof Error ? error.message : String(error),
          });

          return null;
        })
      : Promise.resolve(null);
    let scanned: ScannedBarcode | undefined;
    let taken: LabelPhoto | null = null;

    try {
      scanned = await code;
      if (!scanned) taken = await photo;
    } finally {
      setShooting(false);
    }

    if (scanned) {
      await readCode(scanned.data, photo);

      return;
    }
    if (!taken) {
      setNotice(takesPhoto ? unreadable(CAMERA.unreadable) : CAMERA.noCode);

      return;
    }

    await readPhoto(taken);
  };

  /**
   * Offers a fruit or vegetable for its weight or count. Its name comes from
   * the sign or the produce list; its price, only from a sign in the photo.
   */
  const offerProduce = (
    decision: Extract<ReadDecision, { kind: 'produce' }>,
    sign: LabelReading | undefined,
    guess: ProduceGuess | undefined,
  ) => {
    const { produce: choice, from } = decision;
    const item = (slug: string | undefined) =>
      recognition.produceItems.find((known) => known.slug === slug);
    const name =
      choice.name ?? item(choice.slug)?.name ?? nameFromSlug(choice.slug);
    const unit: ProduceUnit =
      choice.unit ?? produceUnitOf(item(choice.slug) ?? item(choice.species));

    offer(
      { name, unit, origin: 'produce' },
      {
        produceSlug: choice.slug,
        quantity: '1.000000',
        unit,
        priceAmount: choice.price ?? '0.00',
      },
      from === 'camera' ? 'produceCamera' : 'produceSign',
    );
    setProduce({
      slug: choice.slug,
      name,
      feedback: from === 'camera' && guess ? feedbackFor(guess) : undefined,
    });
    if (choice.price && sign) {
      setReading(sign);
      setReadingKey((key) => key + 1);
    }
  };

  /**
   * The form, filled with what the device read, while the API reads the label;
   * `answerDue` is false once the API failed, so nothing will come to fill it.
   */
  const fillFormEarly = (
    photo: number,
    provisional: LabelReading,
    code: string | null,
    answerDue = true,
  ) => {
    const nextDraft = draftFromReading(provisional);

    openDetails(nextDraft, null, code, 'shelfLabel', null, true);
    setReading(provisional);
    setFormPrice(nextDraft.priceAmount);
    if (!answerDue) return;
    // What the form holds now: an open form keeps its quantity and unit, and
    // its price when the device chose none.
    provisionalForm.current = {
      photo,
      filled: formRef.current?.values() ?? nextDraft,
    };
  };

  /**
   * The prices the device read on a label, shown while the API confirms them:
   * on the card of the product on screen; on the card of the product the
   * label's printed code names, looked up as a scan would; or on the form, for
   * a label without a code or with one the catalog does not know. Returns
   * whether they are shown; a comparison waits for the API.
   */
  const showProvisional = (
    photo: number,
    provisional: LabelReading,
    target: LabelTarget,
    printedBarcode?: string,
  ): boolean => {
    if (target.skuId) {
      // The card shows this product: the one framed, or the one a code read
      // with the same tap brought up (whose card is already open).
      const shown = provisionalFor.current === target.skuId;

      if (!shown && pending?.skuId !== target.skuId) return false;

      provisionalFor.current = target.skuId;
      setNotice(null);
      setReading(provisional);
      setProductCheck(undefined);
      // A card already up keeps what the shopper typed; one that comes back up
      // after framing starts from the price read.
      if (!shown) setReadingKey((key) => key + 1);

      return true;
    }
    if (comparingRef.current) return false;
    // No code, or the unknown code the shopper scanned before the label.
    if (!printedBarcode || printedBarcode === target.barcode) {
      fillFormEarly(photo, provisional, target.barcode ?? null);

      return true;
    }

    const attempt = lookupAttempt.current;

    codeLookup.current = { photo, failed: false };
    void lookUpBarcode(printedBarcode)
      // A catalog that does not answer: the form, as for an unknown code but
      // without saying it is unknown; the API's answer may still name it.
      .catch(() => null)
      .then((found) => {
        const looked = codeLookup.current;

        // The API answered first, or the shopper moved on.
        if (
          looked?.photo !== photo ||
          attempt !== lookupAttempt.current ||
          comparingRef.current
        ) {
          return;
        }

        // The API failed meanwhile: the device's reading stands as read.
        const shown = looked.failed
          ? { ...provisional, provisional: false }
          : provisional;

        if (!found) {
          fillFormEarly(photo, shown, printedBarcode, !looked.failed);

          return;
        }

        offerSku(found, printedBarcode, 'shelfLabel', true);
        if (!looked.failed) {
          provisionalFor.current = found.id;
          codeCard.current = photo;
        }
        setNotice(null);
        setReading(shown);
        setProductCheck('same');
      });

    return true;
  };

  /** Reads the photo and puts the result to use. */
  const readPhoto = async (
    photo: LabelPhoto,
    options: Pick<CaptureOptions, 'target' | 'background'> = {},
  ) => {
    const attempt = ++photoAttempt.current;
    let shownEarly: LabelReading | null = null;
    const camera = scannerRef.current;
    const outcome = await label.capture(photo, {
      ...options,
      // A product already on screen is not held up by another photo.
      ...(camera && !options.background
        ? { retake: () => camera.takeLabelPhoto() }
        : {}),
      onProvisional: (provisional, target, printedBarcode) => {
        const shown = showProvisional(
          attempt,
          provisional,
          target,
          printedBarcode,
        );

        if (shown) shownEarly = provisional;

        return shown;
      },
    });
    // A reading behind a product already on screen fills its price or stays
    // silent: the product itself is what the shopper asked for.
    const quiet = Boolean(options.background);
    // The form this photo's early reading filled, if it is still on screen.
    const early =
      provisionalForm.current?.photo === attempt
        ? provisionalForm.current.filled
        : null;
    // The card the printed code brought up before the API answered.
    const cardFromCode =
      codeCard.current === attempt && provisionalFor.current !== null;
    /** The early reading stands as read, no longer being confirmed. */
    const keepEarly = () =>
      setReading((shown) =>
        shown === shownEarly && shown?.provisional
          ? { ...shown, provisional: false, kept: true }
          : shown,
      );
    const looking = codeLookup.current?.photo === attempt;

    if (codeCard.current === attempt) codeCard.current = null;
    if (early) provisionalForm.current = null;

    // A printed code still being looked up when the API failed opens its
    // product, or the form, with the device's reading.
    if (looking && outcome.status === 'failed' && codeLookup.current) {
      codeLookup.current.failed = true;

      return;
    }
    if (looking) codeLookup.current = null;

    // A photo replaced by the next leaves its early reading as read.
    if (outcome.status === 'cancelled') {
      if (early) keepEarly();
      // The card it filled no longer waits for this photo's answer.
      if (
        cardFromCode ||
        (options.target?.skuId &&
          provisionalFor.current === options.target.skuId)
      ) {
        provisionalFor.current = null;
      }

      return;
    }

    // A failed one leaves its price, to be checked by eye.
    if (outcome.status === 'failed' && (provisionalFor.current || early)) {
      provisionalFor.current = null;
      setReading((shown) =>
        shown?.provisional ? { ...shown, provisional: false } : shown,
      );
      // The form or the card the early reading filled stays as it is.
      if (early || cardFromCode) return;
    }

    if (outcome.status === 'failed') {
      const code = options.target?.barcode;

      // The code was read even if the label was not: the form, with it.
      if (code && !options.target?.skuId) {
        openDetails(EMPTY_DRAFT, null, code, 'manual', LOOKUP.notFound);
      } else if (!quiet) {
        setNotice(unreadable(framing ? LABEL.unreadable : CAMERA.unreadable));
      }

      return;
    }

    const { reading: read, target, printedCode, guess } = outcome;
    const decision = decideRead({
      reading: read,
      forProduct: Boolean(target.skuId) || cardFromCode,
      catalogProduct: Boolean(read?.catalogProduct),
      guess,
      notFoundLabel: recognition.notFoundLabel,
      preselect: recognition.preselect,
    });

    // The form the device filled was not a product label after all. Untouched,
    // it gives way to what the photo was; changed, it stays. An answer with no
    // price keeps the device's price, and still fills the name it read.
    if (early && decision.kind !== 'label') {
      const shown = formRef.current?.values();

      if (decision.kind === 'nothing' && read && shown) {
        fillFormFromAnswer(read, early, shown, printedCode?.barcode);

        return;
      }
      if (decision.kind === 'nothing' || (shown && edited(early, shown))) {
        keepEarly();

        return;
      }
    }

    switch (decision.kind) {
      case 'label':
        if (read) {
          applyReading(read, target, printedCode, quiet, early, cardFromCode);
        } else if (!quiet) setNotice(unreadable(CAMERA.unreadable));

        return;
      case 'produce':
        setNotice(null);
        offerProduce(decision, read, guess);

        return;
      case 'signLine': {
        const unit = decision.unit ?? UNIT_CODES.kilogram;

        setNotice(null);
        offer(
          { name: decision.name, unit, origin: 'produce' },
          {
            name: decision.name,
            quantity: '1.000000',
            unit,
            priceAmount: decision.price ?? '0.00',
          },
          'produceSign',
        );
        if (read) {
          setReading(read);
          setReadingKey((key) => key + 1);
        }

        return;
      }
      case 'signForm': {
        const nextDraft: CartItemDraft = {
          ...EMPTY_DRAFT,
          unit: UNIT_CODES.kilogram,
          priceAmount: decision.price ? toPriceField(decision.price) : '',
        };

        openDetails(nextDraft, null, null, 'produceSign');
        if (read) setReading(read);
        setFormPrice(nextDraft.priceAmount);

        return;
      }
      case 'nothing':
        if (quiet) return;
        // A code nobody knows, on a label nobody could read: the form, with
        // the code, as for a scan.
        if (target.barcode && !target.skuId) {
          openDetails(
            EMPTY_DRAFT,
            null,
            target.barcode,
            'manual',
            LOOKUP.notFound,
          );

          return;
        }
        setNotice(
          unreadable(target.skuId ? LABEL.unreadable : CAMERA.unreadable),
        );
    }
  };

  /**
   * The quick-add product in the full form, carrying what the card held: the
   * price and quantity as they stand, and the label reading behind them.
   */
  const openQuickAddDetails = (values: {
    priceAmount: string;
    quantity: string;
  }) => {
    if (!quickAdd) return;

    const kept = reading;
    const keptProduce = produce;
    const identity =
      quickAdd.origin === 'produce'
        ? { ...EMPTY_DRAFT, name: quickAdd.name, unit: quickAdd.unit }
        : quickAdd.origin === 'history'
          ? draftFromHistoryEntry({
              name: quickAdd.name,
              brand: quickAdd.brand,
              variant: quickAdd.variant,
              packageContent: quickAdd.packageContent,
              lastPrice: {
                amount: pending?.priceAmount ?? '0',
                unit: quickAdd.unit,
                observedAt: new Date().toISOString(),
              },
              skuId: pending?.skuId ?? null,
              timesPurchased: 1,
              lastPurchasedAt: new Date().toISOString(),
            })
          : draftFromSku({
              id: pending?.skuId ?? 'sku',
              name: quickAdd.name,
              brand: quickAdd.brand,
              variant: quickAdd.variant,
              packageContent: quickAdd.packageContent,
            });
    const nextDraft: CartItemDraft = {
      ...identity,
      quantity: values.quantity,
      ...(values.priceAmount ? { priceAmount: values.priceAmount } : {}),
    };

    // The catalog product stays behind the form, so the line keeps its SKU
    // unless the shopper rewrites its identity.
    const resolved: CatalogSku | null = pending?.skuId
      ? {
          id: pending.skuId,
          name: quickAdd.name,
          brand: quickAdd.brand,
          variant: quickAdd.variant,
          packageContent: quickAdd.packageContent,
        }
      : null;

    // More details do not change how the product arrived.
    openDetails(nextDraft, resolved, quickAdd.barcode ?? null, entryPath);

    if (kept) {
      setReading(kept);
      setFormPrice(nextDraft.priceAmount);
    }
    setProduce(keptProduce);
  };

  /** Frames a label for the product on screen, or for a new one. */
  const readLabelFor = (target: LabelTarget) => {
    // A code still being looked up must not take the screen from the label.
    lookupAttempt.current++;
    setNotice(null);
    setErrorMessage(undefined);
    setManualOpen(false);
    label.start(target);
  };

  /**
   * Keeps the list the purchase carries, as the server last answered it, and
   * the trip Home shows, so going back needs no reload to be current.
   */
  function keepList(session: ShoppingSession) {
    setChecklist(session.checklist ?? []);
    setListName(session.shoppingListName);
    setCartLines(session.items);
    queryClient.setQueryData(homeActiveSessionKey, session);
  }

  /**
   * The planned item a product joins: the one the shopper chose, or else the
   * one planned as this very catalog product, without asking.
   */
  const listItemFor = (skuId: string | undefined) =>
    listLink === 'none'
      ? undefined
      : listLink
        ? checklist.find((item) => item.id === listLink)
        : checklistItemForSku(checklist, skuId);

  /** The field that ties the product being added to the list, if any. */
  const listField = (skuId: string | undefined) =>
    checklist.length > 0 ? (
      <ListLinkField
        checklist={checklist}
        onChange={setListLink}
        selected={listItemFor(skuId)}
      />
    ) : null;

  const setChecklistStatus = async (
    item: ChecklistItem,
    status: ChecklistStatus,
  ) => {
    if (!sessionId) return;

    setChecklistError(undefined);

    try {
      keepList(await updateChecklistStatus(sessionId, item.id, status));
    } catch (error) {
      setChecklistError(
        describeRequestError(error, {
          fallback: 'Não foi possível atualizar a lista. Tente novamente.',
        }),
      );
    }
  };

  /**
   * Starting the trip is the side effect of adding its first product. An add
   * made before the screen knew of the open trip waits for it rather than
   * trying to start a second one; one started meanwhile elsewhere is adopted.
   */
  const ensureSession = async () => {
    const known = sessionId ?? (await sessionLoad.current) ?? null;
    let target = known;

    if (!target) {
      try {
        target = (await startSession()).id;
      } catch (error) {
        const failure = classifyRequestError(error);
        const open =
          failure.kind === 'http' && failure.status === 409
            ? await getActiveSession()
            : null;

        if (!open) throw error;
        target = open.id;
      }
    }

    setSessionId(target);

    return target;
  };

  /** Clears the field so the next read or search starts from nothing. */
  const clearSearch = () => {
    setQuery('');
    setResults([]);
    setSearched(false);
    setSearchedTerm('');
  };

  /** An emptied field is a search given up: the card goes back to the ways in. */
  const changeQuery = (text: string) => {
    if (text.trim()) setQuery(text);
    else clearSearch();
  };

  /** What was searched becomes the name, so it is never typed twice. */
  const addSearchedTerm = () =>
    openDetails({ ...EMPTY_DRAFT, name: searchedTerm }, null, null, 'manual');

  const addQuickly = async (values: {
    priceAmount: string;
    quantity: string;
  }) => {
    if (!pending) return;

    if (values.priceAmount.includes('-')) {
      setQuickAddError('O preço deve ficar entre R$ 0,01 e R$ 99.999,00.');

      return;
    }

    if (exceedsDecimalScale(values.priceAmount, MONEY_SCALE)) {
      setQuickAddError('O preço deve ter no máximo 2 casas decimais.');

      return;
    }

    if (values.quantity.includes('-')) {
      setQuickAddError('A quantidade deve ser maior que zero.');

      return;
    }

    if (exceedsDecimalScale(values.quantity, QUANTITY_SCALE)) {
      setQuickAddError('A quantidade deve ter no máximo 6 casas decimais.');

      return;
    }

    const price = parseDecimalInput(values.priceAmount);
    const amount = parseDecimalInput(values.quantity);

    if (price === null || price <= 0) {
      setQuickAddError(captureCopy.card.priceRequired);

      return;
    }

    if (amount === null || amount <= 0) {
      setQuickAddError('Informe uma quantidade válida.');

      return;
    }

    // The card closes and the scanner comes back at once; the shopper reads
    // the next product while this one is saved. A failure brings the card
    // back as it was, with the reason.
    const line = pending;
    const product = quickAdd;
    const kept = { reading, productCheck, produce };
    const listItemId = listItemFor(pending.skuId)?.id;
    const added = quickAdd?.name ?? pending.name ?? 'Item';

    setQuickAddError(undefined);
    setListLink(undefined);
    closeQuickAdd();
    clearSearch();
    setConfirmation(added);

    try {
      const updated = await addCartItem(await ensureSession(), {
        ...line,
        quantity: toDecimalString(amount, QUANTITY_SCALE),
        priceAmount: toDecimalString(price, MONEY_SCALE),
        priceUnit: line.unit,
        entryMethod: entryMethodFor(entryPath),
        priceSource: priceSourceFor(
          values.priceAmount,
          readPrices,
          SIGN_PATHS.includes(entryPath) ? 'PRODUCE_SIGN' : 'SHELF_LABEL',
        ),
        sessionListItemId: listItemId,
        captureFeedback: produce?.feedback,
      });

      keepList(updated);
    } catch (error) {
      setConfirmation(null);
      // The price typed comes back as the card's starting price.
      setQuickAdd(
        product && { ...product, suggestedPrice: values.priceAmount },
      );
      setPending(line);
      setReading(kept.reading);
      setProductCheck(kept.productCheck);
      setProduce(kept.produce);
      setQuickAddError(
        describeRequestError(error, {
          fallback: ADD.failed,
          httpStatusMessages: {
            400: ADD.rejected,
            409: ADD.changed,
          },
        }),
      );
    }
  };

  const submitItem = async (values: CartItemValues) => {
    setBusy(true);
    setErrorMessage(undefined);

    // Added before the API answered: what is on screen is added, and the
    // answer is dropped.
    if (provisionalForm.current) {
      label.cancel();
      provisionalForm.current = null;
      setReading((shown) =>
        shown?.provisional
          ? { ...shown, provisional: false, kept: true }
          : shown,
      );
    }

    const skuId = sku && identityMatches(sku, values) ? sku.id : undefined;
    // A renamed fruit no longer names the produce item: the line is the
    // shopper's own. From a photo, it still says the suggestion was rejected.
    const produceKept = produce && values.name.trim() === produce.name;
    const entryMethod =
      (sku && !skuId) ||
      (produce && !produceKept && entryPath !== 'produceCamera')
        ? 'MANUAL'
        : entryMethodFor(entryPath);

    try {
      const updated = await addCartItem(await ensureSession(), {
        skuId,
        sessionListItemId: listItemFor(skuId)?.id,
        barcode: skuId ? undefined : (scannedCode ?? undefined),
        name: values.name,
        brand: values.brand,
        variant: values.variant,
        packageContent:
          values.packageQuantity && values.packageUnit
            ? { quantity: values.packageQuantity, unit: values.packageUnit }
            : undefined,
        quantity: values.quantity,
        unit: values.unit,
        priceAmount: values.priceAmount,
        priceUnit: values.unit,
        // A catalog product whose name or brand the shopper rewrote is sent as
        // a manual line, and its identity was typed.
        entryMethod,
        priceSource: priceSourceFor(
          values.priceAmount,
          readPrices,
          SIGN_PATHS.includes(entryPath) ? 'PRODUCE_SIGN' : 'SHELF_LABEL',
        ),
        produceSlug: produceKept ? produce.slug : undefined,
        captureFeedback:
          entryPath === 'produceCamera' ? produce?.feedback : undefined,
      });

      keepList(updated);
      setListLink(undefined);
      setDraft(EMPTY_DRAFT);
      setReading(null);
      setProduce(null);
      setSku(null);
      setScannedCode(null);
      setNotice(null);
      setManualOpen(false);
      formRef.current?.fillIdentity(EMPTY_DRAFT);
      clearSearch();
      // The form is a deliberate detour, so this one asks where to go next.
      setAddedLabel(values.name);
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: ADD.failed,
          httpStatusMessages: {
            400: ADD.rejected,
            409: ADD.changedWhileEditing,
          },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  /** A product the quick-add card would show, as a product to compare. */
  const entryFromCard = (
    product: QuickAddProduct,
    payload: PendingLine,
    path: AddPath,
    price: string,
  ): CompareEntry => {
    const contents = {
      packageQuantity: formatStoredDecimal(product.packageContent?.quantity),
      packageUnit: product.packageContent?.unit ?? '',
    };
    const read = reading?.prices.find((option) => option.selected)?.amount;

    return {
      id: comparisonStore.nextId(),
      skuId: payload.skuId,
      barcode: payload.skuId ? undefined : product.barcode,
      produceSlug: payload.produceSlug,
      name: product.name,
      brand: product.brand,
      variant: product.variant,
      price,
      ...contents,
      // Produce is priced by the kilo or by the piece: the price is the rate.
      priceUnit: product.origin === 'produce' ? payload.unit : undefined,
      readAmount: read,
      catalogPackage: payload.skuId ? packageKey(contents) : undefined,
      origin: path,
    };
  };

  // While comparing, a product brought up goes into the comparison and the
  // card stays out of sight; its state keeps receiving the label's price.
  useEffect(() => {
    if (!comparingRef.current || !quickAdd || !pending) return;

    const price =
      Number(pending.priceAmount) > 0
        ? toPriceField(pending.priceAmount)
        : (quickAdd.suggestedPrice ?? '');
    const entry = entryFromCard(quickAdd, pending, entryPath, price);

    comparisonStore.dispatch({ type: 'add', entry });
    setHighlightId(entry.id);
    live.current = { id: entry.id, product: quickAdd };
    setCompareSearch(false);
    clearSearch();
    // Runs once per product brought up: a new product is a new card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickAdd]);

  // The label read with the same tap, landing after the product.
  useEffect(() => {
    const current = live.current;

    if (!comparingRef.current || !current || !reading) return;
    if (quickAdd !== current.product) return;
    // A label that names another product says nothing of this one's price.
    if (productCheck === 'other') return;

    const amount = reading.prices.find((option) => option.selected)?.amount;

    if (!amount) return;

    comparisonStore.dispatch({
      type: 'update',
      id: current.id,
      patch: { price: toPriceField(amount), readAmount: amount },
      fromReading: true,
    });
  }, [productCheck, quickAdd, reading]);

  // While comparing, the form is never shown: what would fill it becomes a
  // product of the comparison, opened for whatever it still lacks.
  useEffect(() => {
    if (formOpens === 0 || !comparingRef.current) return;

    const contents = {
      packageQuantity: draft.packageQuantity,
      packageUnit: draft.packageUnit,
    };
    const read = SIGN_PATHS.includes(entryPath) || entryPath === 'shelfLabel';
    const entry: CompareEntry = {
      id: comparisonStore.nextId(),
      skuId: sku?.id,
      barcode: sku ? undefined : (scannedCode ?? undefined),
      name: draft.name,
      brand: draft.brand || undefined,
      variant: draft.variant || undefined,
      price: draft.priceAmount,
      ...contents,
      priceUnit:
        !draft.packageUnit && draft.unit !== UNIT_CODES.package
          ? draft.unit
          : undefined,
      readAmount: read && draft.priceAmount ? draft.priceAmount : undefined,
      catalogPackage: sku ? packageKey(contents) : undefined,
      origin: entryPath,
    };

    comparisonStore.dispatch({ type: 'add', entry });
    setHighlightId(entry.id);
    live.current = null;
    // Nothing else is coming for this product: it opens at what it lacks.
    const rated = rateOf(entry);

    setOpenEntry({
      id: entry.id,
      focus: rated.kind === 'missing' ? rated.missing : undefined,
    });
    setManualOpen(false);
    setNotice(null);
    setCompareSearch(false);
    clearSearch();
    // Runs once per opening, with the draft that opening set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpens]);

  // Leaving the screen ends a comparison, as Sair does: going to the cart
  // stacks the cart over this screen without unmounting it, so it is losing
  // focus, not unmounting, that counts. The prices seen are still kept.
  useFocusEffect(
    useCallback(
      () => () => {
        // The torch is for this screen only.
        scannerRef.current?.turnTorchOff();

        const left = comparisonStore.get();

        if (!left) return;
        void recordPriceObservations(observationsFor(left.entries)).catch(
          () => undefined,
        );
        comparisonStore.clear();
      },
      [],
    ),
  );

  /** Starts comparing from the product on the card, as it stands. */
  const compareFromCard = (values: { priceAmount: string }) => {
    if (!quickAdd || !pending) return;

    const entry = entryFromCard(
      quickAdd,
      pending,
      entryPath,
      values.priceAmount,
    );

    comparisonStore.dispatch({ type: 'start', sessionId, entries: [entry] });
    setHighlightId(entry.id);
    closeQuickAdd();
    live.current = null;
    scrollToCamera();
  };

  /** Starts comparing with nothing in yet: the next product read goes in. */
  const startComparing = () => {
    codeLookup.current = null;
    comparisonStore.dispatch({ type: 'start', sessionId, entries: [] });
    setOpenEntry(null);
    scrollToCamera();
  };

  /**
   * Ends the comparison, settled one way or another. The prices seen are kept
   * for the next one, the products not taken included; that is a help for next
   * time, not part of this decision, so a failure says nothing.
   */
  const finishComparing = () => {
    const seen = observationsFor(comparisonStore.get()?.entries ?? []);

    void recordPriceObservations(seen).catch(() => undefined);
    comparisonStore.clear();
    closeQuickAdd();
    live.current = null;
    setOpenEntry(null);
    setCompareSearch(false);
    setListLink(undefined);
  };

  /**
   * Takes one product: a new line, or, when the comparison started from a
   * cart line, the swap of that line, keeping how much of it was bought.
   */
  const takeEntry = async (entry: CompareEntry) => {
    if (!comparison) return;

    const replacingId = comparison.replacingItemId;

    // Keeping the line already in the cart changes nothing.
    if (replacingId && entry.inCart) {
      finishComparing();
      goBack('/basket');

      return;
    }

    const replacing = replacingId
      ? cartLines.find((line) => line.id === replacingId)
      : undefined;

    if (replacingId && !replacing) {
      setErrorMessage('Este item não está mais na compra. Volte ao carrinho.');

      return;
    }

    const line = lineForEntry(entry, {
      replacing,
      listItemId: listItemFor(entry.skuId)?.id,
    });

    if (!line) {
      setOpenEntry({ id: entry.id, focus: 'price' });

      return;
    }

    setBusy(true);
    setErrorMessage(undefined);

    try {
      const target = await ensureSession();
      const updated = replacing
        ? await substituteCartItem(target, replacing.id, line)
        : await addCartItem(target, line);

      keepList(updated);
      finishComparing();
      if (replacing) {
        goBack('/basket');
      } else {
        setConfirmation(entry.name);
        scrollToCamera();
      }
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: ADD.failed,
          httpStatusMessages: { 400: ADD.rejected, 409: ADD.changed },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  /** The last price paid for a planned item, if it was bought before. */
  const lastPriceFor = async (item: ChecklistItem) => {
    try {
      const found = await queryClient.fetchQuery({
        queryKey: ['item-history', item.name],
        queryFn: () => listItemHistory({ q: item.name }),
        staleTime: 60_000,
      });
      const name = item.name.trim().toLowerCase();
      const match = found.find((entry) =>
        item.skuId
          ? entry.skuId === item.skuId
          : !entry.skuId && entry.name.trim().toLowerCase() === name,
      );

      return match?.lastPrice;
    } catch {
      // A suggestion only: without history, the price is typed.
      return undefined;
    }
  };

  /**
   * A planned item, added with what the list planned for it (name, brand,
   * contents, product), tied to that item, and the last price paid for it as
   * a suggestion to confirm. Only the shelf price is left to the shopper.
   */
  const addFromList = async (item: ChecklistItem) => {
    setChecklistOpen(false);
    setListLink(item.id);

    const last = await lastPriceFor(item);
    const byWeight =
      !item.packageContent && item.plannedUnit === UNIT_CODES.kilogram;
    const unit = byWeight ? UNIT_CODES.kilogram : UNIT_CODES.package;
    const path: AddPath = item.skuId ? 'catalogSearch' : 'manual';

    if (comparingRef.current) {
      const contents = {
        packageQuantity: formatStoredDecimal(item.packageContent?.quantity),
        packageUnit: item.packageContent?.unit ?? '',
      };
      const entry: CompareEntry = {
        id: comparisonStore.nextId(),
        skuId: item.skuId,
        name: item.name,
        brand: item.brand,
        variant: item.variant,
        price: last ? toPriceField(last.amount) : '',
        ...contents,
        priceUnit: byWeight ? UNIT_CODES.kilogram : undefined,
        catalogPackage: item.skuId ? packageKey(contents) : undefined,
        priceHint: last
          ? { observedAt: last.observedAt, daysAgo: daysSince(last.observedAt) }
          : undefined,
        origin: path,
      };
      const rated = rateOf(entry);

      comparisonStore.dispatch({ type: 'add', entry });
      setHighlightId(entry.id);
      // The shelf price is what is left to give, or to confirm.
      setOpenEntry({
        id: entry.id,
        focus: rated.kind === 'missing' ? rated.missing : 'price',
      });

      return;
    }

    offer(
      {
        name: item.name,
        brand: item.brand,
        variant: item.variant,
        packageContent: item.packageContent,
        unit,
        suggestedPrice: last ? toPriceField(last.amount) : undefined,
        origin: last ? 'history' : item.skuId ? 'catalog' : 'unknown',
      },
      {
        skuId: item.skuId,
        name: item.name,
        brand: item.brand,
        variant: item.variant,
        packageContent: item.packageContent,
        quantity: '1.000000',
        unit,
        priceAmount: last?.amount ?? '0.00',
      },
      path,
    );

    // Bought by the package, the list says how many.
    const planned = Number(item.plannedQuantity);

    if (!byWeight && Number.isInteger(planned) && planned > 1) {
      setQuickQuantity(planned);
    }
  };

  /** What the card shows: one thing at a time, under one header. */
  const cardView:
    'comparison' | 'form' | 'searching' | 'results' | 'empty' | 'options' =
    comparing && !compareSearch
      ? 'comparison'
      : manualOpen && !comparing
        ? 'form'
        : searching
          ? 'searching'
          : results.length > 0
            ? 'results'
            : searched
              ? 'empty'
              : 'options';
  // A way in shows only when it leads somewhere. The history row goes only
  // once the history came back empty: loading, or failing, it stays, and its
  // sheet says the rest.
  const showHistory = !(history.isSuccess && history.items.length === 0);
  const showList = checklist.length > 0;
  /** The form is titled by the way that opened it; a code is never shown. */
  const formTitle =
    entryPath === 'manual' ? ENTRY.manualTitle : ENTRY.detailsTitle;
  // What a tap on Ler found wrong belongs to the camera; a code the catalog
  // does not know opens the form, which says so itself.
  const cameraNotice = notice && notice !== LOOKUP.notFound ? notice : null;

  // The controls step aside for whatever rises from the bottom, and for the
  // keyboard; the label mode itself always keeps its shutter. Without label
  // reading (iOS, Expo Go, the web) Ler still reads barcodes.
  // The form no longer hides it: Ler stays in reach while the form is filled.
  const dockVisible =
    !keyboardVisible &&
    (labelActive || quickAdd === null || comparing) &&
    !historyOpen &&
    addedLabel === null;
  // The cheapest is one thumb away from Ler while comparing.
  const cheapest = ranking.ranked[0]?.entry;
  // The product just read, while the label read with the same tap may still
  // bring its price.
  const readingId =
    comparing &&
    live.current &&
    quickAdd === live.current.product &&
    (shooting || labelActive || label.state.status === 'checking')
      ? live.current.id
      : null;

  return (
    <SafeAreaView edges={[]} style={styles.screen}>
      <EntryHeader onBack={() => goBack('/basket')} />

      <KeyboardAwareScrollView
        bottomOffset={spacing['2xl']}
        // The scroll ends where the beige section does: no bounce or glow
        // past it shows the dark screen behind.
        bounces={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onScroll={({ nativeEvent }) => {
          const away =
            bandHeight.current > 0 &&
            nativeEvent.contentOffset.y > bandHeight.current / 2;

          // Renders only when the answer changes, not on every frame.
          setCameraAway((current) => (current === away ? current : away));
        }}
        overScrollMode="never"
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        testID="add-item-scroll"
      >
        <View
          onLayout={({ nativeEvent }) => {
            bandHeight.current = nativeEvent.layout.height;
          }}
          testID="camera-band"
        >
          <BarcodeScannerView
            busy={
              busy ||
              label.state.status === 'processing' ||
              label.state.status === 'reading'
            }
            holdStill={shooting || label.state.status === 'retaking'}
            message={cameraNotice}
            mode={framing ? 'label' : 'barcode'}
            onManualEntry={handleManualEntry}
            ref={scannerRef}
          />
        </View>

        <View
          onLayout={({ nativeEvent }) => {
            cardTop.current = nativeEvent.layout.y;
          }}
          testID="entry-card"
          style={[
            styles.card,
            {
              paddingBottom:
                spacing['3xl'] + insets.bottom + (dockVisible ? DOCK_ROOM : 0),
            },
          ]}
        >
          {cardView === 'form' ? (
            <Pressable
              accessibilityLabel={`${ENTRY.back}. ${formTitle}`}
              accessibilityRole="button"
              onPress={() => {
                // Left before the API answered: the answer is dropped, and
                // never brings the form back.
                if (provisionalForm.current) {
                  label.cancel();
                  provisionalForm.current = null;
                }
                setManualOpen(false);
              }}
              style={({ pressed }) => [
                styles.formHeader,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.backChevron}>
                <ChevronIcon height={18} width={18} />
              </View>
              <Text style={styles.formTitle}>{formTitle}</Text>
            </Pressable>
          ) : cardView === 'comparison' ? null : (
            <>
              {comparing ? (
                <Pressable
                  accessibilityLabel={`${ENTRY.back}. ${COMPARE.title(comparison.entries.length)}`}
                  accessibilityRole="button"
                  onPress={() => {
                    setCompareSearch(false);
                    clearSearch();
                  }}
                  style={({ pressed }) => [
                    styles.formHeader,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.backChevron}>
                    <ChevronIcon height={18} width={18} />
                  </View>
                  <Text style={styles.formTitle}>
                    {COMPARE.title(comparison.entries.length)}
                  </Text>
                </Pressable>
              ) : null}
              <EntrySearchField
                autoFocus={comparing}
                onChangeText={changeQuery}
                onClear={clearSearch}
                // Up to the top, so the results have room above the keyboard.
                onFocus={scrollToCard}
                onSubmit={() => void runSearch()}
                value={query}
              />
            </>
          )}

          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {errorMessage}
            </Text>
          ) : null}

          {__DEV__ && !support.available ? (
            <Text style={styles.devHint}>
              {`Leitura de etiqueta indisponível neste ambiente (${support.reason}).`}
            </Text>
          ) : null}
          {__DEV__ && support.available && !recognition.ready ? (
            <Text style={styles.devHint}>
              {recognition.support.available
                ? 'Reconhecimento de hortifrúti: modelo ainda não carregado.'
                : `Reconhecimento de hortifrúti indisponível (${recognition.support.reason}).`}
            </Text>
          ) : null}

          {cardView === 'comparison' && comparison ? (
            <ComparisonList
              busy={busy}
              listLink={listField(cheapest?.skuId)}
              count={comparison.entries.length}
              onChange={(id, patch) =>
                comparisonStore.dispatch({ type: 'update', id, patch })
              }
              onExit={finishComparing}
              onHistory={showHistory ? () => setHistoryOpen(true) : undefined}
              onList={showList ? () => setChecklistOpen(true) : undefined}
              onRemove={(id) => {
                if (live.current?.id === id) live.current = null;
                comparisonStore.dispatch({ type: 'remove', id });
              }}
              onSearch={() => {
                setCompareSearch(true);
                scrollToCard();
              }}
              onTake={(entry) => void takeEntry(entry)}
              highlightId={highlightId}
              onClose={() => setOpenEntry(null)}
              onOpen={(id, focus) => setOpenEntry({ id, focus })}
              open={openEntry}
              ranking={ranking}
              readingId={readingId}
              units={units}
            />
          ) : cardView === 'form' ? (
            <>
              {notice === LOOKUP.notFound ? (
                <LabelPrompt
                  onReadLabel={
                    support.available && !labelActive
                      ? () =>
                          readLabelFor({ barcode: scannedCode ?? undefined })
                      : undefined
                  }
                />
              ) : null}
              {reading ? (
                <LabelReadingPanel
                  onSelectPrice={(amount) => {
                    setPriceCorrected(false);
                    setFormPrice(toPriceField(amount));
                    formRef.current?.setPrice(toPriceField(amount));
                  }}
                  corrected={priceCorrected}
                  price={formPrice}
                  reading={reading}
                />
              ) : null}
              <CartItemForm
                beforeSubmit={listField(sku?.id)}
                draft={draft}
                onPriceChange={(price) => {
                  setPriceCorrected(false);
                  setFormPrice(price);
                }}
                onSubmit={(values) => void submitItem(values)}
                ref={formRef}
                sku={sku}
                submitting={busy}
                units={units}
              />
            </>
          ) : cardView === 'searching' ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.brand.secondary} />
              <Text style={styles.statusText}>{SEARCH.searching}</Text>
            </View>
          ) : cardView === 'results' || cardView === 'empty' ? (
            <View>
              {cardView === 'empty' ? (
                <Text style={styles.emptyText}>
                  {ENTRY.noResults(searchedTerm)}
                </Text>
              ) : null}
              {results.map((found, index) => (
                <EntryOptionRow
                  accessibilityLabel={`Adicionar ${found.name}`}
                  detail={[
                    found.brand,
                    found.variant,
                    describePackage(found.packageContent, units),
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                  divider={index > 0}
                  key={found.id}
                  onPress={() => offerSku(found, null, 'catalogSearch')}
                  title={found.name}
                />
              ))}
              <EntryOptionRow
                divider={results.length > 0}
                icon={<PlusIcon />}
                onPress={addSearchedTerm}
                title={ENTRY.addTerm(searchedTerm)}
              />
            </View>
          ) : comparing ? null : (
            <View>
              <EntryOptionRow
                icon={<PenLineIcon />}
                onPress={() => openDetails(EMPTY_DRAFT, null, null, 'manual')}
                title={ENTRY.manual}
              />
              {showHistory ? (
                <EntryOptionRow
                  divider
                  icon={<HistoryIcon />}
                  onPress={() => setHistoryOpen(true)}
                  title={ENTRY.history}
                />
              ) : null}
              {showList ? (
                <EntryOptionRow
                  divider
                  icon={<ListTodoIcon />}
                  onPress={() => setChecklistOpen(true)}
                  title={ENTRY.list}
                />
              ) : null}
              <EntryOptionRow
                divider
                icon={<ScaleIcon />}
                onPress={startComparing}
                title={COMPARE.row}
              />
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>

      <View
        pointerEvents="box-none"
        // The dock clears the navigation bar itself; alone, the confirmation
        // keeps clear of it.
        style={[
          styles.bottom,
          !dockVisible && { paddingBottom: spacing.xl + insets.bottom },
        ]}
      >
        {confirmation ? (
          <View accessibilityLiveRegion="polite" style={styles.confirmation}>
            <Text style={styles.confirmationText}>
              {confirmation} entrou no carrinho
            </Text>
            <Pressable
              accessibilityLabel="Ver carrinho"
              accessibilityRole="button"
              onPress={() => router.push('/basket')}
              style={({ pressed }) => [
                styles.confirmationAction,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.confirmationActionLabel}>Ver carrinho</Text>
            </Pressable>
          </View>
        ) : null}

        {dockVisible ? (
          <CaptureDock
            cameraAway={cameraAway}
            onCancel={framing ? label.cancel : undefined}
            onShowCamera={scrollToCamera}
            onRead={() => void shoot()}
            take={
              comparing && cheapest && !compareSearch
                ? {
                    label: COMPARE.take(1),
                    onPress: () => void takeEntry(cheapest),
                  }
                : undefined
            }
            working={
              shooting ||
              label.state.status === 'processing' ||
              label.state.status === 'reading'
            }
          />
        ) : null}
      </View>

      {quickAdd && !labelActive && !comparing ? (
        <QuickAddCard
          errorMessage={quickAddError}
          initialQuantity={quickQuantity}
          key={readingKey}
          onReadLabel={
            support.available && pending?.skuId
              ? () => readLabelFor({ skuId: pending.skuId })
              : undefined
          }
          listLink={listField(pending?.skuId)}
          productCheck={productCheck}
          reading={reading}
          onAdd={(values) => void addQuickly(values)}
          onCancel={closeQuickAdd}
          onQuantityChange={setQuickQuantity}
          onCompare={compareFromCard}
          onDetails={openQuickAddDetails}
          product={quickAdd}
          submitting={busy}
          units={units}
        />
      ) : null}

      <ChecklistSheet
        cart={cartLines}
        checklist={checklist}
        errorMessage={checklistError}
        listName={listName}
        actionLabel={comparing ? COMPARE.enter : 'Adicionar'}
        onAddFor={(item) => void addFromList(item)}
        onClose={() => setChecklistOpen(false)}
        onSetStatus={(item, status) => void setChecklistStatus(item, status)}
        units={units}
        visible={checklistOpen}
      />

      <ProductHistorySheet
        onClose={() => setHistoryOpen(false)}
        onManualEntry={() => {
          setHistoryOpen(false);
          openDetails(EMPTY_DRAFT, null, null, 'manual');
        }}
        onSelect={selectHistoryEntry}
        units={units}
        visible={historyOpen}
      />

      <ItemAddedSheet
        itemName={addedLabel}
        onClose={() => setAddedLabel(null)}
        onAddAnother={() => {
          setAddedLabel(null);
          scrollToCamera();
        }}
        onCompare={() => {
          setAddedLabel(null);
          startComparing();
        }}
        onOpenCart={() => {
          setAddedLabel(null);
          router.push('/basket');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.inverse, flex: 1 },
  content: { flexGrow: 1 },
  // Grows to the bottom of the screen; the room the dock takes over it, when
  // shown, stays inside its own colour.
  card: {
    backgroundColor: colors.surface.canvas,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    flexGrow: 1,
    gap: spacing.md,
    minHeight: 280,
    padding: spacing.lg,
  },
  // The form's head, where the search was: the way that opened it, and the
  // way back.
  formHeader: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 48,
    paddingRight: spacing.md,
  },
  backChevron: { transform: [{ rotate: '180deg' }] },
  formTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  emptyText: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingBottom: spacing.xs,
  },
  status: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing['2xl'],
  },
  statusText: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
    maxWidth: 260,
    textAlign: 'center',
  },
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  // The confirmation and the camera's controls share the bottom edge, the
  // confirmation above.
  bottom: {
    bottom: 0,
    gap: spacing.md,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  confirmation: {
    alignItems: 'center',
    backgroundColor: colors.brand.primary,
    borderRadius: radii.lg,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  confirmationText: {
    color: colors.text.inverse,
    flexShrink: 1,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  confirmationAction: { paddingVertical: spacing.xs },
  confirmationActionLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  devHint: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
  },
  pressed: { opacity: 0.85 },
});
