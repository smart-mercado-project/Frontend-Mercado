import type { SqlDatabase, SqlValue } from '@/services/offline/localStoreTypes';
import type {
  OutboxOperation,
  OutboxStore,
} from '@/services/offline/outboxTypes';

type OutboxRow = {
  op_id: string;
  type: OutboxOperation['type'];
  payload: string;
  state: OutboxOperation['state'];
  attempts: number;
  last_error: string | null;
  created_at: number;
  next_attempt_at: number | null;
};

type PatchField = keyof Omit<OutboxOperation, 'opId'>;

const COLUMNS: Record<PatchField, string> = {
  type: 'type',
  payload: 'payload',
  state: 'state',
  attempts: 'attempts',
  lastError: 'last_error',
  createdAt: 'created_at',
  nextAttemptAt: 'next_attempt_at',
};

const PATCH_FIELDS = Object.keys(COLUMNS) as PatchField[];

/** Set on an operation whose stored request can no longer be read. */
export const UNREADABLE_PAYLOAD_ERROR = 'LOCAL_PAYLOAD_UNREADABLE';

function readPayload(source: string): OutboxOperation['payload'] | null {
  try {
    const parsed: unknown = JSON.parse(source);

    return typeof parsed === 'object' && parsed !== null
      ? (parsed as OutboxOperation['payload'])
      : null;
  } catch {
    return null;
  }
}

function fromRow(row: OutboxRow): OutboxOperation {
  const payload = readPayload(row.payload);
  const operation: OutboxOperation = {
    opId: row.op_id,
    type: row.type,
    payload: payload ?? {},
    state: row.state,
    attempts: row.attempts,
    createdAt: row.created_at,
  };

  // A row that throws on every read would stop the whole queue for good. It
  // shows as refused instead, so the shopper sees it and can discard it, and
  // it stays refused on every read, since there is nothing left to send.
  if (payload === null) {
    operation.state = 'NOT_SYNCED';
    operation.lastError = UNREADABLE_PAYLOAD_ERROR;

    return operation;
  }

  if (row.last_error !== null) operation.lastError = row.last_error;
  if (row.next_attempt_at !== null) {
    operation.nextAttemptAt = row.next_attempt_at;
  }

  return operation;
}

function toColumnValue(field: PatchField, value: unknown): SqlValue {
  if (value === undefined) return null;
  if (field === 'payload') return JSON.stringify(value);

  return value as SqlValue;
}

/** Keeps the queue in SQLite; delivery order is the insertion order (`seq`). */
export function createSqliteOutboxStore(db: SqlDatabase): OutboxStore {
  return {
    async list() {
      const rows = await db.getAllAsync<OutboxRow>(
        'SELECT * FROM outbox ORDER BY seq',
        [],
      );

      return rows.map(fromRow);
    },

    async add(operation) {
      await db.runAsync(
        `INSERT INTO outbox
          (op_id, type, payload, state, attempts, last_error, created_at, next_attempt_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          operation.opId,
          operation.type,
          JSON.stringify(operation.payload),
          operation.state,
          operation.attempts,
          operation.lastError ?? null,
          operation.createdAt,
          operation.nextAttemptAt ?? null,
        ],
      );
    },

    async update(opId, patch) {
      // Only the fields present in the patch are written; one set to undefined
      // is present, and clears its column.
      const fields = PATCH_FIELDS.filter((field) => field in patch);

      if (fields.length === 0) return;

      await db.runAsync(
        `UPDATE outbox SET ${fields
          .map((field) => `${COLUMNS[field]} = ?`)
          .join(', ')} WHERE op_id = ?`,
        [...fields.map((field) => toColumnValue(field, patch[field])), opId],
      );
    },

    async remove(opId) {
      await db.runAsync('DELETE FROM outbox WHERE op_id = ?', [opId]);
    },

    async clear() {
      await db.runAsync('DELETE FROM outbox', []);
    },
  };
}
