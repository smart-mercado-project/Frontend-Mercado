import {
  centreOf,
  isInReadingArea,
  readingArea,
} from '@/utils/capture/readingArea';

const preview = { width: 300, height: 250 };

describe('readingArea', () => {
  it('is the middle 60% of the preview in each direction', () => {
    expect(readingArea(preview)).toEqual({
      x: 60,
      y: 50,
      width: 180,
      height: 150,
    });
  });
});

describe('centreOf', () => {
  it('averages the corner points', () => {
    expect(
      centreOf({
        cornerPoints: [
          { x: 100, y: 100 },
          { x: 200, y: 100 },
          { x: 200, y: 140 },
          { x: 100, y: 140 },
        ],
      }),
    ).toEqual({ x: 150, y: 120 });
  });

  it('falls back to the bounds, and to nothing', () => {
    expect(
      centreOf({
        bounds: { origin: { x: 10, y: 20 }, size: { width: 40, height: 10 } },
      }),
    ).toEqual({ x: 30, y: 25 });
    expect(centreOf({ cornerPoints: [] })).toBeNull();
  });
});

describe('isInReadingArea', () => {
  const at = (x: number, y: number) => ({
    bounds: { origin: { x: x - 5, y: y - 5 }, size: { width: 10, height: 10 } },
  });

  it('takes a code in the middle of the picture', () => {
    expect(isInReadingArea(at(150, 125), preview)).toBe(true);
  });

  it('leaves out a code at the edge, as the neighbouring label', () => {
    expect(isInReadingArea(at(20, 125), preview)).toBe(false);
    expect(isInReadingArea(at(150, 230), preview)).toBe(false);
  });

  it('takes a code the camera did not place', () => {
    expect(isInReadingArea({}, preview)).toBe(true);
  });
});
