import { formatDay } from '@/utils/format/date';

describe('formatDay', () => {
  it('formats a date as a day and month in the phone timezone', () => {
    expect(formatDay('2026-10-27T15:00:00Z')).toBe('27 out');
  });
});
