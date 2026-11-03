import type {
  CartItem,
  ChecklistItem,
  ShoppingSession,
} from '@/services/domains/shopping';

/**
 * How much of a planned item the cart holds: a quantity in the planned unit,
 * or, when the lines were bought in another unit (2 kg planned, 1 package
 * bought), how many lines there are.
 */
export type Bought =
  { kind: 'quantity'; amount: number } | { kind: 'lines'; count: number };

/** What a planned item shows beside its name. */
export type ChecklistBadge =
  | { kind: 'checked' }
  | { kind: 'skipped' }
  | { kind: 'pending' }
  | { kind: 'inCart' }
  | { kind: 'partial'; bought: number; planned: number };

/** The cart lines bought for a planned item. */
export function linesFor(item: ChecklistItem, cart: CartItem[]): CartItem[] {
  return cart.filter((line) => line.sessionListItemId === item.id);
}

export function boughtFor(item: ChecklistItem, cart: CartItem[]): Bought {
  const lines = linesFor(item, cart);

  if (lines.every((line) => line.unit === item.plannedUnit)) {
    return {
      kind: 'quantity',
      amount: lines.reduce((sum, line) => sum + Number(line.quantity), 0),
    };
  }

  return { kind: 'lines', count: lines.length };
}

/**
 * The shopper's own mark comes first. Otherwise the cart speaks: nothing yet,
 * part of the planned quantity, or all of it, still waiting for the mark.
 */
export function badgeFor(
  item: ChecklistItem,
  cart: CartItem[],
): ChecklistBadge {
  if (item.status === 'CHECKED') return { kind: 'checked' };
  if (item.status === 'SKIPPED') return { kind: 'skipped' };

  const lines = linesFor(item, cart);

  if (lines.length === 0) return { kind: 'pending' };

  const bought = boughtFor(item, cart);
  const planned = Number(item.plannedQuantity);

  if (bought.kind === 'quantity' && bought.amount < planned) {
    return { kind: 'partial', bought: bought.amount, planned };
  }

  return { kind: 'inCart' };
}

export type ChecklistProgress = {
  /** Items still meant to be bought: the skipped ones are out of the count. */
  total: number;
  /** Items the shopper marked as picked up. */
  checked: number;
  /** Items with at least one line in the cart. */
  inCart: number;
};

export function checklistProgress(
  session: Pick<ShoppingSession, 'checklist' | 'items'>,
): ChecklistProgress | null {
  const checklist = session.checklist ?? [];

  if (checklist.length === 0) return null;

  const counted = checklist.filter((item) => item.status !== 'SKIPPED');

  return {
    total: counted.length,
    checked: counted.filter((item) => item.status === 'CHECKED').length,
    inCart: counted.filter((item) => linesFor(item, session.items).length > 0)
      .length,
  };
}

/** Planned items with nothing in the cart, and not given up on. */
export function leftOut(
  session: Pick<ShoppingSession, 'checklist' | 'items'>,
): ChecklistItem[] {
  return (session.checklist ?? []).filter(
    (item) =>
      item.status !== 'SKIPPED' &&
      item.status !== 'CHECKED' &&
      linesFor(item, session.items).length === 0,
  );
}

/**
 * The planned item a catalog product is bought for, so a scanned product on
 * the list joins it without being asked. Skipped items never do; among the
 * rest, one still pending wins.
 */
export function checklistItemForSku(
  checklist: ChecklistItem[] | undefined,
  skuId: string | undefined,
): ChecklistItem | undefined {
  if (!skuId || !checklist) return undefined;

  const matches = checklist.filter(
    (item) => item.skuId === skuId && item.status !== 'SKIPPED',
  );

  return matches.find((item) => item.status === 'PENDING') ?? matches[0];
}
