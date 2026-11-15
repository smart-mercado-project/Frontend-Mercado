import type {
  OutboxOperation,
  OutboxStore,
} from '@/services/offline/outboxTypes';

// Operations are plain JSON (the SQLite store will persist them as such), so a
// JSON round trip is the copy that matches what a real store hands back. It
// also drops fields set to undefined, which is how a patch clears one.
function copy(operation: OutboxOperation): OutboxOperation {
  return JSON.parse(JSON.stringify(operation)) as OutboxOperation;
}

/** Keeps the queue in memory. Used by tests and until the local database lands. */
export function createMemoryOutboxStore(
  initial: OutboxOperation[] = [],
): OutboxStore {
  let operations = initial.map(copy);

  return {
    async list() {
      return operations.map(copy);
    },

    async add(operation) {
      operations.push(copy(operation));
    },

    async update(opId, patch) {
      operations = operations.map((operation) =>
        operation.opId === opId ? copy({ ...operation, ...patch }) : operation,
      );
    },

    async remove(opId) {
      operations = operations.filter((operation) => operation.opId !== opId);
    },

    async clear() {
      operations = [];
    },
  };
}
