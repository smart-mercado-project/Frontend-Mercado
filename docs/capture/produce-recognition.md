# Produce recognition

When the shopper taps **Ler**, the same photo that is read for text also goes through a small image
model on the phone, which says which fruit or vegetable it shows. The shopper then confirms the
item, types the weight or the count, and adds it: read, recognize, fill. There is no produce list to
pick from, no alternatives and no produce mode; the shopper never chooses what kind of photo it is.
See [Reading with the camera](label-reading.md) for the text side and the order of the decision.

## The model

The model is trained and published by the private `Mercado-ML` repository (release `produce-v1`):
a SigLIP2 B/16 image encoder with a linear classifier, one int8 ONNX file of about 100 MB, 31 classes
(30 species and `other`, "not found"). Its input is `image`, uint8 `[1, 224, 224, 3]`, RGB, NHWC; its
output is `probabilities`, float32 `[1, 31]`. Scaling and normalization are inside the graph.

The model is **not** in the APK. The app downloads it after it is installed, so a new model needs
no new app version.

## Download (`src/services/device/produceModel.ts`)

On Home after signing in and on opening the add screen, in the background, never blocking either:

1. `GET /api/capture/models/produce`: the active version, its SHA-256 and size, the labels in output
   order, the input contract, the "not found" label and the thresholds. Checked at most once a day
   (`models/checked.json`) once a model is installed. With it, `GET /api/capture/produce` refreshes
   the produce list, kept in `models/produce-items.json` and used only inside the app: to name what
   the model saw ("Batata-doce") and to know whether it is sold by the kilo or by the piece.
2. The same version as `models/current.json`: nothing else to do.
3. **Only on Wi-Fi** (`expo-network`). On mobile data the check stops and the next opening tries
   again.
4. `GET /api/capture/models/produce/{version}/download` returns `{ url, expiresInSeconds }`, a
   short-lived link to the release asset. The backend's GitHub token never reaches the app.
5. The file is downloaded from that link **without an Authorization header** into
   `models/<version>.onnx.part`. A failed download, such as an expired link, gets one new link and
   starts again; it does not resume.
6. The size must equal `sizeBytes` and the SHA-256, computed in 1 MB chunks with `@noble/hashes`,
   must equal `sha256`. Otherwise the `.part` file is deleted.
7. The `.part` file becomes `models/<version>.onnx`, `models/current.json` is written, and only then
   is the previous version deleted.

Any failure (network, a 503 from the backend, the hash, the disk) keeps the model in use, and the
next opening tries again. One check runs at a time. The `models` folder lives in the app's document
directory, which the system does not clear. The model takes about 100 MB, and up to about 200 MB
while a new version replaces it.

## Recognition (`src/services/device/produceRecognizer.ts`)

Opening the add screen loads the model into an ONNX Runtime session (`onnxruntime-react-native`),
once per app run; a new model replaces the session when it is installed. A photo taken before the
session is ready goes on without recognition.

For each photo, in parallel with the text reading:

1. `expo-image-manipulator` shrinks the **whole photo**: first to a longest side of 640 px, then to
   224×224, bilinear, without cropping or keeping the aspect ratio. The model's reference resize
   (Pillow's bilinear) filters while it shrinks and its training images were at most 640 px; one
   bilinear step from a 12 MP photo would alias. The result is saved as JPEG at full quality.
2. `jpeg-js` decodes it; the alpha channel is dropped, leaving 150,528 RGB bytes.
3. The session runs it, and the top class is read by its label from `labels` (`other` is not the
   last class).

When the text alone decides the photo (a label framed for a product on screen, a code that names a
catalog product, or a shelf label that names a product), the answer does not wait for the model
(`settledByText` in `readDecision.ts`). Otherwise it waits for the model at most 1.5 s after the
text is read (`RECOGNITION_GRACE_MS` in `useLabelReading`); a slower model is left out of that
photo. The photo is deleted once the model is done with it.

## The decision

The model's top class counts when it is not `other` and its probability reaches `preselect`
(0.20 for `produce-v1`). A catalog product or a shelf label in the photo comes first. Otherwise:

| Photo                          | Sign in the photo | Card                                                                                |
| ------------------------------ | ----------------- | ----------------------------------------------------------------------------------- |
| Species recognized             | Same species      | The sign's item (its variety, such as `tomate-italiano`), the sign's price and unit |
| Species recognized             | Another species   | The species from the photo, the sign's price                                        |
| Species recognized             | None              | The species, its usual unit, no price                                               |
| `other` or below the threshold | Any               | As a sign alone, or "Não foi possível ler..."                                       |

The card asks for the weight in kilos for produce sold by the kilo and a count for produce sold by
the piece.

## What is sent

The line is added with `produceSlug`, `entryMethod: PRODUCE_CAMERA` and `captureFeedback`:

```json
{
  "produceSlug": "tomate",
  "quantity": "1.250000",
  "unit": "KG",
  "priceAmount": "6.99",
  "priceUnit": "KG",
  "entryMethod": "PRODUCE_CAMERA",
  "priceSource": "PRODUCE_SIGN",
  "captureFeedback": {
    "modelVersion": "produce-v1",
    "suggestedLabel": "tomate",
    "confidence": "0.8700"
  }
}
```

Without `name`, the server names the line after the produce item. If the shopper renames the item in
the form, the line goes without `produceSlug`, as the shopper's own, and `captureFeedback` still
goes with it: the server records a rejected suggestion. The server stores the feedback in
`capture_events` without the user, the session, the line or the photo, keeping only the day.

## Privacy

- **The photo never leaves the phone.** Recognition runs on the device.
- Only the crop with text goes to the backend, and only when there is text, as for labels.
- The model's answer is sent only with a line the shopper adds.

## Availability (`src/services/device/produceSupport.ts`)

| Situation                                  | Recognition and download              |
| ------------------------------------------ | ------------------------------------- |
| `EXPO_PUBLIC_PRODUCE_RECOGNITION=off`      | Off                                   |
| Web                                        | Off                                   |
| Expo Go                                    | Off: it cannot load the native module |
| Not Android                                | Off                                   |
| A build without the native module          | Off                                   |
| A development or release build for Android | On                                    |

ONNX Runtime installs itself as soon as it is imported, which fails without its native module, so
`produceRecognizer.ts` requires it only after this check and is the only file allowed to (an ESLint
rule enforces it). When it is off, **Ler** still reads codes, labels and signs. In development, a
line under the add screen's search field says why recognition is off or that the model is not loaded yet.

ONNX Runtime is a native dependency: it needs a new development build
([Android development](../development/android.md)) and adds to the APK size.

`onnxruntime-react-native` is pinned to 1.24.3 and patched (`patches/`, applied by `patch-package` on
every install). Its Android build used `VersionNumber`, which Gradle 9 removed, and pulled the native
library as `latest.integration`, so a build could link a newer runtime than the JavaScript side; the
patch drops the first and pins the library to 1.24.3. Upgrading the package means a new patch, or
none if upstream fixed both.

The package also ships a `unimodule.json` and no `react-native.config.js`, so Expo's autolinking
takes it for an Expo module and leaves `OnnxruntimePackage` out of the React Native package list:
the native library is built into the APK, but the module is never registered and the development
line reads `native-module-missing`. The app's `react-native.config.js` declares its Android side so
it links as a React Native module.
