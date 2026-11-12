import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The rule the revenue model settled on:
 *
 *   Nothing paid enters a ranking, a verdict or a substitution suggestion.
 *
 * An advertiser only has a reason to pay for space in the comparison when it
 * is not the cheapest by measure, so selling that space means selling the one
 * thing the product exists to prevent. The label does not fix it: the order
 * of the options is the product.
 *
 * This reads the screens rather than rendering them because the rule is about
 * the source. A render test passes the day someone puts the slot behind a
 * condition that happens to be false in the test; this one does not.
 */

const root = join(__dirname, '..', '..', '..');

const DECISION_SCREENS = [
  ['the comparison', 'app/basket/compare.tsx'],
  ['adding a product', 'app/basket/add-item.tsx'],
  ['the saved lists', 'components/ui/lists/ShoppingListsScreen.tsx'],
  ['the purchase review', 'app/basket/review.tsx'],
  ['the history', 'app/history.tsx'],
  ['the history screen component', 'components/ui/history/HistoryScreen.tsx'],
] as const;

const DISCOVERY_SCREENS = [
  ['home', 'app/(tabs)/home.tsx'],
  ['the completed purchase', 'app/basket/completed.tsx'],
] as const;

const read = (file: string) => readFileSync(join(root, file), 'utf8');

/** `<AdSlot`, so a comment naming the component does not count as a use. */
const rendersAnAd = (source: string) => /<AdSlot[\s/>]/.test(source);

describe('where an ad may appear', () => {
  it.each(DECISION_SCREENS)('never on %s', (_name, file) => {
    expect(rendersAnAd(read(file))).toBe(false);
  });

  it.each(DISCOVERY_SCREENS)('on %s, which is discovery', (_name, file) => {
    expect(rendersAnAd(read(file))).toBe(true);
  });

  /**
   * The cart is the one screen that is both: empty it is a screen that waits,
   * and with items in it every row is a decision. So it is not in the list
   * above, and gets this instead.
   */
  it('on the cart only while it is empty', () => {
    const cart = read('app/basket/index.tsx');
    const emptyBlock = cart.slice(
      cart.indexOf('items.length === 0 ?'),
      cart.indexOf('items.map((item)'),
    );

    expect(emptyBlock).not.toHaveLength(0);
    expect(rendersAnAd(emptyBlock)).toBe(true);
    expect(rendersAnAd(cart.replace(emptyBlock, ''))).toBe(false);
  });
});
