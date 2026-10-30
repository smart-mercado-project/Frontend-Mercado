export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; width: number; height: number };

/**
 * The part of the photo the on-screen frame covered.
 *
 * The camera preview fills its view and crops whatever does not fit (like
 * `resizeMode: cover`), while the photo keeps the sensor's proportions. So the
 * frame, measured in view points, is scaled up to photo pixels and shifted by
 * the part of the photo the preview cut off on each side. The result is
 * clamped to the photo and rounded to whole pixels.
 */
export function cropRect(frame: Rect, preview: Size, photo: Size): Rect {
  const scale = Math.max(
    preview.width / photo.width,
    preview.height / photo.height,
  );
  const offsetX = (photo.width * scale - preview.width) / 2;
  const offsetY = (photo.height * scale - preview.height) / 2;

  const left = clamp((frame.x + offsetX) / scale, photo.width);
  const top = clamp((frame.y + offsetY) / scale, photo.height);
  const right = clamp((frame.x + frame.width + offsetX) / scale, photo.width);
  const bottom = clamp(
    (frame.y + frame.height + offsetY) / scale,
    photo.height,
  );

  return {
    x: Math.round(left),
    y: Math.round(top),
    width: Math.max(1, Math.round(right - left)),
    height: Math.max(1, Math.round(bottom - top)),
  };
}

function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(0, value));
}
