/**
 * Stage times of a capture, for measuring where a reading spends its time on
 * a real phone. They go to the device log (`adb logcat -s ReactNativeJS`) as
 * one line, `[capture-timing] {...}`, in development builds and in release
 * builds made with EXPO_PUBLIC_CAPTURE_TIMINGS=1. Only times and outcomes are
 * logged, never what was read.
 */

export type CaptureTimings = Record<string, number | string | boolean>;

export function captureTimingsEnabled(): boolean {
  if (process.env.EXPO_PUBLIC_CAPTURE_TIMINGS === '1') return true;

  // Tests run in development mode too; they would only fill their output.
  return __DEV__ && process.env.NODE_ENV !== 'test';
}

const now = () =>
  typeof performance !== 'undefined' ? performance.now() : Date.now();

/** Starts a clock; the returned function says how many milliseconds passed. */
export function stopwatch(): () => number {
  const started = now();

  return () => Math.round(now() - started);
}

/**
 * The stages of a `Server-Timing` header, in milliseconds, prefixed so they
 * do not mix with the device's own: `rules;dur=1.2, total;dur=3.4` gives
 * `{ serverRules: 1, serverTotal: 3 }`.
 */
export function parseServerTiming(header: string | undefined): CaptureTimings {
  const timings: CaptureTimings = {};

  for (const entry of (header ?? '').split(',')) {
    const [name, ...params] = entry.trim().split(';');
    const duration = params
      .map((param) => param.trim())
      .find((param) => param.startsWith('dur='));

    if (!name || !duration) continue;

    const value = Number(duration.slice(4));

    if (Number.isFinite(value)) {
      timings[`server${name.charAt(0).toUpperCase()}${name.slice(1)}`] =
        Math.round(value);
    }
  }

  return timings;
}

/** Writes one capture's times to the device log, when timings are on. */
export function reportCaptureTimings(flow: string, timings: CaptureTimings) {
  if (!captureTimingsEnabled()) return;

  console.info(`[capture-timing] ${JSON.stringify({ flow, ...timings })}`);
}
