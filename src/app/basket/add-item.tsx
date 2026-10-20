import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BarcodeScannerView,
  CartItemForm,
  EMPTY_DRAFT,
  EntryHeader,
  ItemAddedSheet,
  ModeSwitchPill,
  ProductHistorySheet,
  ProductSearchSheet,
  draftFromHistoryEntry,
  draftFromSku,
  type CartItemDraft,
  type CartItemFormHandle,
  type EntryMode,
} from '@/components/ui/basket';
import {
  lookUpBarcode,
  searchSkus,
  type CatalogSku,
} from '@/services/domains/catalog';
import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import {
  listMeasurementUnits,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import {
  addCartItem,
  getActiveSession,
  startSession,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { describeRequestError } from '@/utils/errors/describeRequestError';
import {
  isSupportedIdentifier,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

const LOOKUP_FAILED_NOTICE =
  'A consulta ao catálogo falhou. Confirme os dados do produto para seguir com a compra.';
const SKU_UNKNOWN_NOTICE =
  'Produto sem cadastro no catálogo. Preencha os dados e confirme o preço da prateleira.';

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

export default function AddCartItemScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<EntryMode>('scanner');
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CartItemDraft>(EMPTY_DRAFT);
  const [sku, setSku] = useState<CatalogSku | null>(null);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [searchOpen, setSearchOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [results, setResults] = useState<CatalogSku[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addedLabel, setAddedLabel] = useState<string | null>(null);
  const formRef = useRef<CartItemFormHandle>(null);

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

  /** Moves a resolved identity into the form and shows it. */
  const showForm = (
    nextDraft: CartItemDraft,
    resolved: CatalogSku | null,
    code: string | null,
    nextNotice: string | null = null,
  ) => {
    setDraft(nextDraft);
    setSku(resolved);
    setScannedCode(code);
    setNotice(nextNotice);
    setAddedLabel(null);
    setSearchOpen(false);
    setHistoryOpen(false);
    formRef.current?.fillIdentity(nextDraft);
    setMode('manual');
  };

  const lookUp = async (code: string) => {
    setBusy(true);
    setErrorMessage(undefined);

    try {
      const found = await lookUpBarcode(code);

      if (found) {
        showForm(draftFromSku(found), found, code);
      } else {
        showForm(EMPTY_DRAFT, null, code, SKU_UNKNOWN_NOTICE);
      }
    } catch (error) {
      // A failed lookup must not strand the shopper: fall through to the form
      // with the code preserved.
      showForm(
        EMPTY_DRAFT,
        null,
        code,
        describeRequestError(error, {
          fallback: LOOKUP_FAILED_NOTICE,
          networkMessage: `Sem conexão para consultar o catálogo. ${SKU_UNKNOWN_NOTICE}`,
        }) ?? LOOKUP_FAILED_NOTICE,
      );
    } finally {
      setBusy(false);
    }
  };

  /** One search box serves both lookups: a usable code goes straight to it. */
  const runSearch = async (query: string) => {
    if (isSupportedIdentifier(query)) {
      await lookUp(query);

      return;
    }

    setSearching(true);
    setErrorMessage(undefined);

    try {
      setResults(await searchSkus(query));
      setSearched(true);
    } catch (error) {
      setErrorMessage(
        describeRequestError(error, {
          fallback: 'A busca falhou. Tente novamente.',
        }),
      );
    } finally {
      setSearching(false);
    }
  };

  const submitItem = async (values: CartItemValues) => {
    setBusy(true);
    setErrorMessage(undefined);

    try {
      // Adding the first product of a trip starts the trip.
      const targetSession = sessionId ?? (await startSession()).id;

      setSessionId(targetSession);

      const item = await addCartItem(targetSession, {
        skuId: sku && identityMatches(sku, values) ? sku.id : undefined,
        barcode: scannedCode ?? undefined,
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
      });

      // The sheet that opens here asks where the shopper goes next, so the
      // screen stays put instead of guessing.
      setAddedLabel(item.name);
      setDraft(EMPTY_DRAFT);
      setSku(null);
      setScannedCode(null);
      setNotice(null);
      formRef.current?.fillIdentity(EMPTY_DRAFT);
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

  /** Each route out of the confirmation closes it first. */
  const continueWith = (next: EntryMode) => {
    setAddedLabel(null);
    setMode(next);
  };

  const addedSheet = (
    <ItemAddedSheet
      itemName={addedLabel}
      onClose={() => setAddedLabel(null)}
      onFillAnother={() => continueWith('manual')}
      onOpenCart={() => {
        setAddedLabel(null);
        router.push('/basket');
      }}
      onScanAnother={() => continueWith('scanner')}
    />
  );

  const searchSheet = (
    <ProductSearchSheet
      errorMessage={errorMessage}
      onClose={() => setSearchOpen(false)}
      onManualEntry={() => {
        setSearchOpen(false);
        setMode('manual');
      }}
      onSearch={(query) => void runSearch(query)}
      onSelect={(found) => showForm(draftFromSku(found), found, null)}
      results={results}
      searched={searched}
      searching={searching || busy}
      visible={searchOpen}
    />
  );

  const selectHistoryEntry = (entry: ItemHistoryEntry) => {
    const resolved: CatalogSku | null = entry.skuId
      ? {
          id: entry.skuId,
          name: entry.name,
          brand: entry.brand,
          variant: entry.variant,
          packageContent: entry.packageContent,
        }
      : null;

    showForm(
      draftFromHistoryEntry(entry),
      resolved,
      null,
      'Preço da última compra. Confirme o valor atual na prateleira.',
    );
  };

  const historySheet = (
    <ProductHistorySheet
      onClose={() => setHistoryOpen(false)}
      onManualEntry={() => {
        setHistoryOpen(false);
        setMode('manual');
      }}
      onSelect={selectHistoryEntry}
      visible={historyOpen}
    />
  );

  const historyButton = (
    <Pressable
      accessibilityLabel="Histórico"
      accessibilityRole="button"
      onPress={() => setHistoryOpen(true)}
      style={({ pressed }) => [styles.historyButton, pressed && styles.pressed]}
    >
      <Text style={styles.historyButtonLabel}>Histórico</Text>
    </Pressable>
  );

  if (mode === 'scanner') {
    return (
      <SafeAreaView edges={['top']} style={styles.scannerScreen}>
        <EntryHeader
          onBack={() => router.back()}
          subtitle="leitura por câmera"
        />
        <ScrollView
          contentContainerStyle={styles.scannerContent}
          showsVerticalScrollIndicator={false}
        >
          <BarcodeScannerView
            busy={busy}
            onDetected={({ data }) => void lookUp(data)}
            onManualEntry={() => setSearchOpen(true)}
            paused={busy || searchOpen || historyOpen || addedLabel !== null}
          />
          {historyButton}
          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.scannerError}>
              {errorMessage}
            </Text>
          ) : null}
        </ScrollView>
        <ModeSwitchPill onPress={() => setSearchOpen(true)} target="manual" />
        {searchSheet}
        {historySheet}
        {addedSheet}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.manualScreen}>
      <EntryHeader
        onBack={() => router.back()}
        subtitle="preenchimento manual"
      />
      <ScrollView
        contentContainerStyle={styles.manualContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {historyButton}

        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {errorMessage}
          </Text>
        ) : null}

        <CartItemForm
          draft={draft}
          onSubmit={(values) => void submitItem(values)}
          ref={formRef}
          scannedCode={scannedCode}
          sku={sku}
          submitting={busy}
          units={units}
        />
      </ScrollView>

      <ModeSwitchPill onPress={() => setMode('scanner')} target="scanner" />
      {searchSheet}
      {historySheet}
      {addedSheet}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scannerScreen: { backgroundColor: colors.surface.inverse, flex: 1 },
  scannerContent: { paddingBottom: 96 },
  scannerError: {
    color: colors.gold.champagne,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  manualScreen: { backgroundColor: colors.surface.canvas, flex: 1 },
  manualContent: {
    gap: spacing.lg,
    paddingBottom: 96,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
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
  error: {
    color: colors.status.danger,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
  },
  historyButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.gold.action,
    borderRadius: radii.pill,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  historyButtonLabel: {
    color: colors.text.primary,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.heavy,
  },
  pressed: { opacity: 0.8 },
});
