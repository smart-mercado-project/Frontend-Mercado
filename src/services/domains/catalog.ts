import { api } from '@/services/http/api';

/** How a presentation is sold, which decides what a quantity means. */
export type SellingMode = 'FIXED_PACKAGE' | 'WEIGHT' | 'VOLUME' | 'UNIT';

/** A quantity and the unit code it is expressed in. */
export type Quantity = { quantity: string; unit: string };

export type CatalogCategory = { id?: string; name?: string };

/** External catalog attribution, shown with the product data when present. */
export type ExternalCatalogSource = {
  code?: string;
  displayName?: string;
  licenseName?: string;
  licenseUrl?: string;
  attributionUrl?: string;
};

/**
 * A sellable presentation. A barcode resolves to one of these, not to the
 * commercial concept, and it never carries a price.
 */
export type CatalogSku = {
  id: string;
  name: string;
  brand?: string;
  variant?: string;
  packageContent?: Quantity;
  sellingMode?: SellingMode;
  category?: CatalogCategory;
  imageUrl?: string;
  catalogStatus?: string;
  source?: ExternalCatalogSource;
  contributedByShoppers?: boolean;
};

type CatalogLookupResponse = {
  found: boolean;
  barcode?: string;
  sku?: CatalogSku;
};

type CatalogSearchResponse = { items: CatalogSku[] };

/** Keeps only the digits a scanner or keypad can produce. */
export function normalizeIdentifier(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Resolves a scanned or typed code. An unrecognised code is a normal answer
 * with `found: false`, not an error, so the caller falls through to manual
 * entry instead of handling a failure.
 */
export async function lookUpBarcode(
  barcode: string,
): Promise<CatalogSku | null> {
  const { data } = await api.get<CatalogLookupResponse>('/api/catalog/lookup', {
    params: { barcode: normalizeIdentifier(barcode) },
  });

  return data.found && data.sku ? data.sku : null;
}

/** Searches presentations by name or brand. */
export async function searchSkus(query: string): Promise<CatalogSku[]> {
  const { data } = await api.get<CatalogSearchResponse>('/api/catalog/skus', {
    params: { q: query.trim() },
  });

  return data.items;
}
