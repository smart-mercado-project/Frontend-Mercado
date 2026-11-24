# Reading with the camera

The add screen reads what the camera sees with one button, **Ler**. The shopper never says what the
photo shows: the app tells a barcode, a shelf label, a produce sign and the produce itself apart. A
shelf label fills a product's price, and, for a product the catalog does not know, its name, brand
and contents too; a produce sign fills a fruit or vegetable and its price per kilo or per piece. The
shopper always confirms; typing stays available everywhere.

The backend interprets the text (`POST /api/capture/label-readings`, see Backend-Mercado's README).
This page covers the app side; recognizing the produce itself on the device is in
[Produce recognition](produce-recognition.md).

## Where it is offered

Only where the build can read text on the device (see [Availability](#availability)):

| Place                                                                                   | Reads for                                                                 |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Ler**, in the dock at the bottom of the screen                                        | Whatever the camera sees: a product's barcode, a label, a sign or produce |
| **Ler a etiqueta deste produto** on the quick-add card of a scanned or searched product | That product's price; the API also checks the label describes it          |
| **Ler a etiqueta** on the notice after an unknown barcode                               | That code: the label fills the form                                       |

Nothing is read without a tap. The camera fills the dashed frame, with a reading box at its centre
(the middle 60% of the picture in each direction, `src/utils/capture/readingArea.ts`): only a
barcode whose centre sits in the box counts, and a label photo is cropped to it. The controls sit in
a dock at the bottom of the screen, within reach of the thumb, since the camera is at the top. The
dock holds one button, **Ler**. While the label of a product on screen or of an unknown code is
framed, the dock adds **Cancelar**, which goes back to that product. The dock keeps one size in every
state, and steps aside for the quick-add card, the sheets and the keyboard. It stays while the form is
open; once the camera scrolls out of sight, its button becomes **Câmera** and only scrolls back to it
(see [The add screen](add-screen.md)).

One camera serves every state, and switching only changes what is drawn over it: remounting it made
some phones fail to configure the camera and left the shutter dead. For the same reason the camera's
barcode reader stays on in every state, and the screen ignores what it reports outside a tap:
turning the reader on and off reconfigures the camera. Home's **Ler etiqueta** opens the same
screen.

## One tap: the code and the label

A tap on **Ler** waits up to 800 ms for a product's code in the reading box and takes the photo at
the same time (`shoot` and `readCode` in `add-item.tsx`):

```
Ler
 ├─ code in the box (EAN-13, EAN-8 or UPC-A, valid check digit, not a store's own number)
 │    → the catalog knows it → its quick-add card at once; the label in the same photo, if there
 │                             is one, fills its price on that card (as "Conferindo o preço…")
 │    → unknown              → the label in the photo fills the form, with the code; without a
 │                             readable label, the form opens with the code
 └─ no code → the photo is read as below
```

A store's own code on a shelf label (Code 128, ITF-14, prefixes 2, 02, 04) names no product, so it
is never looked up and never takes the screen from the photo. The label of a product on screen is
framed on purpose, so its tap takes only the photo. Without label reading (iOS, Expo Go, the web),
**Ler** reads codes only and waits for one up to 2 s.

## Flow

```
Ler → "Segure firme…" → photo at 1920×1440 (or the camera's closest size), kept in memory as
       the upright image (no JPEG written and read back); a light vibration says it is taken, and
       the reading box dims while it is read
  ├─ text (src/services/device/labelImage.ts)
  │    → crop to the reading box (the photo's resolution, JPEG 0.95), then at the same time:
  │        ├─ on-device OCR (ML Kit) → lines with boxes
  │        ├─ printed product code (expo-camera scanFromURLAsync, 1.5 s at most; counts only
  │        │  if read by 150 ms after the text, or in full when the photo has no text)
  │        └─ a smaller copy of the crop, from the crop in memory (longest side ≤ 1024 px, JPEG,
  │           no EXIF); thrown away when there is no text
  │    → the device's own reading of the text, shown at once when it has a price
  │      (see "The price read first")
  │    → POST /api/capture/label-readings, one request, 8 s:
  │        kind AUTO (SHELF_LABEL for a product's label), the printed code as printedBarcode;
  │        the API names the product the code points to as catalogProduct
  │        └─ no answer in time, no network, 5xx or 404 → read on the device instead
  └─ produce, at the same time (produce-recognition.md)
  → src/utils/capture/readDecision.ts, in this order:
      catalog product or shelf label → as below
      produce the model recognized   → produce card (identity from the photo, price from a sign)
      a produce sign alone           → produce card, or a line named after the sign, or the form
      nothing                        → "Não foi possível ler. Segure firme…" (see "Torch and failure advice")
  → a label:
      scanned product        → its quick-add card, price filled in
      code on the label      → that catalog product, price filled in
      anything else          → the full form, filled from the label
```

`useLabelReading` holds the steps (`framing`, `processing`, `retaking`, `reading`, `failed`). One
photo is read at a time; cancelling or leaving the screen drops a reading still in flight.

## Another photo when the first shows no price

A slanted label or a moving hand often gives text without a price. When the first photo's text has
no money value at all (a value per kilo or per unit counts), the app takes up to two more photos by
itself (`retaking`, "Segure firme…"), reads each one and keeps the most complete: more money values
first, then more lines. It stops at the first photo that shows a price. A photo with no text is not
retaken: it is produce, or too far to read. A product already on screen, read behind its card, is
not retaken either.

Only the chosen photo goes on: its crop is the one sent, as with a single photo. The produce model
reads the first photo only. Every photo and every crop is deleted once read.

## Torch and failure advice

The camera has a torch button in its corner (**Ligar lanterna** / **Desligar lanterna**). It lights
the camera's flash without reconfiguring the camera; a phone without a flash ignores it. It turns
off when the screen loses focus.

A failed reading says "Não foi possível ler. Segure firme, de frente para a etiqueta, e tente de
novo." and, with the torch off, adds "Se estiver escuro, ligue a lanterna.".

With `kind: AUTO` the API tells a shelf label from a produce sign and answers which one it read.
Read on the device, without the API, the text is treated as a shelf label.

## Produce signs

A sign's price is the price per kilo or per piece (`unitPrice.unit`), and `produceMatch` names the
produce item the sign's name matches. On the produce card the price field is labelled **Preço por
kg** or **Preço por un**; a product sold by the kilo asks for its **Peso (kg)**, typed from the
scale, instead of a count ("Informe o peso." when missing).

| Sign                    | Result                                                 |
| ----------------------- | ------------------------------------------------------ |
| A name the API matched  | Produce card named after the item, price from the sign |
| A name it did not match | Card with the name read, as the shopper's own line     |
| No name                 | The form, with the price                               |

## The code printed on the label

Shelf labels usually print the product's barcode. It is read from the same full-resolution crop as
the text, so a code outside the frame (the neighbouring label) is never seen
(`src/services/device/photoBarcode.ts`, `src/utils/capture/photoBarcode.ts`):

- only EAN-13, EAN-8 and UPC-A with a valid GS1 check digit count, so a misread code does not turn
  into another product;
- two different codes in the frame mean neither is trusted;
- a failure or a code not found within 1.5 s is no code, never a failed reading;
- a code read more than 150 ms after the text (`PRINTED_CODE_GRACE_MS`) is left out of that
  reading, so the code never holds the text; a photo without text waits for its code in full.

The code goes with the text as `printedBarcode`, and the API looks it up as a scan would while it
reads the label, then answers with the product as `catalogProduct` (`source: PRINTED_CODE`).
Without a printed code or a scanned product, the API looks up the GTIN it read in the text instead
(`source: LABEL_TEXT`). Either way the app makes one reading request per photo. When the device
read a price on the label, the app also looks the printed code up itself, as a scan does, so the
product's card opens before the API answers (see [The price read first](#the-price-read-first)). A
lookup the API cannot finish in 2 s leaves the product out of that reading; the product is in the
catalog for the next scan.

| Reading for       | Code on the photo    | Result                                                                                     |
| ----------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| Nothing yet       | Known to the catalog | That product's quick-add card with the read price; the API checks the label against it     |
| Nothing yet       | Unknown, or none     | As without a code: the code read in the text, then the form                                |
| A scanned product | The same product     | The price, and no doubt about the product even if the reading raised one                   |
| A scanned product | Another product      | "O código desta etiqueta é de outro produto. Usar mesmo assim?"; adding waits for that tap |
| An unknown code   | Any                  | The form, filled from the label, with the code                                             |

A code the catalog knows is used even when the text could not be read: the product comes up and
the shopper types the price.

## What the shopper sees

Only what helps a decision or fixes a problem is said, in the words of
`src/constants/captureCopy.ts`. Nothing confirms what the screen already shows, and words of the
system ("catálogo", "cadastro") stay out.

| Reading                                                              | Shown                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `HIGH`                                                               | The price filled in, nothing else                                                         |
| `MEDIUM`                                                             | The price filled in, "Confira o preço."                                                   |
| `LOW`                                                                | The prices as chips, none chosen, "Qual destes é o preço?"                                |
| Read on the device                                                   | Like `MEDIUM`, "Sem internet: confira o preço."                                           |
| `PRODUCT_MISMATCH`                                                   | "Esta etiqueta parece ser de outro produto. Usar mesmo assim?"; adding waits for that tap |
| `PRICE_INCONSISTENT`, `MULTIBUY_NOT_APPLIED`, `MEMBER_PRICE_PRESENT` | One sentence each                                                                         |

## How a line records its origin

Every add sends `entryMethod` (how the identity was filled in) and `priceSource` (how the price was):

| Way in                                     | `entryMethod`                                          | `priceSource`                                      |
| ------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------- |
| A known barcode, scanned or typed          | `BARCODE`                                              | `MANUAL`, or `SHELF_LABEL` after reading its label |
| A search result                            | `CATALOG_SEARCH`                                       | as above                                           |
| History                                    | `HISTORY`                                              | `MANUAL`                                           |
| A label, with or without a printed barcode | `SHELF_LABEL`                                          | `SHELF_LABEL`                                      |
| A produce sign alone                       | `PRODUCE_SIGN`                                         | `PRODUCE_SIGN`                                     |
| Produce recognized in the photo            | `PRODUCE_CAMERA`                                       | `PRODUCE_SIGN` with a sign's price, else `MANUAL`  |
| Typed, including after an unknown barcode  | `MANUAL`                                               | `MANUAL`                                           |
| Taken from a comparison                    | As it came in; `MANUAL` if its contents were corrected | As above, by the price taken                       |

`priceSource` is `SHELF_LABEL` (or `PRODUCE_SIGN`) only when the confirmed price is exactly one the
label or sign gave, compared in whole cents (`src/utils/capture/itemOrigin.ts`). A price the shopper changed is `MANUAL`, which
keeps corrected readings measurable.

## Offline reading

When the API cannot answer, `src/utils/capture/localLabelParser.ts` reads the money values on the
device: the tallest one is the price, and a value followed by a unit marker (`/KG`, `100G`,
`/LITRO`, `UN`...) is the price per kilo, litre or unit. The name and the contents come from the
first line with words above the price, joined with the next one when it is the same size: the
contents (`500ML`, `2X100G`, `5 KG`) are taken out of the name, and so are codes, numbers and words
such as "Varejo" or "Clube". It has no dictionaries and makes no checks, so abbreviations and
brands stay in the name as printed ("Bisc Amanteigado Triplo"), and its result is never more than
`MEDIUM`.

## What leaves the phone, and what is kept

- Only the crop of the frame leaves the phone, never the whole photo, re-encoded without EXIF or
  location.
- The photo and every crop are deleted as soon as the reading and the produce recognition end,
  whether they worked or not.
- The text read and the image never go to logs.
- Nothing read is kept on the phone: no reading is ever written to disk.

## Availability

The recognition library is `@react-native-ml-kit/text-recognition` 2.0.0, pinned. React Native
Directory lists it as untested on the New Architecture; it was checked on a phone with React Native
0.88's New Architecture, so `expo-doctor` skips that check for it (`expo.doctor` in `package.json`).
Recheck it on a device before upgrading it or React Native.

`src/services/device/textRecognition.ts` decides once per launch, and is the only file that imports
the recognition library:

| Situation                                  | Label reading                         |
| ------------------------------------------ | ------------------------------------- |
| `EXPO_PUBLIC_LABEL_READING=off`            | Off                                   |
| Web                                        | Off                                   |
| Expo Go                                    | Off: it cannot load the native module |
| Not Android                                | Off                                   |
| A build without the native module          | Off                                   |
| A development or release build for Android | On                                    |

When it is off, nothing about label reading is shown and every other way into the basket works as
before. In development, a line under the add screen's search field says why it is off. To run it, use a
development build ([Android development](../development/android.md)).

## The price read first

As soon as OCR is done, the device's own parser (`localLabelParser.ts`) reads the text as a shelf
label, for every photo (`provisionalReading` in `useLabelReading`). A single price comes chosen;
several come as chips, none chosen, as in a `LOW` reading. A value marked per kilo or per unit is
never a price here, so a sign priced per kilo, a photo of the produce itself and a photo with no
price show nothing early and wait for the API. The device cannot tell a sign from a label: a sign
whose price has no unit marker opens the form early, and the API's answer then moves it to the
produce card (below). When the screen shows the early reading, the state is `checking` until the API
answers, and the reading says "Conferindo o preço…":

| Photo                                                  | Shown at once                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| The label of the product on screen                     | Its quick-add card, with the price                              |
| A label whose printed code the catalog knows           | That product's quick-add card, with the price (`lookUpBarcode`) |
| A label with no code, or one the catalog does not know | The form, with the price, name and contents read on the device  |
| Anything while comparing                               | Nothing: the comparison waits for the API                       |

When the API answers:

- **On the card**, the answer replaces the reading without starting the card over: it refills the
  price only if the shopper has not typed or chosen one. An answer that names another product than
  the printed code did starts over with that product.
- **On the form**, each field (price, name, brand, contents) takes the answer's value only while it
  still holds what the device put there; what the shopper typed stays. A sure answer that changed
  the price in an untouched field says "Preço corrigido.", until the shopper changes the price. An
  answer that names a catalog product opens its card instead, unless the shopper already changed the
  form.
- **A produce sign or produce** the API or the model recognized takes the photo to its card when the
  form is untouched; a changed form stays.
- **No answer**: when the API fails or does not answer in time, the device's reading stays, with "Sem
  internet: confira o preço.". A printed code still being looked up then opens its product, or the
  form, with that reading.
- **Nothing read by the API**, a photo replaced by the next, or adding before the answer: the
  device's reading stays, with "Confira o preço.". On the form, a name, brand or contents the API
  read without a price still fill the fields the shopper left untouched.

Adding before the answer adds what is on screen and drops the answer; so do closing the card,
picking another product, reading another photo and leaving the form. A late answer, or a late
lookup of the printed code, never lands on another product.

## Measuring a capture

Each capture writes its stage times to the device log as one line, `[capture-timing] {...}`, in
development builds and in release builds made with `EXPO_PUBLIC_CAPTURE_TIMINGS=1`
(`src/utils/capture/captureTimings.ts`). Only times and outcomes, never what was read:

| Key                                                         | Time from the start of the capture, in ms, unless noted                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `shutter`                                                   | Taking the photo (its own duration)                                            |
| `crop`, `ocr`, `code`, `copy`, `prepared`                   | Crop saved, text read, printed code read, upload copy made, text ready to send |
| `codeFound`                                                 | Whether the printed code came in time                                          |
| `provisional`                                               | Price read on the device shown on the card                                     |
| `retakes`, `retaking`                                       | Extra photos taken when the first showed no price, and how long they took      |
| `request`                                                   | The API request (its own duration)                                             |
| `serverRules`, `serverModel`, `serverLookup`, `serverTotal` | The API's `Server-Timing`                                                      |
| `modelWait`, `decidedByText`                                | Time waiting for the produce model, and whether the text made it unnecessary   |
| `total`, `outcome`                                          | The whole capture, and how it ended                                            |

```bash
adb logcat -s ReactNativeJS | grep capture-timing
```
