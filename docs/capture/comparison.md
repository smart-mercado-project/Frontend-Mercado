# Comparing products

The product is telling which package pays off by measure, and proving it. A comparison is built by
the shopper from what is in front of them: the app never goes looking for candidates, and nothing
paid ever enters it (`AGENTS.md`; `src/components/ui/ads/adPlacement.test.ts` covers the add screen,
where comparing lives).

## Where it lives

Comparing is a mode of the add screen ([The add screen](add-screen.md)), because that is where the
camera is: reading the next package takes one tap on **Ler**, and the ranking changes in front of the
shopper without leaving the camera.

It starts from:

| Where                                                | First product                                        |
| ---------------------------------------------------- | ---------------------------------------------------- |
| **Comparar**, beside the main button on the card     | The product just read, with its price                |
| **Comparar produtos**, a row of the beige card       | None: the next product read                          |
| **Comparar**, below the form's main button           | The product on the form, as typed or read, not added |
| **Comparar produtos** on the "Item adicionado" sheet | The line just added, marked _No carrinho_            |
| **Comparar** on a cart line                          | That line, marked _No carrinho_ (see below)          |

`/basket/compare?itemId=` is kept for older links: it starts the comparison for that line and hands
over to the add screen.

## What goes in

While comparing, whatever **Ler**, the search, a produce sign or a label brings up goes into the
list instead of onto the quick-add card. The card's state stays alive out of sight, so a label read
with the same tap, which lands after the product, still fills its price; once the shopper edits that
product or reads the next one, late readings no longer touch it.

From inside the comparison:

- **Do histórico**: only what the shopper picks goes in, its last price shown as a dated suggestion
  ("visto há 3 dias, confira") until it is edited.
- **Buscar ou digitar**: the catalog is searched as the name is typed, from two letters and after a
  300 ms pause, with no key to press. A result goes in; `Adicionar "<termo>"`, shown as soon as
  anything is typed, goes in named as typed, open for its price and contents.
- **Da minha lista**: a planned item goes in as a card with what the list planned (name, brand,
  contents, product) and its last price as a suggestion, open at the price.
- **Para a lista**, under the title, says which planned item the product taken counts for, and lets
  the shopper pick another or none (see [The add screen](add-screen.md#the-list)).

A code nobody knows goes in as _Produto sem nome_, open for its name. The code itself is never shown.

## The ranking

`src/utils/compare/ranking.ts` rates each product in its own unit: price ÷ contents, per kilo,
litre, unit, metre or wash (`getUnitPrice`), or the price itself when it is already per kilo (a
produce sign). The cheapest comes first; the others show how far above it they are.

- Only one measure ranks: the one of the first complete product. Products in another measure are
  kept apart ("Use a mesma medida para comparar"): nothing turns rolls into metres.
- A product missing its name, price or contents waits below, with the button that fixes it.
- Rates are shown with cents; ranking uses the full value, so R$ 0,066 and R$ 0,074 per wash rank in
  their order. Ties keep the order the products came in.
- While a product is open, the cards hold their places as its price is typed, so a price typed
  digit by digit does not move them at each digit. Once the typing pauses for 700 ms, or the
  product closes, they move to their new places, animated. The positions shown follow the cards on
  screen.

Each product is a white card that opens, with a chevron saying so; tapping anywhere on it opens or
closes it, growing in place. Closed, it shows the rate and how far above the cheapest it is. The
cheapest is outlined in the brand's wine, with a **Mais barato** badge and its position filled in;
nothing is filled yellow, which would compete with the camera's gold. A card that lacks something
has a dashed outline and says what to do where its details go ("Toque para informar o preço"), and
opens with the cursor on that field; while a label read with the same tap may still bring the price,
it says "Lendo o preço...". Open, it shows its price and contents with the division that proves the
rate ("R$ 25,90 ÷ 5 kg = R$ 5,18 por kg"), **Levar este** and **Tirar da lista**. The product that
just came in pulses its outline once.

A product for which nothing else is coming (a code nobody knows, a searched term, one typed in, a
sign without a price) goes in already open at what it lacks. One read by its code is not: its
label, read with the same tap, may still bring the price, and opening it would raise the keyboard
over Ler at every read.

## Leaving

- **Levar o 1** in the dock, or **Levar este** on any row, takes that product as one package (one
  kilo for a price per kilo) and ends the comparison. A catalog product goes by its SKU; one whose
  contents were corrected at the shelf goes as a typed line, since the API refuses a SKU with
  contents that disagree with the catalog (`lineForEntry` in `src/utils/compare/entries.ts`).
- Opened from a cart line, or from the line just added, taking another product **swaps** that line
  (`POST .../cart-items/{id}/substitutions`), keeping how much of it was bought. Taking the line
  itself just ends the comparison. From a cart line the shopper goes back to the cart; from the
  line just added, the add screen stays.
- **Sair** ends it without taking anything.

Either way, the prices seen of catalog products are recorded at once
(`POST /api/price-observations/batch`), the ones not taken included, so the next comparison can
suggest them. The cart line, history prices nobody confirmed and corrected products are left out. A
failure says nothing: it only helps next time.

## How long it lasts

A comparison belongs to the add screen: leaving it ends the comparison, as **Sair** does, prices
seen kept. Going to the cart stacks the cart over the screen without unmounting it, so it is the
screen losing focus that ends it, not unmounting. Coming back starts from nothing.

The comparison is held in `src/stores/comparisonStore.ts` only so the cart can start one for a line
before opening the add screen.

## Measures

The server and the app compare in the same unit per dimension (`ComparisonBasis` in Backend-Mercado,
`COMPARISON_BASIS` in `src/utils/pricing/unitPrice.ts`):

| Dimension        | Compared per | Examples                        |
| ---------------- | ------------ | ------------------------------- |
| Mass             | kg           | rice, coffee                    |
| Volume           | L            | milk, oil                       |
| Count            | un           | eggs, nappies, rolls            |
| Length           | m            | toilet paper by the metre, foil |
| Wash             | lavagem      | washing powder                  |
| Package, serving | none         | neither says what is inside     |
