import { cropRect } from '@/utils/capture/cropRect';

describe('cropRect', () => {
  it('maps a frame one to one when preview and photo match', () => {
    expect(
      cropRect(
        { x: 10, y: 20, width: 100, height: 50 },
        { width: 400, height: 300 },
        { width: 400, height: 300 },
      ),
    ).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  });

  it('scales a frame up to a larger photo of the same shape', () => {
    // A 4:3 preview of a 4:3 photo four times larger.
    expect(
      cropRect(
        { x: 10, y: 20, width: 100, height: 50 },
        { width: 400, height: 300 },
        { width: 1600, height: 1200 },
      ),
    ).toEqual({ x: 40, y: 80, width: 400, height: 200 });
  });

  it('accounts for the sides a tall preview cuts from a 4:3 photo', () => {
    // A 360x800 portrait preview of a 3000x4000 portrait photo: the photo is
    // scaled to 600x800 and 120 points are cut from each side.
    const crop = cropRect(
      { x: 30, y: 300, width: 300, height: 120 },
      { width: 360, height: 800 },
      { width: 3000, height: 4000 },
    );

    expect(crop).toEqual({ x: 750, y: 1500, width: 1500, height: 600 });
  });

  it('accounts for the top and bottom a wide preview cuts', () => {
    // A 400x200 preview of a 1200x900 photo: scaled to 400x300, 50 points cut
    // from the top and the bottom.
    expect(
      cropRect(
        { x: 0, y: 0, width: 400, height: 200 },
        { width: 400, height: 200 },
        { width: 1200, height: 900 },
      ),
    ).toEqual({ x: 0, y: 150, width: 1200, height: 600 });
  });

  it('keeps a frame drawn past the preview inside the photo', () => {
    expect(
      cropRect(
        { x: -20, y: -20, width: 500, height: 400 },
        { width: 400, height: 300 },
        { width: 400, height: 300 },
      ),
    ).toEqual({ x: 0, y: 0, width: 400, height: 300 });
  });
});
