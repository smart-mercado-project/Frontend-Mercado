import type {
  HistoryPurchase,
  HistorySpendingChange,
  HistorySummary,
} from '@/services/domains/history';
import { formatDay } from '@/utils/format/date';
import { centsToAmount, formatBRL, toCents } from '@/utils/format/money';

function displayFullName(
  item: Partial<{
    name: string;
    brand?: string;
    variant?: string;
    packageContent?: { quantity: number | string; unit: string };
  }> = {},
): string {
  const parts = [
    item.name,
    item.brand,
    item.variant,
    item.packageContent && item.packageContent.quantity !== undefined
      ? `${item.packageContent.quantity} ${item.packageContent.unit}`.trim()
      : undefined,
  ].filter((part): part is string => Boolean(part && part.trim()));

  return parts.join(' ');
}

function formatMoney(value: string): string | null {
  const cents = toCents(value);

  if (cents === null) return null;

  return formatBRL(centsToAmount(cents));
}

export function describeChange(
  change: HistorySpendingChange | undefined,
): { sign: '+' | '-'; absolute: string; word: 'a mais' | 'a menos' } | null {
  if (!change || change.direction === 'UNCHANGED') return null;

  const previousTotal = toCents(change.previousTotalSpent);
  const absoluteCents = toCents(change.differenceAmount.replace(/-/g, ''));

  if (previousTotal === null || previousTotal === 0 || absoluteCents === null) {
    return null;
  }

  return change.direction === 'INCREASED'
    ? {
        sign: '+',
        absolute: formatBRL(centsToAmount(absoluteCents)),
        word: 'a mais',
      }
    : {
        sign: '-',
        absolute: formatBRL(centsToAmount(absoluteCents)),
        word: 'a menos',
      };
}

export function formatPriceIncrease(
  item:
    | {
        skuId?: string;
        name: string;
        brand?: string;
        variant?: string;
        packageContent?: { quantity: number | string; unit: string };
        earlierPriceAmount: string;
        earlierObservedAt: string;
        laterPriceAmount: string;
        laterObservedAt: string;
        priceUnit?: string;
        increasePercent?: string;
      }
    | undefined,
): string | null {
  if (!item) return null;

  const name = displayFullName(item);
  const earlier = formatMoney(item.earlierPriceAmount);
  const later = formatMoney(item.laterPriceAmount);
  const whenEarlier = formatDay(item.earlierObservedAt);
  const whenLater = formatDay(item.laterObservedAt);

  if (!earlier || !later) return null;

  return `${name} subiu de ${earlier} (${whenEarlier}) para ${later} (${whenLater}).`;
}

export function buildHighlights(
  summary: Partial<HistorySummary> | undefined,
  purchases: HistoryPurchase[] = [],
  total = purchases.length,
): string[] {
  const items: string[] = [];
  const safeSummary = (summary ?? {
    changeFromPreviousPeriod: {
      currentTotalSpent: '0',
      previousTotalSpent: '0',
      differenceAmount: '0',
      direction: 'UNCHANGED',
    },
    insights: { topCategories: [], spendingChange: undefined },
  }) as Partial<HistorySummary>;

  const budgeted = purchases.filter((purchase) => purchase.budgetResult);
  const inBudget = purchases.filter(
    (purchase) => purchase.budgetResult?.status === 'WITHIN_BUDGET',
  ).length;

  if (budgeted.length > 0 && purchases.length >= total) {
    if (budgeted.length === 1) {
      const purchase = budgeted[0];
      if (purchase.budgetResult?.status === 'WITHIN_BUDGET') {
        items.push('Sua compra ficou dentro do teto.');
      } else {
        const cents = toCents(purchase.budgetResult?.amount ?? '');
        if (cents !== null) {
          items.push(
            `Sua compra passou ${formatBRL(centsToAmount(Math.abs(cents)))} do teto.`,
          );
        }
      }
    } else if (budgeted.length > 1) {
      items.push(
        `${inBudget} das ${budgeted.length} compras com teto ficaram dentro dele.`,
      );
    }
  }

  const change = describeChange(safeSummary.changeFromPreviousPeriod);
  if (change) {
    items.push(
      `Você gastou ${change.absolute} ${change.word} que nos 30 dias anteriores.`,
    );
  }

  const priceIncrease = safeSummary.insights?.largestPriceIncrease;
  const percent = Number(priceIncrease?.increasePercent);
  const hasValidPriceIncrease =
    Boolean(priceIncrease?.skuId) &&
    Number.isFinite(percent) &&
    percent >= 3 &&
    percent <= 100;
  const formattedPriceIncrease = hasValidPriceIncrease
    ? formatPriceIncrease(priceIncrease)
    : null;

  if (formattedPriceIncrease) {
    items.push(formattedPriceIncrease);
  } else {
    const topCategory = safeSummary.insights?.topCategories?.find(
      (category) => !category.uncategorized,
    );
    // The API writes the share as '50.00', so printing it raw reads
    // '50.00%', with a point. The highlight states whole percent instead.
    const share = Number(topCategory?.sharePercent);
    if (topCategory && Number.isFinite(share) && Math.round(share) < 100) {
      items.push(
        `Você gastou mais com ${topCategory.categoryName}: ${Math.round(share)}% do total.`,
      );
    }
  }

  return items.slice(0, 3);
}
