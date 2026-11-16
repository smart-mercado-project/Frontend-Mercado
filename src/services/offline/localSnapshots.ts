import type {
  LocalSnapshotKey,
  LocalSnapshots,
  SqlDatabase,
  StoredSnapshot,
} from '@/services/offline/localStoreTypes';

type SnapshotRow = { value: string; saved_at: number };

/** The last server answers the shopping flow reads without a connection. */
export function createLocalSnapshots(
  db: SqlDatabase,
  now: () => number = Date.now,
) {
  return {
    async save<K extends LocalSnapshotKey>(
      key: K,
      value: LocalSnapshots[K],
    ): Promise<void> {
      await db.runAsync(
        `INSERT INTO snapshots (key, value, saved_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, saved_at = excluded.saved_at`,
        [key, JSON.stringify(value), now()],
      );
    },

    async read<K extends LocalSnapshotKey>(
      key: K,
    ): Promise<StoredSnapshot<K> | undefined> {
      const row = await db.getFirstAsync<SnapshotRow>(
        'SELECT value, saved_at FROM snapshots WHERE key = ?',
        [key],
      );

      if (!row) return undefined;

      // A row that no longer parses is the same as one never saved: the screen
      // falls back to what it does without a snapshot instead of crashing.
      try {
        return {
          value: JSON.parse(row.value) as LocalSnapshots[K],
          savedAt: row.saved_at,
        };
      } catch {
        return undefined;
      }
    },

    async remove(key: LocalSnapshotKey): Promise<void> {
      await db.runAsync('DELETE FROM snapshots WHERE key = ?', [key]);
    },
  };
}
