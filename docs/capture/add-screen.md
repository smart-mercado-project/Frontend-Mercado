# The add screen

`src/app/basket/add-item.tsx` is the one screen for every way into the basket. It has two parts, and
each does one thing:

- **The dark part is for looking.** The camera, read with **Ler** in the dock at the bottom. What a
  tap on Ler found wrong ("Nenhum código de barras no quadro...") is said over the camera, not
  elsewhere. How reading works is in [Reading with the camera](label-reading.md).
- **The beige card is for typing or choosing.** The search at its head, then one thing at a time
  under it.

The layout comes from a usability round where shoppers took from 25 seconds to over a minute to find
how to add a product without a barcode, among chips that read as filters of the search, and where
the form opened out of sight below the camera.

## The card

The card shows one state at a time (`cardView` in the screen):

| State        | Head                    | Body                                                                                |
| ------------ | ----------------------- | ----------------------------------------------------------------------------------- |
| `options`    | Search                  | The ways in: Adicionar manualmente, Do histórico, Da minha lista, Comparar produtos |
| `searching`  | Search                  | "Buscando..."                                                                       |
| `results`    | Search                  | The results, then **Adicionar "\<termo\>"**                                         |
| `empty`      | Search                  | "Nada encontrado para "\<termo\>"", then **Adicionar "\<termo\>"**                  |
| `form`       | The way that opened it  | The unknown-code notice and the label reading, if any, then the item form           |
| `comparison` | "Comparando N" and Sair | The products ranked by measure ([Comparing products](comparison.md))                |

Every line in the card is the same row (`EntryOptionRow`): a way in, a result or Adicionar
"\<termo\>". What changes is the content, never the shape.

- **The search** runs on the keyboard's search key; there is no separate button. A term that is a
  barcode goes straight to the lookup. Clearing the field, or emptying it, goes back to the ways
  in.
- **Adicionar "\<termo\>"** opens the form with the searched term as the name, so it is never typed
  twice. It ends every result list, not only an empty one: a search can find something that is not
  the product.
- **A way in shows only when it leads somewhere.** Do histórico goes once the history comes back
  empty (loading or failing, it stays, and its sheet explains). Da minha lista shows only when the
  purchase has a list. Comparar produtos is always there: comparing is what the app is for.
- **The form's head** names the way that opened it, "Sem código" for a product typed in, "Mais
  detalhes" for one opened from the quick-add card, and is also the way back to where the card was,
  search and results included. A scanned code is never shown to the shopper.

## One name per way in

Each way in has one name on every screen that offers it, from `captureCopy`: the camera's messages
and the history sheet say **Adicionar manualmente**, and the card and the sheet after an item is
added say **Comparar produtos**.

The sheet after an item is added (from the form) offers **Ir para o carrinho**, **Adicionar outro
produto**, which goes back to the camera where every way to add is, and **Comparar produtos**.

## The list

When the purchase has a list, every product being added says which planned item it is bought for:
**Para a lista: Arroz**, on the quick-add card, in the form, and under the comparison's title. It
starts at the item planned as this very product (same SKU); the shopper may pick another, or
**Nenhum**, and that choice wins until the product is added.

**Da minha lista** opens the checklist, where tapping an item (**Adicionar**, or **Comparar** while
comparing) adds it with what the list planned: name, brand, variant, contents and product, tied to
that item, with the last price paid for it, from history, as a suggestion to confirm. Only the shelf
price is left. An item planned by the kilo without a package asks for the weight; one planned by
name only offers **Preencher mais detalhes**. The cart's checklist opens the add screen with that
item's card already up; reading another product instead (after **Cancelar**) keeps the tie.

A line added this way records `CATALOG_SEARCH` when the item names a product, `MANUAL` otherwise.

## Scrolling and the dock

The whole screen scrolls, camera included; only the dock stays put.

| When                                   | The screen scrolls to |
| -------------------------------------- | --------------------- |
| The form opens, by any way             | The card              |
| The search takes the cursor            | The card              |
| A label reading starts                 | The camera            |
| "Adicionar outro produto" after an add | The camera            |
| **Câmera** in the dock                 | The camera            |

The form opening scrolls a frame later, once it is laid out. The dock steps aside only for the
keyboard, the quick-add card and the sheets: Ler stays in reach while the form is filled. Once less
than half of the camera's band is in sight, Ler would read what nobody is framing, so the button
becomes **Câmera** and only scrolls back. In sight again, it is Ler.

While comparing, the dock also holds **Levar o 1**, which takes the cheapest product, and the
quick-add card stays out of sight: what it would show goes into the comparison.

## The item form

`CartItemForm`, shared with editing a line in the cart:

- **Quantidade** is how many packages, or loose items, the shopper takes: a whole number from 1 to
  999, with − and + around it and no unit. **Conteúdo** is what each package holds (500 g, 1 L,
  12 un), optional, and what lets packages of different sizes compare. Two packs of 200 ml are
  quantity 2, contents 200 ml, and the price is per package ("Preço por embalagem"; "Preço por
  unidade" for a line counted in loose items).
- **Vendido por kg**, a switch above them, is for what has no package and is weighed: the
  quantity becomes **Peso (kg)** (0,001 to 999,999), the price **Preço por kg**, and the contents
  go away, since a price per kilo already compares. A produce sign without a known product, an item
  planned by the kilo without a package, the produce card's **Mais detalhes** for a weighed item
  and a line weighed in kilos open the form this way. The line goes to the API in `PACKAGE` (or
  `UNIT`) or in `KG`, for both its quantity and its price.
- A line saved before quantities counted packages, in another unit (litres, washes), keeps it: the
  field reads "Quantidade (L)", the price "Preço por L", and there is no switch.
- The price per measure under the price follows the server: the price per kilo itself when sold
  by the kilo, otherwise the price over the contents.
- Nothing is called wrong while it is being typed: the first submit names everything missing at
  once and puts the cursor on the first of it; from then on, each field clears as it is fixed.
- Contents and unit go together. The error goes on the half that is missing: "Escolha a unidade."
  on the picker, which opens its list when it is the first thing missing, or "Informe o conteúdo."
  on the field.
- "Next" on the keyboard walks name, brand, variant, contents (or the weight) and price without
  closing it. The count, almost always 1, is left out of the walk.
- While anything required is empty, the button says what under its label ("Falta nome e preço");
  once nothing is, it shows the line total.
- The unit picker reads "Escolher" while empty and carries a chevron in every state, under a
  "Unidade" label like the fields'.
