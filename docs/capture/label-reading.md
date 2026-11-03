# Shelf-label reading

The add screen can read a shelf label with the camera to fill a product's price, and, for a product
the catalog does not know, its name, brand and contents too. The shopper always confirms; typing
stays available everywhere.

The backend interprets the text (`POST /api/capture/label-readings`, see Backend-Mercado's README).
This page covers the app side.

## Where it is offered

Only where the build can read text on the device (see [Availability](#availability)):

| Place | Reads for |
| --- | --- |
| **Etiqueta**, in the dock at the bottom of the screen | A product not scanned yet: the label fills a new line |
| **Ler a etiqueta deste produto** on the quick-add card of a scanned or searched product | That product's price; the API also checks the label describes it |
| **Ler a etiqueta** on the notice after an unknown barcode | That code: the label fills the form |

The camera reads barcodes as they come into view, with no tap. Its controls sit in a dock at the
bottom of the screen, within reach of the thumb, since the camera is at the top: two buttons in one
row, **Código** and **Etiqueta**. Tapping **Etiqueta** frames the label and turns that button into
**Fotografar**, in the same place, like a phone's camera app; a second tap within half a second is
taken for a double tap and ignored, so a label is never shot before it is framed. After the reading
the camera goes back to barcodes. The dock keeps one size in every state, and steps aside for the
quick-add card, the form, the sheets and the keyboard; from the form, the unknown-code notice offers
**Ler a etiqueta** instead.

One camera serves both modes, and switching only changes what is drawn over it: remounting it on
each switch made some phones fail to configure the camera and left the shutter dead. The camera
always opens in the barcode mode.

## Flow

```
Etiqueta → camera frames the label → photo
  → crop to the frame (full resolution)
      ├─ on-device OCR (ML Kit) → lines with boxes
      └─ printed product code (expo-camera scanFromURLAsync, 1.5 s at most)
  → a printed code the catalog knows → its SKU goes along as context.skuId
  → a smaller copy of the crop (longest side ≤ 1024 px, JPEG, no EXIF)
  → POST /api/capture/label-readings (8 s timeout)
      └─ no answer in time, no network, 5xx or 404 → read on the device instead
  → result:
      scanned product        → its quick-add card, price filled in
      code on the label      → that catalog product, price filled in
      anything else          → the full form, filled from the label
      nothing readable       → "Não foi possível ler a etiqueta...", try again
```

`useLabelReading` holds the steps (`framing`, `processing`, `reading`, `result`, `failed`). One photo
is taken at a time; cancelling or leaving the screen drops a reading still in flight.

## The code printed on the label

Shelf labels usually print the product's barcode. It is read from the same full-resolution crop as
the text, so a code outside the frame (the neighbouring label) is never seen
(`src/services/device/photoBarcode.ts`, `src/utils/capture/photoBarcode.ts`):

- only EAN-13, EAN-8 and UPC-A with a valid GS1 check digit count, so a misread code does not turn
  into another product;
- two different codes in the frame mean neither is trusted;
- a failure or a code not found within 1.5 s is no code, never a failed reading.

| Reading for | Code on the photo | Result |
| --- | --- | --- |
| Nothing yet | Known to the catalog | That product's quick-add card with the read price; the API checks the label against it |
| Nothing yet | Unknown, or none | As without a code: the code read in the text, then the form |
| A scanned product | The same product | The price, and no doubt about the product even if the reading raised one |
| A scanned product | Another product | "O código desta etiqueta é de outro produto. Usar mesmo assim?"; adding waits for that tap |
| An unknown code | Any | The form, filled from the label, with the code |

A code the catalog knows is used even when the text could not be read: the product comes up and
the shopper types the price.

## What the shopper sees

Only what helps a decision or fixes a problem is said, in the words of
`src/constants/captureCopy.ts`. Nothing confirms what the screen already shows, and words of the
system ("catálogo", "cadastro") stay out.

| Reading | Shown |
| --- | --- |
| `HIGH` | The price filled in, nothing else |
| `MEDIUM` | The price filled in, "Confira o preço." |
| `LOW` | The prices as chips, none chosen, "Qual destes é o preço?" |
| Read on the device | Like `MEDIUM`, "Sem internet: confira o preço." |
| `PRODUCT_MISMATCH` | "Esta etiqueta parece ser de outro produto. Usar mesmo assim?"; adding waits for that tap |
| `PRICE_INCONSISTENT`, `MULTIBUY_NOT_APPLIED`, `MEMBER_PRICE_PRESENT` | One sentence each |

## Codes caught on the way to a label

The camera reads barcodes as they come into view, so aiming at a shelf used to catch whatever
crossed it. A code now counts only after a moment to aim (1 s after scanning starts or resumes) and
once it stays in view for two readings within 0.6 s (`src/utils/capture/barcodeGate.ts`). A code
still being looked up when the shopper switches to the label is dropped when it answers, so it
never takes the screen from the label.

## How a line records its origin

Every add sends `entryMethod` (how the identity was filled in) and `priceSource` (how the price was):

| Way in | `entryMethod` | `priceSource` |
| --- | --- | --- |
| A known barcode, scanned or typed | `BARCODE` | `MANUAL`, or `SHELF_LABEL` after reading its label |
| A search result | `CATALOG_SEARCH` | as above |
| History | `HISTORY` | `MANUAL` |
| A label, with or without a printed barcode | `SHELF_LABEL` | `SHELF_LABEL` |
| Typed, including after an unknown barcode | `MANUAL` | `MANUAL` |
| A swap on the comparison screen | `MANUAL` | `MANUAL` |

`priceSource` is `SHELF_LABEL` only when the confirmed price is exactly one the label gave, compared
in whole cents (`src/utils/capture/itemOrigin.ts`). A price the shopper changed is `MANUAL`, which
keeps corrected readings measurable.

## Offline reading

When the API cannot answer, `src/utils/capture/localLabelParser.ts` reads the money values on the
device: the tallest one is the price, and a value followed by a unit marker (`/KG`, `100G`,
`/LITRO`, `UN`...) is the price per kilo, litre or unit. It has no dictionaries and makes no checks,
so its result is never more than `MEDIUM`.

## What leaves the phone, and what is kept

- Only the crop of the frame leaves the phone, never the whole photo, re-encoded without EXIF or
  location.
- The photo and every crop are deleted as soon as the reading ends, whether it worked or not.
- The text read and the image never go to logs.
- Nothing read is kept on the phone: no reading is ever written to disk.

## Availability

The recognition library is `@react-native-ml-kit/text-recognition` 2.0.0, pinned. React Native
Directory lists it as untested on the New Architecture; it was checked on a phone with React Native
0.88's New Architecture, so `expo-doctor` skips that check for it (`expo.doctor` in `package.json`).
Recheck it on a device before upgrading it or React Native.

`src/services/device/textRecognition.ts` decides once per launch, and is the only file that imports
the recognition library:

| Situation | Label reading |
| --- | --- |
| `EXPO_PUBLIC_LABEL_READING=off` | Off |
| Web | Off |
| Expo Go | Off: it cannot load the native module |
| Not Android | Off |
| A build without the native module | Off |
| A development or release build for Android | On |

When it is off, nothing about label reading is shown and every other way into the basket works as
before. In development, a line under the add screen's chips says why it is off. To run it, use a
development build ([Android development](../development/android.md)).
