import * as shopping from '@/services/domains/shopping';
import type { ShoppingSession } from '@/services/domains/shopping';
import {
  asShoppingOperation,
  type ChecklistRef,
} from '@/services/offline/shoppingOperations';
import type { OutboxOperation } from '@/services/offline/outboxTypes';
import { requestErrorCode } from '@/utils/errors/requestErrorCode';

export type ShoppingApi = Pick<
  typeof import('@/services/domains/shopping'),
  | 'startSession'
  | 'addCartItem'
  | 'updateCartItem'
  | 'removeCartItem'
  | 'updateChecklistStatus'
  | 'updateBudget'
  | 'getActiveSession'
>;

/**
 * Thrown when an operation can no longer mean anything to the server. It is
 * not a request error, so the outbox treats it as definitive and keeps the
 * operation as NOT_SYNCED instead of retrying it forever.
 */
export class UnsendableOperationError extends Error {
  constructor(
    readonly reason: 'CHECKLIST_ENTRY_NOT_FOUND' | 'UNKNOWN_OPERATION',
    message?: string,
  ) {
    super(message ?? reason);
    this.name = 'UnsendableOperationError';
  }
}

export type ShoppingSenderOptions = {
  api?: ShoppingApi;
  /** The newest server session the device has (snapshot), used to resolve checklist refs before asking the server. */
  latestServerSession: () => Promise<ShoppingSession | null>;
};

function findBySource(
  session: ShoppingSession | null,
  sessionId: string,
  sourceListItemId: string,
): string | undefined {
  if (session?.id !== sessionId) return undefined;

  return session.checklist?.find(
    (entry) => entry.sourceListItemId === sourceListItemId,
  )?.id;
}

export function createShoppingSender(options: ShoppingSenderOptions) {
  const api: ShoppingApi = options.api ?? shopping;
  const { latestServerSession } = options;

  // A source id is never a checklist id: it is only looked up, first in the
  // snapshot the device already has and, failing that, once on the server.
  async function resolveChecklistId(
    sessionId: string,
    ref: ChecklistRef,
  ): Promise<string | undefined> {
    if ('checklistItemId' in ref) return ref.checklistItemId;

    const known = findBySource(
      await latestServerSession(),
      sessionId,
      ref.sourceListItemId,
    );

    if (known) return known;

    return findBySource(
      await api.getActiveSession(),
      sessionId,
      ref.sourceListItemId,
    );
  }

  return async function send(
    operation: OutboxOperation,
  ): Promise<ShoppingSession | null> {
    const { type, payload } = asShoppingOperation(operation);

    switch (type) {
      case 'START_SESSION':
        return api.startSession({
          id: payload.sessionId,
          budgetAmount: payload.budgetAmount,
          shoppingListId: payload.shoppingListId,
        });
      case 'ADD_ITEM': {
        // The line matters more than its link to the checklist, so a ref that
        // cannot be resolved is dropped instead of holding the line back.
        const sessionListItemId = payload.checklist
          ? await resolveChecklistId(payload.sessionId, payload.checklist)
          : undefined;

        if (!sessionListItemId) {
          return api.addCartItem(payload.sessionId, payload.item);
        }

        try {
          return await api.addCartItem(payload.sessionId, {
            ...payload.item,
            sessionListItemId,
          });
        } catch (error) {
          // The entry was skipped, here or on another device, and the API
          // refuses the whole line for it. Nothing was created, so the same
          // line goes again unlinked, which is how the cart already shows it.
          if (requestErrorCode(error) !== 'CHECKLIST_ITEM_SKIPPED') throw error;

          return api.addCartItem(payload.sessionId, payload.item);
        }
      }
      case 'UPDATE_ITEM':
        return api.updateCartItem(
          payload.sessionId,
          payload.itemId,
          payload.patch,
        );
      case 'REMOVE_ITEM':
        await api.removeCartItem(payload.sessionId, payload.itemId);

        return api.getActiveSession();
      case 'CHECKLIST': {
        const checklistId = await resolveChecklistId(
          payload.sessionId,
          payload.checklist,
        );

        if (!checklistId) {
          throw new UnsendableOperationError(
            'CHECKLIST_ENTRY_NOT_FOUND',
            'The checklist entry is not in the session on the server.',
          );
        }

        return api.updateChecklistStatus(
          payload.sessionId,
          checklistId,
          payload.status,
        );
      }
      case 'BUDGET':
        return api.updateBudget(payload.sessionId, payload.budgetAmount);
      default:
        throw new UnsendableOperationError(
          'UNKNOWN_OPERATION',
          `Unknown operation type: ${String(operation.type)}`,
        );
    }
  };
}
