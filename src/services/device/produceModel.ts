import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { Directory, File, Paths } from 'expo-file-system';
import { getNetworkStateAsync, NetworkStateType } from 'expo-network';

import { produceRecognitionSupport } from '@/services/device/produceSupport';
import {
  getProduceModelInfo,
  getProduceModelLink,
  listProduceItems,
  type ProduceItem,
  type ProduceModelInfo,
} from '@/services/domains/produce';

/** The model the app runs, as written to `models/current.json` after a check. */
export type InstalledModel = {
  version: string;
  sha256: string;
  file: string;
  labels: string[];
  notFoundLabel: string;
  thresholds: { preselect: number; suggest: number };
  input: ProduceModelInfo['input'];
};

/** Files the model needs, by name, inside the app's `models` folder. */
export type ModelStore = {
  readText: (name: string) => string | null;
  writeText: (name: string, text: string) => void;
  size: (name: string) => number | null;
  remove: (name: string) => void;
  move: (from: string, to: string) => void;
  download: (url: string, name: string) => Promise<void>;
  sha256: (name: string) => Promise<string>;
  uri: (name: string) => string;
};

export type ModelUpdateDependencies = {
  store: ModelStore;
  info: typeof getProduceModelInfo;
  link: typeof getProduceModelLink;
  produceItems: typeof listProduceItems;
  onWifi: () => Promise<boolean>;
  now: () => number;
  /** Told when a new model replaced the one in use. */
  onInstalled?: (model: InstalledModel) => void;
};

/** What a check ended with; for tests and the development hint. */
export type ModelUpdateResult =
  | 'up-to-date'
  | 'checked-recently'
  | 'installed'
  | 'waiting-for-wifi'
  | 'busy'
  | 'unavailable'
  | 'failed';

const CURRENT = 'current.json';
const CHECKED = 'checked.json';
const PRODUCE_ITEMS = 'produce-items.json';

/** The API says the metadata may be cached a day; the app does the caching. */
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** A fresh link for a download that failed, once: links expire in minutes. */
const DOWNLOAD_ATTEMPTS = 2;

const HASH_CHUNK_BYTES = 1024 * 1024;

function parse<T>(text: string | null): T | null {
  if (!text) return null;

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** The model on this device, or null before the first download. */
export function readInstalledModel(store: ModelStore): InstalledModel | null {
  const model = parse<InstalledModel>(store.readText(CURRENT));

  return model && store.size(model.file) !== null ? model : null;
}

/** The produce list kept from the last check, used only inside the app. */
export function readProduceItems(store: ModelStore): ProduceItem[] {
  return parse<ProduceItem[]>(store.readText(PRODUCE_ITEMS)) ?? [];
}

/**
 * Keeps the produce model current. Asks the API which version is active, at
 * most once a day; when it differs from the one on the device, and only on
 * Wi-Fi, fetches a short-lived link, downloads the file straight from the
 * release host with no authorization, checks its size and SHA-256 and only
 * then switches to it. Any failure keeps the model in use, and the next
 * opening of the add screen tries again. One check at a time.
 */
export function createModelUpdater(dependencies: ModelUpdateDependencies) {
  let running: Promise<ModelUpdateResult> | null = null;

  const download = async (
    info: ProduceModelInfo,
    part: string,
  ): Promise<boolean> => {
    for (let attempt = 0; attempt < DOWNLOAD_ATTEMPTS; attempt++) {
      dependencies.store.remove(part);

      try {
        const { url } = await dependencies.link(info.version);

        await dependencies.store.download(url, part);

        return true;
      } catch {
        // An expired link or a dropped connection: a new link, from the start.
      }
    }

    return false;
  };

  const install = async (info: ProduceModelInfo): Promise<boolean> => {
    const { store } = dependencies;
    const file = `${info.version}.onnx`;
    const part = `${file}.part`;

    if (!(await download(info, part))) return false;

    const intact =
      store.size(part) === info.sizeBytes &&
      (await store.sha256(part)) === info.sha256.toLowerCase();

    if (!intact) {
      store.remove(part);

      return false;
    }

    const previous = readInstalledModel(store);
    const model: InstalledModel = {
      version: info.version,
      sha256: info.sha256.toLowerCase(),
      file,
      labels: info.labels,
      notFoundLabel: info.notFoundLabel,
      thresholds: info.thresholds,
      input: info.input,
    };

    store.remove(file);
    store.move(part, file);
    store.writeText(CURRENT, JSON.stringify(model));
    if (previous && previous.file !== file) store.remove(previous.file);
    dependencies.onInstalled?.(model);

    return true;
  };

  const check = async (): Promise<ModelUpdateResult> => {
    const { store } = dependencies;
    const installed = readInstalledModel(store);
    const checkedAt = parse<{ at: number }>(store.readText(CHECKED))?.at ?? 0;

    if (installed && dependencies.now() - checkedAt < CHECK_INTERVAL_MS) {
      return 'checked-recently';
    }

    let info: ProduceModelInfo;

    try {
      const [described, items] = await Promise.all([
        dependencies.info(),
        dependencies.produceItems(),
      ]);

      info = described;
      store.writeText(PRODUCE_ITEMS, JSON.stringify(items));
    } catch {
      return 'failed';
    }

    if (installed?.version === info.version) {
      store.writeText(CHECKED, JSON.stringify({ at: dependencies.now() }));

      return 'up-to-date';
    }

    if (!(await dependencies.onWifi())) return 'waiting-for-wifi';

    if (!(await install(info))) return 'failed';

    store.writeText(CHECKED, JSON.stringify({ at: dependencies.now() }));

    return 'installed';
  };

  return {
    /** Runs one check; a second call while one runs only waits for it. */
    update: (): Promise<ModelUpdateResult> => {
      if (running) return running.then(() => 'busy');

      running = check().finally(() => {
        running = null;
      });

      return running;
    },
  };
}

/** The app's `models` folder: kept by the system, unlike the cache. */
function deviceStore(): ModelStore {
  const folder = new Directory(Paths.document, 'models');
  const fileOf = (name: string) => new File(folder, name);
  const ensureFolder = () => {
    if (!folder.exists) folder.create({ intermediates: true });
  };

  return {
    readText: (name) => {
      const file = fileOf(name);

      return file.exists ? file.textSync() : null;
    },
    writeText: (name, text) => {
      ensureFolder();
      fileOf(name).writeSync(text);
    },
    size: (name) => {
      const file = fileOf(name);

      return file.exists ? file.size : null;
    },
    remove: (name) => {
      const file = fileOf(name);

      if (file.exists) file.delete();
    },
    move: (from, to) => fileOf(from).moveSync(fileOf(to)),
    download: async (url, name) => {
      ensureFolder();
      await File.downloadFileAsync(url, fileOf(name));
    },
    sha256: async (name) => {
      const handle = fileOf(name).open();
      const hash = sha256.create();

      try {
        // Read in chunks, never the whole file at once; each read gives the
        // screen a turn.
        for (;;) {
          const chunk = await handle.readBytes(HASH_CHUNK_BYTES);

          if (chunk.length === 0) break;
          hash.update(chunk);
        }
      } finally {
        handle.close();
      }

      return bytesToHex(hash.digest());
    },
    uri: (name) => fileOf(name).uri,
  };
}

async function onWifi(): Promise<boolean> {
  const state = await getNetworkStateAsync();

  return state.type === NetworkStateType.WIFI && state.isConnected === true;
}

let store: ModelStore | undefined;
let updater: ReturnType<typeof createModelUpdater> | undefined;
const installedListeners = new Set<(model: InstalledModel) => void>();

/** The device's model folder, created on first use. */
export function modelStore(): ModelStore {
  store ??= deviceStore();

  return store;
}

/** Called with each model installed from now on, so the session reloads. */
export function onModelInstalled(
  listener: (model: InstalledModel) => void,
): () => void {
  installedListeners.add(listener);

  return () => installedListeners.delete(listener);
}

/**
 * Checks for a new produce model in the background. Does nothing where the
 * model cannot run (Expo Go, the web, the flag off), and never throws.
 */
export async function updateProduceModel(): Promise<ModelUpdateResult> {
  if (!produceRecognitionSupport().available) return 'unavailable';

  updater ??= createModelUpdater({
    store: modelStore(),
    info: getProduceModelInfo,
    link: getProduceModelLink,
    produceItems: listProduceItems,
    onWifi,
    now: Date.now,
    onInstalled: (model) => {
      for (const listener of installedListeners) listener(model);
    },
  });

  try {
    return await updater.update();
  } catch {
    return 'failed';
  }
}
