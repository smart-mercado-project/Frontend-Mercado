/**
 * When a code the camera sees counts as the shopper's choice.
 *
 * The camera reports every code in every frame, so pointing the phone at a
 * shelf on the way to a label used to catch whatever crossed the view. Two
 * rules filter that out: nothing counts for a moment after scanning starts,
 * the time it takes to aim, and a code counts only once it has stayed in view
 * for a few frames in a row.
 */
export type BarcodeGateOptions = {
  /** Time to aim after scanning starts or resumes. */
  aimMs?: number;
  /** Sightings of the same code that make it a choice. */
  sightings?: number;
  /** How close together those sightings must be. */
  withinMs?: number;
  now?: () => number;
};

export const BARCODE_AIM_MS = 1_000;
export const BARCODE_SIGHTINGS = 2;
export const BARCODE_WITHIN_MS = 600;

export function createBarcodeGate({
  aimMs = BARCODE_AIM_MS,
  sightings = BARCODE_SIGHTINGS,
  withinMs = BARCODE_WITHIN_MS,
  now = Date.now,
}: BarcodeGateOptions = {}) {
  let armedAt = now();
  let candidate: { code: string; count: number; lastAt: number } | null = null;

  return {
    /** Starts the aiming time over, as when scanning starts or resumes. */
    arm() {
      armedAt = now();
      candidate = null;
    },

    /** Whether the shopper is still aiming, so no sighting counts yet. */
    aiming(): boolean {
      return now() - armedAt < aimMs;
    },

    /** Whether this sighting completes a choice. */
    accept(code: string): boolean {
      const at = now();

      if (at - armedAt < aimMs) return false;

      if (
        candidate &&
        candidate.code === code &&
        at - candidate.lastAt <= withinMs
      ) {
        candidate = { code, count: candidate.count + 1, lastAt: at };
      } else {
        candidate = { code, count: 1, lastAt: at };
      }

      if (candidate.count < sightings) return false;

      candidate = null;

      return true;
    },
  };
}

export type BarcodeGate = ReturnType<typeof createBarcodeGate>;
