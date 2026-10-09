import { api } from '@/services/http/api';

/**
 * MOCKED: Backend-Mercado has no reference-data endpoint yet. Only
 * /api/authentication/* exists on its `dev` branch, read 2026-10-08.
 *
 * The path below is a proposal following that branch's /api/<resource>
 * convention; it has not been agreed with the backend. The shapes, the unit
 * codes and the identifiers are not proposals: they come from the model in
 * docs/database/domains/reference-data.md and the seed in
 * V2__create_reference_data.sql, so the fixtures below are the real rows.
 */
const MOCKED = true;
const MOCK_DELAY_MS = 300;

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Dimensions a unit can belong to; only same-dimension conversion is valid. */
export type MeasurementDimension =
  'MASS' | 'VOLUME' | 'LENGTH' | 'COUNT' | 'PACKAGE_COUNT' | 'WASH' | 'SERVING';

export type MeasurementUnit = {
  id: string;
  dimension: MeasurementDimension;
  /** Code unique within the dimension, such as G, KG, ML or L. */
  code: string;
  /** Display symbol, such as g, kg or un. */
  symbol: string;
  /** `quantity in base units = quantity × factorToBase`, as a decimal string. */
  factorToBase: string;
  isBase: boolean;
};

export async function listMeasurementUnits(): Promise<MeasurementUnit[]> {
  if (MOCKED) {
    await delay(MOCK_DELAY_MS);

    return SEEDED_UNITS;
  }

  const { data } = await api.get<MeasurementUnit[]>('/api/measurement-units');

  return data;
}

/**
 * The rows seeded by V2__create_reference_data.sql, identifiers included, so a
 * mocked payload references the same units the database will hold.
 */
const SEEDED_UNITS: MeasurementUnit[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    dimension: 'MASS',
    code: 'G',
    symbol: 'g',
    factorToBase: '1',
    isBase: true,
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    dimension: 'MASS',
    code: 'KG',
    symbol: 'kg',
    factorToBase: '1000',
    isBase: false,
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    dimension: 'VOLUME',
    code: 'ML',
    symbol: 'ml',
    factorToBase: '1',
    isBase: true,
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    dimension: 'VOLUME',
    code: 'L',
    symbol: 'L',
    factorToBase: '1000',
    isBase: false,
  },
  {
    id: '10000000-0000-0000-0000-000000000007',
    dimension: 'COUNT',
    code: 'UNIT',
    symbol: 'un',
    factorToBase: '1',
    isBase: true,
  },
  {
    id: '10000000-0000-0000-0000-000000000008',
    dimension: 'PACKAGE_COUNT',
    code: 'PACKAGE',
    symbol: 'pacote',
    factorToBase: '1',
    isBase: true,
  },
];

/** Identifiers of the units this flow offers, for fixtures and defaults. */
export const UNIT_IDS = {
  gram: '10000000-0000-0000-0000-000000000001',
  kilogram: '10000000-0000-0000-0000-000000000002',
  millilitre: '10000000-0000-0000-0000-000000000003',
  litre: '10000000-0000-0000-0000-000000000004',
  unit: '10000000-0000-0000-0000-000000000007',
  package: '10000000-0000-0000-0000-000000000008',
} as const;
