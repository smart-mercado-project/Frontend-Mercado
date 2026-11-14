import {
  CHECK_INTERVAL_MS,
  createModelUpdater,
  readInstalledModel,
  readProduceItems,
  type ModelStore,
  type ModelUpdateDependencies,
} from '@/services/device/produceModel';
import type { ProduceModelInfo } from '@/services/domains/produce';

jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(),
  NetworkStateType: { WIFI: 'WIFI' },
}));

const SIZE = 12;
const GOOD_HASH = 'ab'.repeat(32);

/** The `models` folder in memory: names to contents. */
function memoryStore(initial: Record<string, string> = {}) {
  const files = new Map(Object.entries(initial));
  const store: ModelStore & { files: Map<string, string> } = {
    files,
    readText: (name) => files.get(name) ?? null,
    writeText: (name, text) => void files.set(name, text),
    size: (name) => (files.has(name) ? files.get(name)!.length : null),
    remove: (name) => void files.delete(name),
    move: (from, to) => {
      files.set(to, files.get(from)!);
      files.delete(from);
    },
    download: jest.fn(async (url: string, name: string) => {
      files.set(name, 'x'.repeat(SIZE));
    }),
    sha256: jest.fn(async () => GOOD_HASH),
    uri: (name) => `file:///models/${name}`,
  };

  return store;
}

const info = (version = 'produce-v2'): ProduceModelInfo => ({
  version,
  sha256: GOOD_HASH.toUpperCase(),
  sizeBytes: SIZE,
  downloadPath: `/api/capture/models/produce/${version}/download`,
  labels: ['abacaxi', 'other', 'tomate'],
  input: {
    name: 'image',
    dtype: 'uint8',
    shape: [224, 224, 3],
    layout: 'NHWC, RGB',
    resize: 'whole photo',
  },
  notFoundLabel: 'other',
  thresholds: { preselect: 0.2, suggest: 0.2 },
});

const installed = (version: string) => ({
  'current.json': JSON.stringify({
    version,
    sha256: GOOD_HASH,
    file: `${version}.onnx`,
    labels: ['abacaxi', 'other', 'tomate'],
    notFoundLabel: 'other',
    thresholds: { preselect: 0.2, suggest: 0.2 },
    input: info().input,
  }),
  [`${version}.onnx`]: 'x'.repeat(SIZE),
});

function setUp(
  store: ReturnType<typeof memoryStore>,
  overrides: Partial<ModelUpdateDependencies> = {},
) {
  const dependencies = {
    store,
    info: jest.fn().mockResolvedValue(info()),
    link: jest
      .fn()
      .mockResolvedValue({ url: 'https://cdn/model', expiresInSeconds: 300 }),
    produceItems: jest.fn().mockResolvedValue([{ slug: 'tomate' }]),
    onWifi: jest.fn().mockResolvedValue(true),
    now: () => 1_000_000_000,
    onInstalled: jest.fn(),
    ...overrides,
  };

  return { dependencies, updater: createModelUpdater(dependencies) };
}

describe('createModelUpdater', () => {
  it('downloads, checks and switches to a new version, then drops the old one', async () => {
    const store = memoryStore(installed('produce-v1'));
    const { updater, dependencies } = setUp(store);

    await expect(updater.update()).resolves.toBe('installed');

    expect(store.download).toHaveBeenCalledWith(
      'https://cdn/model',
      'produce-v2.onnx.part',
    );
    expect(readInstalledModel(store)).toMatchObject({
      version: 'produce-v2',
      sha256: GOOD_HASH,
      file: 'produce-v2.onnx',
      notFoundLabel: 'other',
    });
    expect(store.files.has('produce-v1.onnx')).toBe(false);
    expect(store.files.has('produce-v2.onnx.part')).toBe(false);
    expect(dependencies.onInstalled).toHaveBeenCalledWith(
      expect.objectContaining({ version: 'produce-v2' }),
    );
    expect(readProduceItems(store)).toEqual([{ slug: 'tomate' }]);
  });

  it('does not download the version already on the device', async () => {
    const store = memoryStore(installed('produce-v2'));
    const { updater, dependencies } = setUp(store);

    await expect(updater.update()).resolves.toBe('up-to-date');
    expect(dependencies.link).not.toHaveBeenCalled();
    expect(store.download).not.toHaveBeenCalled();
  });

  it('asks the API at most once a day once a model is installed', async () => {
    const store = memoryStore({
      ...installed('produce-v1'),
      'checked.json': JSON.stringify({
        at: 1_000_000_000 - CHECK_INTERVAL_MS + 1,
      }),
    });
    const { updater, dependencies } = setUp(store);

    await expect(updater.update()).resolves.toBe('checked-recently');
    expect(dependencies.info).not.toHaveBeenCalled();
  });

  it('waits for Wi-Fi to download', async () => {
    const store = memoryStore();
    const { updater, dependencies } = setUp(store, {
      onWifi: jest.fn().mockResolvedValue(false),
    });

    await expect(updater.update()).resolves.toBe('waiting-for-wifi');
    expect(dependencies.link).not.toHaveBeenCalled();
    expect(readInstalledModel(store)).toBeNull();
  });

  it('discards a file whose hash does not match and keeps the model in use', async () => {
    const store = memoryStore(installed('produce-v1'));

    jest.mocked(store.sha256).mockResolvedValue('cd'.repeat(32));
    const { updater, dependencies } = setUp(store);

    await expect(updater.update()).resolves.toBe('failed');
    expect(store.files.has('produce-v2.onnx.part')).toBe(false);
    expect(readInstalledModel(store)?.version).toBe('produce-v1');
    expect(dependencies.onInstalled).not.toHaveBeenCalled();
  });

  it('discards a file of the wrong size', async () => {
    const store = memoryStore();

    jest
      .mocked(store.download)
      .mockImplementation(
        async (_url, name) => void store.files.set(name, 'x'),
      );
    const { updater } = setUp(store);

    await expect(updater.update()).resolves.toBe('failed');
    expect(store.sha256).not.toHaveBeenCalled();
    expect(readInstalledModel(store)).toBeNull();
  });

  it('asks for a new link when a download fails, such as an expired one', async () => {
    const store = memoryStore();

    jest
      .mocked(store.download)
      .mockRejectedValueOnce(new Error('403 link expired'));
    const { updater, dependencies } = setUp(store);

    await expect(updater.update()).resolves.toBe('installed');
    expect(dependencies.link).toHaveBeenCalledTimes(2);
  });

  it('keeps the model in use when the API cannot be reached', async () => {
    const store = memoryStore(installed('produce-v1'));
    const { updater } = setUp(store, {
      info: jest.fn().mockRejectedValue(new Error('503')),
    });

    await expect(updater.update()).resolves.toBe('failed');
    expect(readInstalledModel(store)?.version).toBe('produce-v1');
  });

  it('never runs two checks at once', async () => {
    const store = memoryStore();
    const { updater, dependencies } = setUp(store);

    const [first, second] = await Promise.all([
      updater.update(),
      updater.update(),
    ]);

    expect(first).toBe('installed');
    expect(second).toBe('busy');
    expect(dependencies.info).toHaveBeenCalledTimes(1);
  });
});
