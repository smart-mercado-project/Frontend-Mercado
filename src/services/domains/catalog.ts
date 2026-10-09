import { api } from '@/services/http/api';
import { UNIT_IDS } from '@/services/domains/referenceData';
import { classifyRequestError } from '@/utils/errors/classifyRequestError';

/**
 * MOCKED: Backend-Mercado has no catalog endpoint yet. Only
 * /api/authentication/* exists on its `dev` branch, read 2026-10-08.
 *
 * The paths below are proposals following that branch's /api/<resource>
 * convention; they have not been agreed with the backend. The shapes are not
 * proposals: they mirror docs/database/domains/catalog-and-pricing.md and
 * V3__create_catalog_and_pricing.sql.
 */
const MOCKED = true;
const MOCK_DELAY_MS = 600;

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** How a presentation is sold, which decides what a quantity means. */
export type SellingMode = 'FIXED_PACKAGE' | 'WEIGHT' | 'VOLUME' | 'UNIT';

/** CANONICAL is accepted by the operational catalog; PROVISIONAL is evidence. */
export type CatalogStatus = 'CANONICAL' | 'PROVISIONAL';

export type IdentifierType = 'GTIN_8' | 'GTIN_12' | 'GTIN_13' | 'GTIN_14';

export type ProductIdentifier = {
  type: IdentifierType;
  /** The code as received, so leading zeroes survive. */
  value: string;
  /** Canonical 14-digit form used for lookup and deduplication. */
  normalizedValue: string;
};

/**
 * A sellable presentation. A barcode resolves to one of these, not to the
 * commercial concept: the product groups the 500 g and the 1 kg package, the
 * SKU is the one in the shopper's hand.
 *
 * Carries no price. Price is a separate observation, and for a manual item it
 * never leaves the cart line.
 */
export type Sku = {
  id: string;
  productId: string;
  /** Canonical product name, flattened from the product for display. */
  productName: string;
  brand: string | null;
  variant: string | null;
  /** Package contents, paired with its unit; both present or both absent. */
  packageQuantity: string | null;
  packageUnitId: string | null;
  sellingMode: SellingMode;
  catalogStatus: CatalogStatus;
  identifiers: ProductIdentifier[];
};

/** Digits only, in the canonical 14-wide form the backend deduplicates on. */
export function normalizeIdentifier(value: string): string {
  const digits = value.replace(/\D/g, '');

  return digits ? digits.padStart(14, '0') : '';
}

function isNotFound(error: unknown): boolean {
  const classification = classifyRequestError(error);

  return classification.kind === 'http' && classification.status === 404;
}

/**
 * Resolves a scanned or typed code. Returns `null` for a code the catalog does
 * not recognise, so the caller can fall back to manual entry instead of
 * handling it as a failure.
 */
export async function findSkuByIdentifier(value: string): Promise<Sku | null> {
  const normalized = normalizeIdentifier(value);

  if (MOCKED) {
    await delay(MOCK_DELAY_MS);

    return (
      MOCK_SKUS.find((sku) =>
        sku.identifiers.some(
          (identifier) => identifier.normalizedValue === normalized,
        ),
      ) ?? null
    );
  }

  try {
    const { data } = await api.get<Sku>(
      `/api/skus/by-identifier/${encodeURIComponent(normalized)}`,
    );

    return data;
  } catch (error) {
    if (isNotFound(error)) return null;

    throw error;
  }
}

/** Searches presentations by product name or brand. */
export async function searchSkus(query: string): Promise<Sku[]> {
  const term = query.trim();

  if (MOCKED) {
    await delay(MOCK_DELAY_MS);
    const normalized = term.toLowerCase();

    return MOCK_SKUS.filter((sku) =>
      `${sku.productName} ${sku.brand ?? ''}`
        .toLowerCase()
        .includes(normalized),
    );
  }

  const { data } = await api.get<Sku[]>('/api/skus', { params: { q: term } });

  return data;
}

const gtin13 = (value: string): ProductIdentifier => ({
  type: 'GTIN_13',
  value,
  normalizedValue: normalizeIdentifier(value),
});

/**
 * Fixtures covering a recognised code, a presentation reachable only by text,
 * and - by omission - the unknown-code path.
 */
const MOCK_SKUS: Sku[] = [
  {
    id: '20000000-0000-0000-0000-000000000001',
    productId: '30000000-0000-0000-0000-000000000001',
    productName: 'Café torrado e moído',
    brand: 'Pilão',
    variant: 'Extraforte',
    packageQuantity: '500',
    packageUnitId: UNIT_IDS.gram,
    sellingMode: 'FIXED_PACKAGE',
    catalogStatus: 'CANONICAL',
    identifiers: [gtin13('7891234567895')],
  },
  {
    id: '20000000-0000-0000-0000-000000000002',
    productId: '30000000-0000-0000-0000-000000000002',
    productName: 'Leite integral UHT',
    brand: 'Piracanjuba',
    variant: 'Integral',
    packageQuantity: '1',
    packageUnitId: UNIT_IDS.litre,
    sellingMode: 'FIXED_PACKAGE',
    catalogStatus: 'CANONICAL',
    identifiers: [gtin13('7899876543210')],
  },
  {
    id: '20000000-0000-0000-0000-000000000003',
    productId: '30000000-0000-0000-0000-000000000003',
    productName: 'Banana prata',
    brand: null,
    variant: null,
    packageQuantity: null,
    packageUnitId: null,
    sellingMode: 'WEIGHT',
    catalogStatus: 'CANONICAL',
    identifiers: [],
  },
];
