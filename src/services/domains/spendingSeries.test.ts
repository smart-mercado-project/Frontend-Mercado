import {
  getSpendingSeries,
  spendingSeriesSchema,
} from '@/services/domains/spendingSeries';
import { api } from '@/services/http/api';
import type { HistoryRange } from '@/utils/history/range';

jest.mock('@/services/http/api', () => ({
  api: { get: jest.fn() },
}));

const mockApi = jest.mocked(api);

const validSeries = {
  from: '2026-10-01',
  to: '2026-10-03',
  timeZone: 'America/Sao_Paulo',
  granularity: 'DAY',
  currency: 'BRL',
  totalSpent: '30.00',
  averagePerBucket: '10.00',
  enoughData: true,
  buckets: [
    {
      start: '2026-10-01',
      end: '2026-10-01',
      totalSpent: '10.00',
      partial: false,
      purchaseCount: 1,
    },
  ],
};

describe('spendingSeriesSchema', () => {
  it('accepts a valid API response', () => {
    expect(spendingSeriesSchema.parse(validSeries)).toEqual(validSeries);
  });

  describe('getSpendingSeries', () => {
    it('uses the real endpoint and sends only the selected range', async () => {
      mockApi.get.mockResolvedValue({ data: validSeries });
      const range: HistoryRange = {
        kind: 'custom',
        from: '2026-10-01',
        to: '2026-10-03',
      };

      await expect(getSpendingSeries(range)).resolves.toEqual(validSeries);
      expect(mockApi.get).toHaveBeenCalledWith(
        '/api/purchases/spending-series',
        { params: { from: range.from, to: range.to } },
      );
    });
  });

  it('rejects invalid dates, missing contract fields, and invalid amounts or counts', () => {
    expect(() =>
      spendingSeriesSchema.parse({ ...validSeries, from: '2026-02-30' }),
    ).toThrow();
    expect(() =>
      spendingSeriesSchema.parse({ ...validSeries, totalSpent: 30 }),
    ).toThrow();
    expect(() =>
      spendingSeriesSchema.parse({ ...validSeries, timeZone: undefined }),
    ).toThrow();
    expect(() =>
      spendingSeriesSchema.parse({
        ...validSeries,
        buckets: [
          {
            ...validSeries.buckets[0],
            totalSpent: undefined,
            purchaseCount: -1,
          },
        ],
      }),
    ).toThrow();
  });
});
