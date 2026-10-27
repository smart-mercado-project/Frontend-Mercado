import { act, renderHook } from '@testing-library/react-native';

import { useLabelReading, type LabelOutcome } from '@/hooks/useLabelReading';
import type { LabelReading } from '@/services/domains/labelReading';

jest.mock('@/services/device/labelImage', () => ({
  prepareLabelImage: jest.fn(),
}));
jest.mock('@/services/domains/labelReading', () => ({
  readLabel: jest.fn(),
}));

const photo = {
  photo: { uri: 'file:///photo.jpg', width: 3000, height: 4000 },
  frame: { x: 0, y: 0, width: 300, height: 168 },
  preview: { width: 300, height: 168 },
};

const reading: LabelReading = {
  kind: 'SHELF_LABEL',
  interpreter: 'RULES',
  interpreterVersion: 'rules-1',
  confidence: 'HIGH',
  prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
  priceConsistency: 'MATCHES',
  warnings: [],
};

const lines = [
  { text: 'R$ 13,90', box: { left: 0, top: 0, width: 100, height: 40 } },
];

async function setUp() {
  const prepare = jest.fn().mockResolvedValue({ lines });
  const read = jest.fn().mockResolvedValue(reading);
  const hook = await renderHook(() => useLabelReading({ prepare, read }));

  return { prepare, read, hook };
}

describe('useLabelReading', () => {
  it('goes from framing to a reading, sending the scanned product along', async () => {
    const { read, hook } = await setUp();
    let outcome: LabelOutcome | undefined;

    await act(async () => hook.result.current.start({ skuId: 'sku-cafe' }));
    expect(hook.result.current.state.status).toBe('framing');

    await act(async () => {
      outcome = await hook.result.current.capture(photo);
    });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'SHELF_LABEL',
        lines,
        context: { skuId: 'sku-cafe' },
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(outcome).toEqual({
      status: 'done',
      target: { skuId: 'sku-cafe' },
      reading,
      request: expect.objectContaining({ lines }),
    });
    expect(hook.result.current.state.status).toBe('idle');
  });

  it('sends no context when there is no scanned product', async () => {
    const { read, hook } = await setUp();

    await act(async () => hook.result.current.start());
    await act(async () => {
      await hook.result.current.capture(photo);
    });

    expect(read.mock.calls[0][0].context).toBeUndefined();
  });

  it('takes no photo outside the framing step', async () => {
    const { prepare, hook } = await setUp();
    let outcome: LabelOutcome | undefined;

    await act(async () => {
      outcome = await hook.result.current.capture(photo);
    });

    expect(outcome).toEqual({ status: 'cancelled' });
    expect(prepare).not.toHaveBeenCalled();
  });

  it('keeps the camera framed after a failure, so the next photo retries', async () => {
    const { prepare, hook } = await setUp();
    let outcome: LabelOutcome | undefined;

    prepare.mockRejectedValueOnce(new Error('camera'));

    await act(async () => hook.result.current.start());
    await act(async () => {
      outcome = await hook.result.current.capture(photo);
    });
    expect(outcome).toEqual({ status: 'failed' });
    expect(hook.result.current.state.status).toBe('failed');

    await act(async () => {
      outcome = await hook.result.current.capture(photo);
    });
    expect(outcome?.status).toBe('done');
  });

  it('drops a reading that lands after the shopper cancelled', async () => {
    const { read, hook } = await setUp();
    let answer: (value: LabelReading) => void = () => {};
    let inFlight: Promise<LabelOutcome> = Promise.resolve({
      status: 'cancelled',
    });

    read.mockImplementationOnce(
      () => new Promise<LabelReading>((resolve) => (answer = resolve)),
    );

    await act(async () => hook.result.current.start());
    await act(async () => {
      inFlight = hook.result.current.capture(photo);
    });
    expect(hook.result.current.state.status).toBe('reading');

    await act(async () => hook.result.current.cancel());

    let outcome: LabelOutcome | undefined;

    await act(async () => {
      answer(reading);
      outcome = await inFlight;
    });

    expect(outcome).toEqual({ status: 'cancelled' });
    expect(hook.result.current.state.status).toBe('idle');
    expect(read.mock.calls[0][1].signal.aborted).toBe(true);
  });
});
