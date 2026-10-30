import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import SearchIcon from '@assets/svg/basket/search.svg';
import {
  BarcodeScannerView,
  CaptureDock,
  CartItemForm,
  EMPTY_DRAFT,
  EntryField,
  EntryHeader,
  ItemAddedSheet,
  ProductHistorySheet,
  QuickAddCard,
  draftFromHistoryEntry,
  draftFromSku,
  type BarcodeScannerHandle,
  type CaptureMode,
  type CartItemDraft,
  type CartItemFormHandle,
  type LabelPhoto,
  type QuickAddProduct,
} from '@/components/ui/basket';
import { LabelReadingPanel } from '@/components/ui/basket/LabelReadingPanel';
import {
  useLabelReading,
  type LabelTarget,
  type PrintedCode,
} from '@/hooks/useLabelReading';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useLabelReadingSupport } from '@/hooks/useLabelReadingSupport';
import {
  lookUpBarcode,
  searchSkus,
  type CatalogSku,
} from '@/services/domains/catalog';
import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import type { LabelReading } from '@/services/domains/labelReading';
import {
  listMeasurementUnits,
  UNIT_CODES,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import {
  addCartItem,
  getActiveSession,
  startSession,
  type AddCartItemInput,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { borderWidths, radii, spacing, typography } from '@/theme/tokens';
import {
  entryMethodFor,
  priceSourceFor,
  type AddPath,
} from '@/utils/capture/itemOrigin';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import { toPriceField } from '@/utils/format/money';
import { describePackage } from '@/utils/format/measurement';
import {
  formatStoredDecimal,
  parseDecimalInput,
  toDecimalString,
} from '@/utils/format/number';
import { goBack } from '@/utils/navigation/goBack';
import {
  isSupportedIdentifier,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

const LOOKUP_FAILED_NOTICE =
  'A consulta ao catálogo falhou. Confirme os dados do produto para seguir com a compra.';
const SKU_UNKNOWN_NOTICE =
  'Produto sem cadastro no catálogo. Confirme o nome e o preço da prateleira.';
const SKU_UNKNOWN_READ_NOTICE =
  'Não encontramos este código. Fotografe a etiqueta para preencher, ou digite os dados.';
const LABEL_FILLED_NOTICE =
  'Lido da etiqueta: confira os dados antes de adicionar.';
const LABEL_UNREADABLE_NOTICE =
  'Não consegui ler. Tente de novo mais perto ou digite.';
const LABEL_FAILED_NOTICE = 'Não consegui ler a etiqueta. Tente de novo.';

/** Package contents the form can hold: mass and volume, not counts. */
const CONTENT_UNITS = new Set(['G', 'KG', 'ML', 'L']);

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

/** A line waiting for its price; how it was filled in is decided on adding. */
type PendingLine = Omit<AddCartItemInput, 'entryMethod' | 'priceSource'>;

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
 * One screen for every way into the basket.
 *
 * Reading a barcode, searching by name, picking from what was bought before
 * and typing a product from scratch used to be four surfaces in a row, and
 * the only way to reach the form was through the camera. They now live
 * together: the camera on top, one field under it, and the form a tap away in
 * the same place. A product that resolves rises as a card over the capture,
 * so adding one and reading the next costs no navigation at all.
 */
export default function AddCartItemScreen() {
  const router = useRouter();
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogSku[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);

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

  const support = useLabelReadingSupport();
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
  const labelActive = label.state.status !== 'idle';
  const scannerRef = useRef<BarcodeScannerHandle>(null);
  /** The camera is taking the photo, before the reading starts. */
  const [shooting, setShooting] = useState(false);
  const keyboardVisible = useKeyboardVisible();

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [loadedUnits, session] = await Promise.all([
          listMeasurementUnits(),
          getActiveSession(),
        ]);

        if (!active) return;

        setUnits(loadedUnits);
        setSessionId(session?.id ?? null);
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          describeRequestError(error, {
            fallback: 'Não foi possível carregar a compra em andamento.',
          }),
        );
      }
    };

    void load();

    return () => {
      active = false;
    };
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
    setQuickAdd(null);
    setPending(null);
    setQuickAddError(undefined);
    setReading(null);
    setProductCheck(undefined);
  };

  /** Offers the product for a price and a quantity, without leaving. */
  const offer = (
    product: QuickAddProduct,
    payload: PendingLine,
    path: AddPath,
  ) => {
    // Another product on screen: a reading still in flight was for the last one.
    label.cancel();
    setEntryPath(path);
    setReading(null);
    setProductCheck(undefined);
    setQuickQuantity(1);
    setManualOpen(false);
    setHistoryOpen(false);
    setAddedLabel(null);
    setConfirmation(null);
    setQuickAddError(undefined);
    setQuickAdd(product);
    setPending(payload);
  };

  /** Opens the full form, carrying whatever is already known. */
  const openDetails = (
    nextDraft: CartItemDraft,
    resolved: CatalogSku | null,
    code: string | null,
    path: AddPath,
    nextNotice: string | null = null,
  ) => {
    label.cancel();
    setEntryPath(path);
    setReading(null);
    setProductCheck(undefined);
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
  };

  const offerSku = (found: CatalogSku, code: string | null, path: AddPath) =>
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
    );

  const lookUp = async (code: string) => {
    setBusy(true);
    setErrorMessage(undefined);

    try {
      const found = await lookUpBarcode(code);

      if (found) {
        offerSku(found, code, 'barcode');
      } else {
        // An unknown code still gets the quick path: only the name is missing,
        // and the form is one tap away for whoever wants to fill the rest. The
        // shopper types the identity, so the line is a manual one.
        openDetails(
          EMPTY_DRAFT,
          null,
          code,
          'manual',
          support.available ? SKU_UNKNOWN_READ_NOTICE : SKU_UNKNOWN_NOTICE,
        );
      }
    } catch (error) {
      openDetails(
        EMPTY_DRAFT,
        null,
        code,
        'manual',
        describeRequestError(error, {
          fallback: LOOKUP_FAILED_NOTICE,
          networkMessage: `Sem conexão para consultar o catálogo. ${SKU_UNKNOWN_NOTICE}`,
        }) ?? LOOKUP_FAILED_NOTICE,
      );
    } finally {
      setBusy(false);
    }
  };

  /** One field serves both lookups: a usable code goes straight to the scan. */
  const runSearch = async () => {
    const term = query.trim();

    if (!term) return;

    if (isSupportedIdentifier(term)) {
      await lookUp(term);

      return;
    }

    setSearching(true);
    setErrorMessage(undefined);

    try {
      setResults(await searchSkus(term));
      setSearched(true);
    } catch (error) {
      setResults([]);
      setSearched(true);
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'A busca falhou. Tente novamente.',
        }),
      );
    } finally {
      setSearching(false);
    }
  };

  const selectHistoryEntry = (entry: ItemHistoryEntry) =>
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

  /**
   * Puts a label reading where it belongs. With a scanned product it fills the
   * quick-add price; a product the label's code names, read on the photo or in
   * its text, becomes that product; anything else fills the form for a new,
   * manual line.
   */
  const applyReading = async (
    result: LabelReading,
    target: LabelTarget,
    printedCode?: PrintedCode,
  ) => {
    const printedSku = printedCode?.sku ?? null;

    if (result.confidence === 'NONE') {
      // The code alone still names the product; its price is typed.
      if (!target.skuId && printedSku) {
        offerSku(printedSku, printedCode?.barcode ?? null, 'shelfLabel');
        setNotice(null);

        return;
      }

      setNotice(LABEL_UNREADABLE_NOTICE);

      return;
    }

    setNotice(null);

    if (target.skuId) {
      setReading(result);
      setProductCheck(
        printedSku
          ? printedSku.id === target.skuId
            ? 'same'
            : 'other'
          : undefined,
      );
      setReadingKey((key) => key + 1);

      return;
    }

    if (printedSku) {
      offerSku(printedSku, printedCode?.barcode ?? null, 'shelfLabel');
      setReading(result);
      setProductCheck('same');
      setReadingKey((key) => key + 1);

      return;
    }

    if (result.gtin) {
      // Busy keeps the barcode scanner paused, so a code it catches cannot race
      // the product the label named.
      setBusy(true);

      try {
        const found = await lookUpBarcode(result.gtin);

        if (found) {
          offerSku(found, null, 'shelfLabel');
          setReading(result);
          setReadingKey((key) => key + 1);

          return;
        }
      } catch {
        // Without the catalog the label still fills the form below.
      } finally {
        setBusy(false);
      }
    }

    const nextDraft = draftFromReading(result);

    // The code the shopper scanned before reading the label stays with the
    // line, so the API can still check it.
    openDetails(
      nextDraft,
      null,
      printedCode?.barcode ?? target.barcode ?? result.gtin ?? null,
      'shelfLabel',
      LABEL_FILLED_NOTICE,
    );
    setReading(result);
    setFormPrice(nextDraft.priceAmount);
  };

  /** Photographs the framed label and reads it. */
  const shoot = async () => {
    const camera = scannerRef.current;

    if (!camera || shooting) return;

    setShooting(true);

    let photo: LabelPhoto;

    try {
      photo = await camera.takeLabelPhoto();
    } catch {
      setNotice(LABEL_FAILED_NOTICE);

      return;
    } finally {
      setShooting(false);
    }

    await readPhoto(photo);
  };

  /** Barcodes as they come into view, or a label once photographed. */
  const changeMode = (next: CaptureMode) => {
    if (next === 'barcode') {
      label.cancel();

      return;
    }

    closeQuickAdd();
    // The unknown code on screen is what the label will fill.
    readLabelFor({
      barcode: manualOpen ? (scannedCode ?? undefined) : undefined,
    });
  };

  /** Reads the photographed label and puts the result to use. */
  const readPhoto = async (photo: LabelPhoto) => {
    const outcome = await label.capture(photo);

    if (outcome.status === 'failed') {
      setNotice(LABEL_FAILED_NOTICE);

      return;
    }
    if (outcome.status !== 'done') return;

    await applyReading(outcome.reading, outcome.target, outcome.printedCode);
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
    const identity =
      quickAdd.origin === 'history'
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
  };

  /** Frames a label for the product on screen, or for a new one. */
  const readLabelFor = (target: LabelTarget) => {
    setNotice(null);
    setErrorMessage(undefined);
    setManualOpen(false);
    label.start(target);
  };

  /** Starting the trip is the side effect of adding its first product. */
  const ensureSession = async () => {
    const target = sessionId ?? (await startSession()).id;

    setSessionId(target);

    return target;
  };

  /** Clears the field so the next read or search starts from nothing. */
  const clearSearch = () => {
    setQuery('');
    setResults([]);
    setSearched(false);
  };

  const addQuickly = async (values: {
    priceAmount: string;
    quantity: string;
  }) => {
    if (!pending) return;

    const price = parseDecimalInput(values.priceAmount);
    const amount = parseDecimalInput(values.quantity);

    if (price === null || price <= 0) {
      setQuickAddError('Confirme o preço da prateleira.');

      return;
    }

    setBusy(true);
    setQuickAddError(undefined);

    try {
      await addCartItem(await ensureSession(), {
        ...pending,
        quantity: toDecimalString(amount ?? 1, QUANTITY_SCALE),
        priceAmount: toDecimalString(price, MONEY_SCALE),
        priceUnit: pending.unit,
        entryMethod: entryMethodFor(entryPath),
        priceSource: priceSourceFor(values.priceAmount, readPrices),
      });

      const added = quickAdd?.name ?? pending.name ?? 'Item';

      closeQuickAdd();
      clearSearch();
      setConfirmation(added);
    } catch (error) {
      setQuickAddError(
        describeRequestError(error, {
          fallback: 'Não foi possível adicionar o item.',
          httpStatusMessages: {
            400: 'Os dados do item não foram aceitos.',
            409: 'A compra mudou enquanto você adicionava.',
          },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const submitItem = async (values: CartItemValues) => {
    setBusy(true);
    setErrorMessage(undefined);

    const skuId = sku && identityMatches(sku, values) ? sku.id : undefined;

    try {
      await addCartItem(await ensureSession(), {
        skuId,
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
        entryMethod: sku && !skuId ? 'MANUAL' : entryMethodFor(entryPath),
        priceSource: priceSourceFor(values.priceAmount, readPrices),
      });

      setDraft(EMPTY_DRAFT);
      setReading(null);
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
          fallback: 'Não foi possível adicionar o item. Tente novamente.',
          httpStatusMessages: {
            400: 'Os dados do item não foram aceitos. Revise e tente novamente.',
            409: 'A compra mudou enquanto você editava. Abra o carrinho e tente de novo.',
          },
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const capturePaused =
    busy ||
    historyOpen ||
    manualOpen ||
    quickAdd !== null ||
    addedLabel !== null;
  // The controls step aside for whatever rises from the bottom, and for the
  // keyboard; the label mode itself always keeps its shutter.
  const dockVisible =
    support.available &&
    !keyboardVisible &&
    (labelActive || (!manualOpen && quickAdd === null)) &&
    !historyOpen &&
    addedLabel === null;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <EntryHeader
        onBack={() => goBack('/basket')}
        subtitle="câmera, busca e digitação juntas"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.capture}>
          <BarcodeScannerView
            busy={
              busy ||
              label.state.status === 'processing' ||
              label.state.status === 'reading'
            }
            mode={labelActive ? 'label' : 'barcode'}
            onDetected={({ data }) => void lookUp(data)}
            onManualEntry={() => {
              setEntryPath('manual');
              setManualOpen(true);
            }}
            paused={capturePaused}
            ref={scannerRef}
          />

          <View style={styles.searchRow}>
            <View style={styles.searchField}>
              <EntryField
                accessibilityLabel="Nome ou código de barras"
                autoCapitalize="none"
                autoCorrect={false}
                label="Nome ou código de barras"
                onChangeText={setQuery}
                onSubmitEditing={() => void runSearch()}
                placeholder="Arroz, ou 7891234567895"
                returnKeyType="search"
                tone="inverse"
                value={query}
              />
            </View>
            <Pressable
              accessibilityLabel="Buscar"
              accessibilityRole="button"
              onPress={() => void runSearch()}
              style={({ pressed }) => [
                styles.searchAction,
                pressed && styles.pressed,
              ]}
            >
              <SearchIcon />
            </Pressable>
          </View>

          <View style={styles.chips}>
            <Chip
              label="Sem código de barras"
              onPress={() => openDetails(EMPTY_DRAFT, null, null, 'manual')}
              selected={manualOpen}
            />
            <Chip label="Do histórico" onPress={() => setHistoryOpen(true)} />
            <Chip
              label="Da minha lista"
              onPress={() => router.push('/lists')}
            />
          </View>
          {__DEV__ && !support.available ? (
            <Text style={styles.devHint}>
              {`Leitura de etiqueta indisponível neste ambiente (${support.reason}).`}
            </Text>
          ) : null}
        </View>

        <View style={styles.results}>
          {notice ? (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{notice}</Text>
              {notice === SKU_UNKNOWN_READ_NOTICE &&
              support.available &&
              !labelActive ? (
                <Pressable
                  accessibilityLabel="Ler a etiqueta"
                  accessibilityRole="button"
                  onPress={() =>
                    readLabelFor({ barcode: scannedCode ?? undefined })
                  }
                  style={({ pressed }) => [
                    styles.noticeAction,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.noticeActionLabel}>Ler a etiqueta</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {errorMessage}
            </Text>
          ) : null}

          {manualOpen ? (
            <>
              {reading ? (
                <LabelReadingPanel
                  onSelectPrice={(amount) => {
                    setFormPrice(toPriceField(amount));
                    formRef.current?.setPrice(toPriceField(amount));
                  }}
                  price={formPrice}
                  reading={reading}
                />
              ) : null}
              <CartItemForm
                draft={draft}
                onPriceChange={setFormPrice}
                onSubmit={(values) => void submitItem(values)}
                ref={formRef}
                scannedCode={scannedCode}
                sku={sku}
                submitting={busy}
                units={units}
              />
              <Pressable
                accessibilityLabel="Voltar para a busca"
                accessibilityRole="button"
                onPress={() => setManualOpen(false)}
                style={styles.backToSearch}
              >
                <Text style={styles.backToSearchLabel}>
                  Voltar para a busca
                </Text>
              </Pressable>
            </>
          ) : searching ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.brand.secondary} />
              <Text style={styles.statusText}>Buscando no catálogo...</Text>
            </View>
          ) : results.length > 0 ? (
            <>
              <Text style={styles.eyebrow}>
                {results.length}{' '}
                {results.length === 1 ? 'resultado' : 'resultados'}
              </Text>
              {results.map((found) => (
                <Pressable
                  accessibilityLabel={`Adicionar ${found.name}`}
                  accessibilityRole="button"
                  key={found.id}
                  onPress={() => offerSku(found, null, 'catalogSearch')}
                  style={({ pressed }) => [
                    styles.result,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.resultName}>{found.name}</Text>
                  <Text style={styles.resultDetails}>
                    {[
                      found.brand,
                      found.variant,
                      describePackage(found.packageContent, units),
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>
                </Pressable>
              ))}
            </>
          ) : searched ? (
            <View style={styles.status}>
              <Text style={styles.emptyTitle}>Nada no catálogo</Text>
              <Text style={styles.statusText}>
                Sem problema: preencha os dados e siga com a compra.
              </Text>
              <Pressable
                accessibilityLabel="Preencher manualmente"
                accessibilityRole="button"
                onPress={() => openDetails(EMPTY_DRAFT, null, null, 'manual')}
                style={styles.ghost}
              >
                <Text style={styles.ghostLabel}>Preencher manualmente</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.status}>
              <Text style={styles.emptyTitle}>Leia, busque ou digite</Text>
              <Text style={styles.statusText}>
                Tudo acontece nesta tela: o produto aparece aqui embaixo para
                você confirmar o preço.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View pointerEvents="box-none" style={styles.bottom}>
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
            mode={labelActive ? 'label' : 'barcode'}
            onModeChange={changeMode}
            onShoot={() => void shoot()}
            working={
              shooting ||
              label.state.status === 'processing' ||
              label.state.status === 'reading'
            }
          />
        ) : null}
      </View>

      {quickAdd && !labelActive ? (
        <QuickAddCard
          errorMessage={quickAddError}
          initialQuantity={quickQuantity}
          key={readingKey}
          onReadLabel={
            support.available && pending?.skuId
              ? () => readLabelFor({ skuId: pending.skuId })
              : undefined
          }
          productCheck={productCheck}
          reading={reading}
          onAdd={(values) => void addQuickly(values)}
          onCancel={closeQuickAdd}
          onQuantityChange={setQuickQuantity}
          onDetails={openQuickAddDetails}
          product={quickAdd}
          submitting={busy}
          units={units}
        />
      ) : null}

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
        onFillAnother={() => {
          setAddedLabel(null);
          openDetails(EMPTY_DRAFT, null, null, 'manual');
        }}
        onOpenCart={() => {
          setAddedLabel(null);
          router.push('/basket');
        }}
        onScanAnother={() => setAddedLabel(null)}
      />
    </SafeAreaView>
  );
}

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
};

function Chip({ label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface.inverse, flex: 1 },
  content: { paddingBottom: 220 },
  capture: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  searchRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  searchField: { flex: 1 },
  searchAction: {
    alignItems: 'center',
    backgroundColor: colors.gold.action,
    borderRadius: radii.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.inverse.raised,
    borderColor: colors.border.inverse,
    borderRadius: radii.pill,
    borderWidth: borderWidths.thin,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipSelected: {
    backgroundColor: colors.gold.action,
    borderColor: colors.gold.action,
  },
  chipLabel: {
    color: colors.text.inverse,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  chipLabelSelected: { color: colors.text.primary },
  results: {
    backgroundColor: colors.surface.canvas,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    gap: spacing.md,
    minHeight: 280,
    padding: spacing.lg,
  },
  eyebrow: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.label,
    fontWeight: typography.weight.heavy,
    letterSpacing: typography.letterSpacing.caps,
    textTransform: 'uppercase',
  },
  result: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.subtle,
    borderRadius: radii.lg,
    borderWidth: borderWidths.thin,
    gap: 2,
    padding: spacing.md,
  },
  resultName: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.bodySmall,
    fontWeight: typography.weight.heavy,
  },
  resultDetails: {
    color: colors.text.subtle,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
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
  emptyTitle: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.subtitle,
    fontWeight: typography.weight.heavy,
  },
  ghost: {
    backgroundColor: colors.surface.raised,
    borderColor: colors.border.field,
    borderRadius: radii.md,
    borderWidth: borderWidths.thin,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  ghostLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
  },
  notice: {
    backgroundColor: colors.statusSurface.warning,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeText: {
    color: colors.status.warning,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.meta,
  },
  noticeAction: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 40,
    paddingTop: spacing.xs,
  },
  noticeActionLabel: {
    color: colors.status.warning,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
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
  backToSearch: { alignSelf: 'center', paddingVertical: spacing.sm },
  devHint: {
    color: colors.text.inverseMuted,
    fontFamily: typography.family.body,
    fontSize: typography.size.micro,
    paddingBottom: spacing.md,
  },
  backToSearchLabel: {
    color: colors.text.label,
    fontFamily: typography.family.display,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.85 },
});
