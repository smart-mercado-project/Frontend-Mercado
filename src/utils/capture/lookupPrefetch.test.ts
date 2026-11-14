import { createLookupPrefetch } from '@/utils/capture/lookupPrefetch';

describe('createLookupPrefetch', () => {
  let clock = 0;
  const now = () => clock;

  beforeEach(() => {
    clock = 0;
  });

  it('hands over the lookup started for a code once it is confirmed', async () => {
    const lookUp = jest.fn().mockResolvedValue('coffee');
    const prefetch = createLookupPrefetch(lookUp, { now });

    prefetch.prefetch('7896005800010');
    const answer = prefetch.take('7896005800010');

    expect(lookUp).toHaveBeenCalledTimes(1);
    await expect(answer).resolves.toBe('coffee');
  });

  it('looks a code up once while it stays in view', () => {
    const lookUp = jest.fn().mockResolvedValue('coffee');
    const prefetch = createLookupPrefetch(lookUp, { now });

    prefetch.prefetch('7896005800010');
    prefetch.prefetch('7896005800010');

    expect(lookUp).toHaveBeenCalledTimes(1);
  });

  it('hands a lookup over only once', () => {
    const prefetch = createLookupPrefetch(jest.fn().mockResolvedValue('x'), {
      now,
    });

    prefetch.prefetch('7896005800010');
    prefetch.take('7896005800010');

    expect(prefetch.take('7896005800010')).toBeUndefined();
  });

  it('does not hand over a lookup that is no longer fresh', () => {
    const prefetch = createLookupPrefetch(jest.fn().mockResolvedValue('x'), {
      now,
      freshMs: 5_000,
    });

    prefetch.prefetch('7896005800010');
    clock = 5_001;

    expect(prefetch.take('7896005800010')).toBeUndefined();
  });

  it('keeps only the latest codes', () => {
    const prefetch = createLookupPrefetch(jest.fn().mockResolvedValue('x'), {
      now,
      max: 2,
    });

    prefetch.prefetch('11111111');
    prefetch.prefetch('22222222');
    prefetch.prefetch('33333333');

    expect(prefetch.take('11111111')).toBeUndefined();
    expect(prefetch.take('33333333')).toBeDefined();
  });

  it('lets whoever takes a failed lookup see the failure', async () => {
    const prefetch = createLookupPrefetch(
      jest.fn().mockRejectedValue(new Error('network')),
      { now },
    );

    prefetch.prefetch('7896005800010');

    await expect(prefetch.take('7896005800010')).rejects.toThrow('network');
  });
});
