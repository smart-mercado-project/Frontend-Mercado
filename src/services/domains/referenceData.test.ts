import {
  UNIT_CODES,
  listMeasurementUnits,
  type MeasurementUnit,
} from '@/services/domains/referenceData';
import { api } from '@/services/http/api';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn() },
}));

const mockApi = jest.mocked(api);

describe('listMeasurementUnits', () => {
  it('returns the items of the measurement-units endpoint', async () => {
    const items: MeasurementUnit[] = [
      { code: 'G', symbol: 'g', dimension: 'MASS' },
      { code: 'L', symbol: 'L', dimension: 'VOLUME' },
    ];
    mockApi.get.mockResolvedValue({ data: { items } });

    await expect(listMeasurementUnits()).resolves.toEqual(items);
    expect(mockApi.get).toHaveBeenCalledWith('/api/measurement-units');
  });
});

describe('UNIT_CODES', () => {
  it('matches the codes the API identifies units by', () => {
    expect(UNIT_CODES).toEqual({
      gram: 'G',
      kilogram: 'KG',
      millilitre: 'ML',
      litre: 'L',
      unit: 'UNIT',
      package: 'PACKAGE',
    });
  });
});
