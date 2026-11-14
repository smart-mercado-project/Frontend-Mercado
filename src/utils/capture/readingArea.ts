import type { Rect, Size } from '@/utils/capture/cropRect';

/**
 * The share of the camera preview, in each direction, that is read: the box
 * drawn at its centre. A code counts only when its centre falls inside it, so
 * the neighbouring label at the edge of the picture is left alone, and a label
 * photo is cropped to it.
 */
export const READING_AREA = 0.6;

/** The reading box, in the preview's points. */
export function readingArea(preview: Size): Rect {
  const width = preview.width * READING_AREA;
  const height = preview.height * READING_AREA;

  return {
    x: (preview.width - width) / 2,
    y: (preview.height - height) / 2,
    width,
    height,
  };
}

type Point = { x: number; y: number };

/** Where a code the camera found sits, as the camera reports it. */
export type CodePosition = {
  cornerPoints?: readonly Point[];
  bounds?: { origin: Point; size: { width: number; height: number } };
};

/** The centre of a code in the preview, or null when the camera gave none. */
export function centreOf({ cornerPoints, bounds }: CodePosition): Point | null {
  if (cornerPoints && cornerPoints.length > 0) {
    const sum = cornerPoints.reduce(
      (total, point) => ({ x: total.x + point.x, y: total.y + point.y }),
      { x: 0, y: 0 },
    );

    return { x: sum.x / cornerPoints.length, y: sum.y / cornerPoints.length };
  }
  if (bounds && (bounds.size.width > 0 || bounds.size.height > 0)) {
    return {
      x: bounds.origin.x + bounds.size.width / 2,
      y: bounds.origin.y + bounds.size.height / 2,
    };
  }

  return null;
}

/**
 * Whether a code sits in the reading box. A camera that does not say where the
 * code is gets the benefit of the doubt.
 */
export function isInReadingArea(code: CodePosition, preview: Size): boolean {
  const centre = centreOf(code);

  if (!centre) return true;

  const area = readingArea(preview);

  return (
    centre.x >= area.x &&
    centre.x <= area.x + area.width &&
    centre.y >= area.y &&
    centre.y <= area.y + area.height
  );
}
