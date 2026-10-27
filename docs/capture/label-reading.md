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
| The **Ler etiqueta** chip on the add screen | A product not scanned yet: the label fills a new line |
| **Ler etiqueta** on the quick-add card of a scanned or searched product | That product's price; the API also checks the label describes it |
| The notice after an unknown barcode | Points to the chip, so the label fills the form |

## Flow

```
Ler etiqueta → camera frames the label → photo
  → crop to the frame (full resolution) → on-device OCR (ML Kit) → lines with boxes
  → a smaller copy of the crop (longest side ≤ 1024 px, JPEG, no EXIF)
  → POST /api/capture/label-readings (8 s timeout)
      └─ no answer in time, no network, 5xx or 404 → read on the device instead
  → result:
      scanned product        → its quick-add card, price filled in
      barcode on the label   → that catalog product, price filled in
      anything else          → the full form, filled from the label
      nothing readable       → "Não consegui ler...", try again
```

`useLabelReading` holds the steps (`framing`, `processing`, `reading`, `result`, `failed`). One photo
is taken at a time; cancelling or leaving the screen drops a reading still in flight.

## What the shopper sees

| Reading | Shown |
| --- | --- |
| `HIGH` | The price filled in, "Preço lido da etiqueta" |
| `MEDIUM` | The price filled in, "Confira o preço lido" |
| `LOW` | The prices as chips, none chosen |
| Read on the device | Like `MEDIUM`, "Sem conexão: confira o preço" |
| `PRODUCT_MISMATCH` | "Esta etiqueta parece ser de outro produto. Usar mesmo assim?"; adding waits for that tap |
| `PRICE_INCONSISTENT`, `MULTIBUY_NOT_APPLIED`, `MEMBER_PRICE_PRESENT` | One sentence each |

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
- Development builds can save a reading for the backend's evaluation set with **Salvar leitura para
  avaliação**; `npm run android:pull-labels` copies them to `dist/labels`. Release builds never
  write readings to disk.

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
