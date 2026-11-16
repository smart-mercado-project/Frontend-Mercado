import { api } from '@/services/http/api';

/** How produce is sold by default: by weight or by the piece. */
export type ProduceUnit = 'KG' | 'UNIT';

/**
 * A fruit or vegetable the API can name a cart line after: a species
 * (`tomate`) or one of its varieties (`tomate-italiano`). The app uses the
 * list internally, to name what the model saw and to know how it is sold; it
 * never shows it to the shopper as a list.
 */
export type ProduceItem = {
  slug: string;
  name: string;
  species: string;
  aliases: string[];
  category: { slug: string; name: string; path: string };
  defaultUnit: string;
};

/** The produce recognition model the app should run, as the API describes it. */
export type ProduceModelInfo = {
  version: string;
  sha256: string;
  sizeBytes: number;
  downloadPath: string;
  /** Class slugs in the model's output order. */
  labels: string[];
  input: {
    name: string;
    dtype: string;
    shape: number[];
    layout: string;
    resize: string;
  };
  /** The class that means "not produce, or not one the model knows". */
  notFoundLabel: string;
  thresholds: { preselect: number; suggest: number };
};

/** A short-lived link to the model file, fetched without authorization. */
export type ProduceModelLink = { url: string; expiresInSeconds: number };

/** What the model answered for one photo: its top class and probability. */
export type ProduceGuess = {
  label: string;
  probability: number;
  modelVersion: string;
};

export async function listProduceItems(): Promise<ProduceItem[]> {
  const { data } = await api.get<{ items: ProduceItem[] }>(
    '/api/capture/produce',
  );

  return data.items;
}

export async function getProduceModelInfo(): Promise<ProduceModelInfo> {
  const { data } = await api.get<ProduceModelInfo>(
    '/api/capture/models/produce',
  );

  return data;
}

export async function getProduceModelLink(
  version: string,
): Promise<ProduceModelLink> {
  const { data } = await api.get<ProduceModelLink>(
    `/api/capture/models/produce/${encodeURIComponent(version)}/download`,
  );

  return data;
}

/** The unit a produce item is sold by, when the API gave a known one. */
export function produceUnitOf(item: ProduceItem | undefined): ProduceUnit {
  return item?.defaultUnit === 'UNIT' ? 'UNIT' : 'KG';
}

/** A readable name for a slug the list did not name: `batata-doce` → "Batata doce". */
export function nameFromSlug(slug: string): string {
  const words = slug.replace(/-/g, ' ');

  return words.charAt(0).toUpperCase() + words.slice(1);
}
