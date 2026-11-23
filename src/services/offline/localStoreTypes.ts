import type { ItemHistoryEntry } from '@/services/domains/itemHistory';
import type { MeasurementUnit } from '@/services/domains/referenceData';
import type { ShoppingSession } from '@/services/domains/shopping';
import type { ShoppingList } from '@/services/domains/shoppingLists';

export type SqlValue = string | number | null;

/**
 * The part of expo-sqlite's `SQLiteDatabase` the local store uses, named as
 * expo-sqlite names it, so the real database satisfies it as is and tests can
 * run the same SQL on Node's own SQLite.
 */
export interface SqlDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(source: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/**
 * The last answer the server gave for each thing the shopping flow reads
 * without a connection. Each is replaced whole on every successful response.
 * There are no categories: the API has no endpoint that lists them.
 */
export type LocalSnapshots = {
  measurementUnits: MeasurementUnit[];
  shoppingLists: ShoppingList[];
  /** Null records that the server said there is no trip in progress. */
  activeSession: ShoppingSession | null;
  /** The most recent previously bought items. */
  itemHistory: ItemHistoryEntry[];
  /**
   * The account everything here belongs to. Another account signing in on
   * the device finds none of it: see `claimDeviceData`.
   */
  owner: { userId: string };
};

export type LocalSnapshotKey = keyof LocalSnapshots;

export type StoredSnapshot<K extends LocalSnapshotKey> = {
  value: LocalSnapshots[K];
  /** Epoch ms of the response it came from, for "saved data" notices. */
  savedAt: number;
};
