# Mercadô Project Template Context

## Purpose

This document records how the Expo starter and the Mercadô web prototype inform this project template. It describes the current foundation and implementation boundaries; it is not a complete product specification.

## Reference repositories

| Repository                  | Role                              | Observed context                                                                                                                                                                                    |
| --------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Frontend-Mercado`          | Destination project               | Expo app with the starter foundation, Mercadô theme tokens, shared native UI components, and a component preview.                                                                                   |
| `react-native-template-jam` | Technical source template         | Expo and React Native starter with routing, strict TypeScript, shared form controls, HTTP and query infrastructure, browser preview, Dev Container, and CI. The source checkout was left unchanged. |
| `mercado-rascunho`          | AI-generated web design prototype | Vite, React, TypeScript, and Tailwind prototype containing product flows, visual references, and local demo state.                                                                                  |

## Product and visual direction

The prototype's project guidance describes Mercadô as a consumer mobile app for shopping-budget management, in-store item checking, and shopping intelligence. In-app bank payments and transaction processing are outside that stated goal. The editorial rule is to avoid emojis in interface copy.

The documented brand palette includes:

- Wine: `#2B0722`, `#511730`, and `#3D0F32`.
- Champagne gold: `#E0D68A` and `#BA9F45`.
- Warm surfaces: `#FAF5E8` and `#F7F5F0`.

The web prototype uses Bricolage Grotesque for headings and Plus Jakarta Sans for body text, loaded through Google Fonts. This native project currently uses system font families until licensed font files and their native loading strategy are added.

## Expo foundation

The technical base is Expo with Expo Router, a root Stack, bottom tabs, route typing, and the `@/*` alias for `src/*`. It also includes React Hook Form and Zod validation, an Axios client configured through `EXPO_PUBLIC_API_URL`, TanStack Query with native app-focus integration, request-error helpers, a development-only browser viewport preview, a Dev Container, and GitHub Actions quality checks.

The starter does not define a real authentication flow, secure token persistence or refresh, domain API contracts, offline write synchronization, release profiles, or product-specific server behavior. Keep those boundaries until requirements and backend contracts are known. Route files stay under `src/app/`; shared UI belongs in `src/components/ui/shared/`, while domain UI can be added under `src/components/ui/<domain>/` when a real domain needs it.

## Web prototype references

The prototype represents a home screen, purchase setup, current shopping session, checkout summary, saved lists, profile, shopping history, and login, registration, and password-recovery visuals. It keeps demo data and navigation state locally in React. Its types can inform domain discovery, but they are not backend contracts or a ready-made global state model.

Its visual references include rounded cards, light surfaces, wine headers, gold accents, an elevated central purchase action in the bottom navigation, and modal or bottom-sheet flows. `MobileDeviceFrame` is a browser presentation wrapper, not a native product component. Three.js visuals, `motion/react` animations, and `lucide-react` icons are web-specific implementations and need a separate native decision; they should not be copied as if their APIs were interchangeable with Expo components.

## Current Mercadô implementation

- Semantic color, typography, spacing, radius, border-width, and surface tokens live in `src/theme/`.
- Shared React Native components in `src/components/ui/shared/` cover buttons, text fields, cards, badges, section headers, empty states, bottom sheets, and budget progress.
- `src/dev/MercadoUiPreview.tsx` presents the components and tokens in the first tab. Its examples are local and have no API or persistence behavior.
- `docs/design/mercado-ui-kit-map.md` maps native components and tokens to their web-prototype references.
- The add screen reads what the camera sees with one button, **Ler**: on-device OCR reads a shelf label or a produce sign, which the backend interprets, and an on-device model downloaded after install recognizes the fruit or vegetable itself; the photo never leaves the phone. It needs a development build: Expo Go and the web hide it and keep every other way into the basket. See `docs/capture/label-reading.md` and `docs/capture/produce-recognition.md`.
- Every cart line sends `entryMethod` (how its identity was filled in) and `priceSource` (how its price was), so the backend can measure how items are entered.
- `docs/development/android.md` covers the run modes, the Dev Container's Android toolchain, the ADB bridge and the development build.

The divergent prototype values have semantic roles: `#320A28` maps to the primary wine token, `#24051B` is used as the primary text value, and `#F8D36A` remains a brighter gold action token. The official champagne gold stays the default accent. See the design map for the detailed token decisions.

## Porting boundaries

- Rebuild web layouts with React Native primitives and native navigation, safe-area, keyboard, and touch behavior; do not port DOM elements or Tailwind classes directly.
- Select a React Native-compatible animation and icon approach when a real screen needs it.
- Add native font assets only with confirmed licensing and a tested loading setup.
- Decide separately whether key 3D illustrations should become static assets, native vector art, or a native 3D experience.
- Treat demo purchase rules and sample data as design references, not implemented product behavior.
- Do not introduce hypothetical endpoints, authentication, offline storage, analytics, or permissions based only on the web prototype.

## Validation scope

The repository inspection and documentation describe source files and intended boundaries. They do not claim device behavior or visual parity with the web prototype. Check native-specific behavior on a device or simulator when implementing it; browser preview is a layout aid only.
