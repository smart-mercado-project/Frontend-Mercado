import { api } from '@/services/http/api';

/** Dimensions a unit belongs to; only same-dimension conversion is valid. */
export type MeasurementDimension =
  'MASS' | 'VOLUME' | 'LENGTH' | 'COUNT' | 'PACKAGE_COUNT' | 'WASH' | 'SERVING';

/**
 * A selectable unit. The API identifies units by `code`, not by id, so that
 * code is what every quantity and price basis carries.
 */
export type MeasurementUnit = {
  code: string;
  symbol: string;
  dimension: MeasurementDimension;
};

type MeasurementUnitList = { items: MeasurementUnit[] };

export async function listMeasurementUnits(): Promise<MeasurementUnit[]> {
  const { data } = await api.get<MeasurementUnitList>('/api/measurement-units');

  return data.items;
}

/** Codes this flow relies on, so a default does not depend on list order. */
export const UNIT_CODES = {
  gram: 'G',
  kilogram: 'KG',
  millilitre: 'ML',
  litre: 'L',
  unit: 'UNIT',
  package: 'PACKAGE',
} as const;
