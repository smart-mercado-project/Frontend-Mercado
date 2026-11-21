/**
 * The send queue for shopping changes made without a connection. Each shopper
 * action becomes one operation, delivered in the order it was made once the
 * API answers again. Replaying one is safe: sessions and new cart lines carry
 * IDs generated on the device, which the API treats as idempotent keys, and
 * every other change is a PATCH or a DELETE the API already accepts twice.
 */
export type OutboxOperationType =
  | 'START_SESSION'
  | 'ADD_ITEM'
  | 'UPDATE_ITEM'
  | 'REMOVE_ITEM'
  | 'CHECKLIST'
  | 'BUDGET';

/**
 * `PENDING` waits to be sent. `NOT_SYNCED` was refused for good (a definitive
 * 4xx) and waits for the shopper to retry or discard it.
 */
export type OutboxOperationState = 'PENDING' | 'NOT_SYNCED';

export type OutboxOperation = {
  opId: string;
  type: OutboxOperationType;
  /** The request body plus the route IDs the sender needs to rebuild it. */
  payload: Record<string, unknown>;
  state: OutboxOperationState;
  /** Failed sends since it was enqueued or last retried by the shopper. */
  attempts: number;
  lastError?: string;
  /** Epoch ms. Delivery order is creation order. */
  createdAt: number;
  /** Epoch ms before which a temporary failure keeps it waiting. */
  nextAttemptAt?: number;
};

/** What the store persists; the SQLite one lands with the local database. */
export interface OutboxStore {
  /** Every operation, oldest first. */
  list(): Promise<OutboxOperation[]>;
  add(operation: OutboxOperation): Promise<void>;
  update(
    opId: string,
    patch: Partial<Omit<OutboxOperation, 'opId'>>,
  ): Promise<void>;
  remove(opId: string): Promise<void>;
  clear(): Promise<void>;
}

/**
 * How a failed send is treated. `temporary` (network, timeout, 429, 5xx) stops
 * the run and backs off; `definitive` (any other 4xx) marks the operation
 * NOT_SYNCED and the run moves on to the next one.
 */
export type SendFailureKind = 'temporary' | 'definitive';

export type OutboxStatus = {
  pending: number;
  notSynced: number;
  syncing: boolean;
};
