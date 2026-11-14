import {
  parseServerTiming,
  reportCaptureTimings,
} from '@/utils/capture/captureTimings';

describe('parseServerTiming', () => {
  it('reads each stage of the header in whole milliseconds', () => {
    expect(
      parseServerTiming('rules;dur=1.2, model;dur=845.6, total;dur=850.1'),
    ).toEqual({ serverRules: 1, serverModel: 846, serverTotal: 850 });
  });

  it('skips stages without a duration and copes with no header', () => {
    expect(parseServerTiming('cache, db;desc="x"')).toEqual({});
    expect(parseServerTiming(undefined)).toEqual({});
  });
});

describe('reportCaptureTimings', () => {
  const original = process.env.EXPO_PUBLIC_CAPTURE_TIMINGS;

  afterEach(() => {
    process.env.EXPO_PUBLIC_CAPTURE_TIMINGS = original;
  });

  it('writes one line with the flow and its times when timings are on', () => {
    process.env.EXPO_PUBLIC_CAPTURE_TIMINGS = '1';
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});

    reportCaptureTimings('label', { ocr: 320, decided: true });

    expect(info).toHaveBeenCalledWith(
      '[capture-timing] {"flow":"label","ocr":320,"decided":true}',
    );
    info.mockRestore();
  });

  it('stays quiet in tests unless asked', () => {
    delete process.env.EXPO_PUBLIC_CAPTURE_TIMINGS;
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});

    reportCaptureTimings('label', { ocr: 320 });

    expect(info).not.toHaveBeenCalled();
    info.mockRestore();
  });
});
