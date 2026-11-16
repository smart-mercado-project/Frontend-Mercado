import { listMeasurementUnits } from '@/services/offline/shoppingRepository';

/**
 * The measurement units as a cached query. They change only with a release of
 * the API, so once loaded they are kept for the whole run: screens that need
 * them open without waiting for the network.
 */
export const measurementUnitsQuery = {
  queryKey: ['reference', 'measurement-units'] as const,
  queryFn: () => listMeasurementUnits(),
  staleTime: Infinity,
};
