import { createBarcodeGate } from '@/utils/capture/barcodeGate';

function gate() {
  let time = 0;
  const instance = createBarcodeGate({
    aimMs: 1_000,
    sightings: 2,
    withinMs: 600,
    now: () => time,
  });

  return {
    instance,
    at(ms: number) {
      time = ms;
    },
  };
}

describe('createBarcodeGate', () => {
  it('ignores what the camera sees while the shopper aims', () => {
    const { instance, at } = gate();

    at(200);
    expect(instance.accept('789')).toBe(false);
    at(500);
    expect(instance.accept('789')).toBe(false);
  });

  it('says whether the shopper is still aiming', () => {
    const { instance, at } = gate();

    at(999);
    expect(instance.aiming()).toBe(true);
    at(1_000);
    expect(instance.aiming()).toBe(false);

    instance.arm();
    expect(instance.aiming()).toBe(true);
  });

  it('takes a code that stays in view', () => {
    const { instance, at } = gate();

    at(1_100);
    expect(instance.accept('789')).toBe(false);
    at(1_300);
    expect(instance.accept('789')).toBe(true);
  });

  it('ignores a code that only crosses the view', () => {
    const { instance, at } = gate();

    at(1_100);
    instance.accept('789');
    at(1_200);
    expect(instance.accept('456')).toBe(false);
    at(2_000);
    expect(instance.accept('456')).toBe(false);
  });

  it('starts the aiming time over when scanning resumes', () => {
    const { instance, at } = gate();

    at(5_000);
    instance.arm();
    at(5_300);
    instance.accept('789');
    at(5_500);
    expect(instance.accept('789')).toBe(false);
    at(6_100);
    instance.accept('789');
    at(6_200);
    expect(instance.accept('789')).toBe(true);
  });

  it('asks for the code to stay again after taking it', () => {
    const { instance, at } = gate();

    at(1_100);
    instance.accept('789');
    at(1_200);
    instance.accept('789');
    at(1_300);
    expect(instance.accept('789')).toBe(false);
  });
});
