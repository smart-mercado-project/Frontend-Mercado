import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BarcodeScannerView,
  CartItemForm,
  EMPTY_DRAFT,
  EntryHeader,
  ModeSwitchPill,
  ProductSearchSheet,
  draftFromSku,
  type CartItemDraft,
  type CartItemFormHandle,
  type EntryMode,
} from '@/components/ui/basket';
import {
  findSkuByIdentifier,
  searchSkus,
  type Sku,
} from '@/services/domains/catalog';
import {
  listMeasurementUnits,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import {
  addCartItem,
  getActiveSession,
  PACKAGE_PRICE_BASIS,
} from '@/services/domains/shopping';
import { colors } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/tokens';
import { getRequestErrorMessage } from '@/utils/errors/getRequestErrorMessage';
import {
  isSupportedIdentifier,
  type CartItemValues,
} from '@/utils/validation/cartItem.schema';

const LOOKUP_FAILED_NOTICE =
  'A consulta ao catálogo falhou. Confirme os dados do produto para seguir com a compra.';
const SKU_UNKNOWN_NOTICE =
  'Produto sem cadastro no catálogo. Preencha os dados e confirme o preço da prateleira.';

export default function AddCartItemScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<EntryMode>('scanner');
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CartItemDraft>(EMPTY_DRAFT);
  const [sku, setSku] = useState<Sku | null>(null);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<Sku[]>([]);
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
          getRequestErrorMessage(error, {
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
    resolved: Sku | null,
    code: string | null,
    nextNotice: string | null = null,
  ) => {
    setDraft(nextDraft);
    setSku(resolved);
    setScannedCode(code);
    setNotice(nextNotice);
    setAddedLabel(null);
    setSearchOpen(false);
    formRef.current?.fillIdentity(nextDraft);
    setMode('manual');
  };

  const lookUpIdentifier = async (code: string) => {
    setBusy(true);
    setErrorMessage(undefined);

    try {
      const found = await findSkuByIdentifier(code);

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
        getRequestErrorMessage(error, {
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
      await lookUpIdentifier(query);

      return;
    }

    setSearching(true);
    setErrorMessage(undefined);

    try {
      setResults(await searchSkus(query));
      setSearched(true);
    } catch (error) {
      setErrorMessage(
        getRequestErrorMessage(error, {
          fallback: 'A busca falhou. Tente novamente.',
        }),
      );
    } finally {
      setSearching(false);
    }
  };

  const submitItem = async (values: CartItemValues) => {
    if (!sessionId) {
      setErrorMessage('Nenhuma compra em andamento para receber o item.');

      return;
    }

    setBusy(true);
    setErrorMessage(undefined);

    try {
      const item = await addCartItem(sessionId, {
        ...values,
        ...PACKAGE_PRICE_BASIS,
        skuId: sku?.id ?? null,
      });

      setAddedLabel(item.nameSnapshot);
      setDraft(EMPTY_DRAFT);
      setSku(null);
      setScannedCode(null);
      setNotice(null);
      formRef.current?.fillIdentity(EMPTY_DRAFT);
      setMode('scanner');
    } catch (error) {
      setErrorMessage(
        getRequestErrorMessage(error, {
          fallback: 'Não foi possível adicionar o item. Tente novamente.',
          networkMessage:
            'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
        }),
      );
    } finally {
      setBusy(false);
    }
  };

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
            onDetected={({ data }) => void lookUpIdentifier(data)}
            onManualEntry={() => setSearchOpen(true)}
            paused={busy || searchOpen}
          />
          {addedLabel ? (
            <View style={styles.added}>
              <Text style={styles.addedText}>
                {addedLabel} entrou no carrinho. Leia o próximo produto.
              </Text>
            </View>
          ) : null}
        </ScrollView>
        <ModeSwitchPill onPress={() => setSearchOpen(true)} target="manual" />
        {searchSheet}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scannerScreen: { backgroundColor: colors.surface.inverse, flex: 1 },
  scannerContent: { paddingBottom: 96 },
  added: {
    backgroundColor: colors.statusSurface.success,
    borderRadius: radii.md,
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    padding: spacing.md,
  },
  addedText: {
    color: colors.status.success,
    fontFamily: typography.family.body,
    fontSize: typography.size.caption,
    fontWeight: typography.weight.bold,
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
});
