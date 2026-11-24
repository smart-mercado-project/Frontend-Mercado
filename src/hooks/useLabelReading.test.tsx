import { act, renderHook } from '@testing-library/react-native';

import { useLabelReading, type LabelOutcome } from '@/hooks/useLabelReading';
import type { LabelReading } from '@/services/domains/labelReading';

jest.mock('@/services/device/labelImage', () => ({
  prepareLabelImage: jest.fn(),
}));
jest.mock('@/services/domains/labelReading', () => ({
  readLabel: jest.fn(),
}));
jest.mock('@/services/device/produceRecognizer', () => ({
  recognizeProduce: jest.fn(),
}));
jest.mock('@/services/device/temporaryFiles', () => ({
  deleteQuietly: jest.fn(),
}));

const photo = {
  photo: { source: 'file:///photo.jpg', width: 3000, height: 4000 },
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

const coffee = { id: 'sku-cafe', name: 'Café Pilão Tradicional' };

const tomato = {
  label: 'tomate',
  probability: 0.87,
  modelVersion: 'produce-v1',
};

async function setUp(
  barcode?: string,
  guess: typeof tomato | null = null,
  answer: LabelReading = reading,
) {
  const prepare = jest
    .fn()
    .mockResolvedValue(barcode ? { lines, barcode } : { lines });
  const read = jest.fn().mockResolvedValue(answer);
  const recognize = jest.fn().mockResolvedValue(guess);
  const discard = jest.fn();
  const hook = await renderHook(() =>
    useLabelReading({ prepare, read, recognize, discard }),
  );

  return { prepare, read, recognize, discard, hook };
}

async function photograph(
  hook: Awaited<ReturnType<typeof setUp>>['hook'],
  target?: { skuId?: string; barcode?: string },
) {
  let outcome: LabelOutcome | undefined;

  await act(async () => hook.result.current.start(target));
  await act(async () => {
    outcome = await hook.result.current.capture(photo);
  });

  return outcome;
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
    });
    expect(hook.result.current.state.status).toBe('idle');
  });

  it('lets the API tell the kind, without context, when there is no scanned product', async () => {
    const { read, hook } = await setUp();

    await act(async () => hook.result.current.start());
    await act(async () => {
      await hook.result.current.capture(photo);
    });

    expect(read.mock.calls[0][0].kind).toBe('AUTO');
    expect(read.mock.calls[0][0].context).toBeUndefined();
  });

  it('reads a photo taken without framing first, as whatever the camera sees', async () => {
    const { read, hook } = await setUp();
    let outcome: LabelOutcome | undefined;

    await act(async () => {
      outcome = await hook.result.current.capture(photo);
    });

    expect(read.mock.calls[0][0].kind).toBe('AUTO');
    expect(outcome).toEqual({ status: 'done', target: {}, reading });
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

  describe('with a code printed on the label', () => {
    const named = (
      sku: { id: string; name: string },
      source: 'PRINTED_CODE' | 'LABEL_TEXT' = 'PRINTED_CODE',
    ): LabelReading => ({
      ...reading,
      catalogProduct: { barcode: '7896005800010', source, sku },
    });

    it('sends the code with the text and takes its product from the reading', async () => {
      const { read, hook } = await setUp('7896005800010', null, named(coffee));

      const outcome = await photograph(hook);

      expect(read).toHaveBeenCalledTimes(1);
      expect(read.mock.calls[0][0].printedBarcode).toBe('7896005800010');
      expect(read.mock.calls[0][0].context).toBeUndefined();
      expect(outcome).toMatchObject({
        status: 'done',
        printedCode: { barcode: '7896005800010', sku: coffee },
      });
    });

    it('keeps checking against the scanned product, reporting the code', async () => {
      const other = { id: 'sku-outro', name: 'Outro' };
      const { read, hook } = await setUp('7896005800010', null, named(other));

      const outcome = await photograph(hook, { skuId: 'sku-cafe' });

      expect(read.mock.calls[0][0].context).toEqual({ skuId: 'sku-cafe' });
      expect(outcome).toMatchObject({
        printedCode: { sku: { id: 'sku-outro' } },
      });
    });

    it('reports a code the catalog does not know without a product', async () => {
      const { hook } = await setUp('7896005800010');

      const outcome = await photograph(hook, { barcode: '7896005800010' });

      expect(outcome).toMatchObject({
        printedCode: { barcode: '7896005800010', sku: null },
      });
    });

    it('does not take a product found by the text for the printed code', async () => {
      const { hook } = await setUp(
        '7896005800010',
        null,
        named(coffee, 'LABEL_TEXT'),
      );

      const outcome = await photograph(hook);

      expect(outcome).toMatchObject({
        printedCode: { barcode: '7896005800010', sku: null },
      });
    });

    it('sends no code when the photo has none', async () => {
      const { read, hook } = await setUp();

      await photograph(hook);

      expect(read.mock.calls[0][0]).not.toHaveProperty('printedBarcode');
    });
  });

  describe('the price the device reads first', () => {
    async function readScannedProduct(answer: Promise<LabelReading>) {
      const { read, hook } = await setUp();
      const onProvisional = jest.fn().mockReturnValue(true);
      let inFlight: Promise<LabelOutcome> = Promise.resolve({
        status: 'cancelled',
      });

      read.mockReturnValueOnce(answer);
      await act(async () => hook.result.current.start({ skuId: 'sku-cafe' }));
      await act(async () => {
        inFlight = hook.result.current.capture(photo, { onProvisional });
      });

      return { hook, onProvisional, inFlight: () => inFlight };
    }

    it('hands over the single price it read before the API answers', async () => {
      let answer: (value: LabelReading) => void = () => {};
      const { hook, onProvisional, inFlight } = await readScannedProduct(
        new Promise((resolve) => (answer = resolve)),
      );

      expect(onProvisional).toHaveBeenCalledWith(
        expect.objectContaining({
          provisional: true,
          prices: [{ amount: '13.90', type: 'REGULAR', selected: true }],
        }),
        { skuId: 'sku-cafe' },
        undefined,
      );
      expect(hook.result.current.state.status).toBe('checking');

      let outcome: LabelOutcome | undefined;

      await act(async () => {
        answer(reading);
        outcome = await inFlight();
      });

      expect(outcome).toMatchObject({ status: 'done', reading });
      expect(hook.result.current.state.status).toBe('idle');
    });

    it('drops the API answer once the shopper leaves the card', async () => {
      let answer: (value: LabelReading) => void = () => {};
      const { hook, inFlight } = await readScannedProduct(
        new Promise((resolve) => (answer = resolve)),
      );

      await act(async () => hook.result.current.cancel());

      let outcome: LabelOutcome | undefined;

      await act(async () => {
        answer(reading);
        outcome = await inFlight();
      });

      expect(outcome).toEqual({ status: 'cancelled' });
    });

    it('hands over several prices as choices, none chosen', async () => {
      const { prepare, hook } = await setUp();
      const onProvisional = jest.fn().mockReturnValue(true);

      prepare.mockResolvedValue({
        lines: [
          ...lines,
          {
            text: 'R$ 15,90',
            box: { left: 0, top: 60, width: 100, height: 38 },
          },
        ],
      });
      await act(async () => hook.result.current.start({ skuId: 'sku-cafe' }));
      await act(async () => {
        await hook.result.current.capture(photo, { onProvisional });
      });

      expect(onProvisional.mock.calls[0][0].prices).toEqual([
        { amount: '13.90', type: 'REGULAR', selected: false },
        { amount: '15.90', type: 'REGULAR', selected: false },
      ]);
    });

    it('hands over the price of a photo of no product in particular, with its printed code', async () => {
      const { read, hook } = await setUp('7896005800010');
      const onProvisional = jest.fn().mockReturnValue(true);
      let answer: (value: LabelReading) => void = () => {};

      read.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
      await act(async () => {
        void hook.result.current.capture(photo, { onProvisional });
      });

      expect(onProvisional).toHaveBeenCalledWith(
        expect.objectContaining({ provisional: true }),
        {},
        '7896005800010',
      );
      expect(hook.result.current.state.status).toBe('checking');

      await act(async () => answer(reading));
    });

    it('keeps reading when the screen does not show the price', async () => {
      const { read, hook } = await setUp();
      const onProvisional = jest.fn().mockReturnValue(false);

      read.mockReturnValueOnce(new Promise(() => {}));
      await act(async () => {
        void hook.result.current.capture(photo, { onProvisional });
      });

      expect(onProvisional).toHaveBeenCalled();
      expect(hook.result.current.state.status).toBe('reading');
    });

    it('hands over nothing when the text shows no price', async () => {
      const { prepare, hook } = await setUp();
      const onProvisional = jest.fn().mockReturnValue(true);

      prepare.mockResolvedValue({
        lines: [
          {
            text: 'TOMATE R$ 7,49 KG',
            box: { left: 0, top: 0, width: 100, height: 40 },
          },
        ],
      });
      await act(async () => {
        await hook.result.current.capture(photo, { onProvisional });
      });

      expect(onProvisional).not.toHaveBeenCalled();
    });
  });

  describe('produce recognition', () => {
    it('recognizes produce on the same photo, then deletes it', async () => {
      const { prepare, recognize, discard, hook } = await setUp(
        undefined,
        tomato,
      );
      let outcome: LabelOutcome | undefined;

      await act(async () => {
        outcome = await hook.result.current.capture(photo);
      });

      expect(prepare).toHaveBeenCalledWith(photo, { keepPhoto: true });
      expect(recognize).toHaveBeenCalledWith('file:///photo.jpg', {
        source: 'file:///photo.jpg',
        width: 3000,
        height: 4000,
      });
      expect(outcome).toEqual({
        status: 'done',
        target: {},
        reading,
        guess: tomato,
      });
      expect(discard).toHaveBeenCalledTimes(1);
      expect(discard).toHaveBeenCalledWith('file:///photo.jpg');
    });

    it('lets go of the photo only once the crop and the model are done', async () => {
      const { prepare, recognize, discard, hook } = await setUp();
      let cropped: (value: { lines: typeof lines }) => void = () => {};
      let recognized: (value: null) => void = () => {};

      prepare.mockImplementationOnce(
        () => new Promise((resolve) => (cropped = resolve)),
      );
      recognize.mockImplementationOnce(
        () => new Promise((resolve) => (recognized = resolve)),
      );

      let inFlight: Promise<LabelOutcome> = Promise.resolve({
        status: 'cancelled',
      });

      await act(async () => {
        inFlight = hook.result.current.capture(photo);
      });
      await act(async () => recognized(null));
      expect(discard).not.toHaveBeenCalled();

      await act(async () => {
        cropped({ lines });
        await inFlight;
      });
      expect(discard).toHaveBeenCalledTimes(1);
    });

    it('does not run the model on the label of a product on screen', async () => {
      const { recognize, discard, hook } = await setUp(undefined, tomato);

      const outcome = await photograph(hook, { skuId: 'sku-cafe' });

      expect(recognize).not.toHaveBeenCalled();
      expect(outcome).not.toHaveProperty('guess');
      expect(discard).toHaveBeenCalledWith('file:///photo.jpg');
    });

    it('answers with the model alone when the text cannot be read', async () => {
      const { prepare, hook } = await setUp(undefined, tomato);
      let outcome: LabelOutcome | undefined;

      prepare.mockRejectedValue(new Error('No text recognition'));
      await act(async () => {
        outcome = await hook.result.current.capture(photo);
      });

      expect(outcome).toEqual({ status: 'done', target: {}, guess: tomato });
      expect(hook.result.current.state.status).toBe('idle');
    });

    it('does not wait for the model when the text names a product', async () => {
      const shelfLabel: LabelReading = {
        ...reading,
        gtin: '7896005800010',
        product: { name: 'Café Pilão Tradicional' },
      };
      const { recognize, hook } = await setUp(undefined, null, shelfLabel);
      recognize.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(tomato), 100)),
      );

      const outcome = await photograph(hook);

      expect(outcome).toEqual({
        status: 'done',
        target: {},
        reading: shelfLabel,
      });
    });

    it('waits for the model when the text does not decide the photo', async () => {
      const { recognize, hook } = await setUp();
      recognize.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(tomato), 100)),
      );

      const outcome = await photograph(hook);

      expect(outcome).toMatchObject({ status: 'done', guess: tomato });
    });

    it('goes on without a model that fails', async () => {
      const { recognize, hook } = await setUp();
      let outcome: LabelOutcome | undefined;

      recognize.mockRejectedValue(new Error('Session failed'));
      await act(async () => {
        outcome = await hook.result.current.capture(photo);
      });

      expect(outcome).toEqual({ status: 'done', target: {}, reading });
    });
  });
});

describe('useLabelReading taking another photo', () => {
  const line = (text: string, top = 0, height = 18) => ({
    text,
    box: { left: 0, top, width: 200, height },
  });
  const textOnly = { lines: [line('AGUA MINERAL')] };
  const withPrice = {
    lines: [line('AGUA MINERAL'), line('R$ 1,39', 30, 40)],
  };

  async function retakeWith(...prepared: { lines: unknown[] }[]) {
    const prepare = jest.fn();

    for (const value of prepared) prepare.mockResolvedValueOnce(value);

    const read = jest.fn().mockResolvedValue(reading);
    const discard = jest.fn();
    const retake = jest.fn().mockResolvedValue(photo);
    const hook = await renderHook(() =>
      useLabelReading({
        prepare,
        read,
        recognize: jest.fn().mockResolvedValue(null),
        discard,
      }),
    );

    await act(async () => {
      await hook.result.current.capture(photo, { retake });
    });

    return { prepare, read, retake };
  }

  it('stops at the first photo that shows a price, and reads that one', async () => {
    const { prepare, read, retake } = await retakeWith(textOnly, withPrice);

    expect(retake).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[0][0].lines).toEqual(withPrice.lines);
  });

  it('takes at most two more photos and reads the most complete', async () => {
    const twoLines = { lines: [line('AGUA'), line('MINERAL SEM GAS', 30)] };
    const { retake, read } = await retakeWith(textOnly, twoLines, textOnly);

    expect(retake).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[0][0].lines).toEqual(twoLines.lines);
  });

  it('takes no other photo when the first has a price or no text at all', async () => {
    expect((await retakeWith(withPrice)).retake).not.toHaveBeenCalled();
    expect((await retakeWith({ lines: [] })).retake).not.toHaveBeenCalled();
  });

  it('counts a price per kilo as a price, so a produce sign is not retaken', async () => {
    const sign = { lines: [line('TOMATE'), line('R$ 8,99/KG', 30, 40)] };

    expect((await retakeWith(sign)).retake).not.toHaveBeenCalled();
  });
});
