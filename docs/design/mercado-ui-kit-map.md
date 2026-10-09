# Mercadô UI Kit Design Map

This document connects patterns in the web prototype to the React Native components in this app. The components provide presentation primitives; prototype flows and data remain outside the shared kit.

## Component mapping

| Native component   | Prototype references                                                                                                                                                   | Reused pattern                                                                     | Native adaptation                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | `HomeScreen.tsx`, `NewPurchaseSetup.tsx`, `CurrentPurchaseScreen.tsx`, `CheckoutSummaryScreen.tsx`, `LoginScreen.tsx`                                                  | Primary wine action, highlighted gold action, secondary action, and subtle action. | Uses `Pressable`, pressed, disabled, and loading states, and native accessibility roles. No DOM animation or CSS classes.                                                                                     |
| `TextInputField`   | `LoginScreen.tsx`, `RegisterFlow.tsx`, `ForgotPasswordFlow.tsx`, `NewPurchaseSetup.tsx`, `ListEditorModal.tsx`, `EditProductScreen.tsx`, `CompareScreen.tsx`           | Labels, light input surfaces, and validation feedback.                             | Uses native `TextInput`, keyboard configuration, selection, and accessible hints; can receive form-specific props.                                                                                            |
| `Card`             | `HomeScreen.tsx`, `CurrentPurchaseScreen.tsx`, `ListsOverviewScreen.tsx`, `SmartHistoryScreen.tsx`, `CheckoutSummaryScreen.tsx`                                        | Rounded grouping, white or neutral surfaces, and a wine variant.                   | Uses `StyleSheet` surfaces and elevation; supports regular content and pressable behavior. Wine surfaces require light text tokens.                                                                           |
| `Badge`            | `MercadoAdsBadge.tsx`, `SmartHistoryScreen.tsx`, `ListsOverviewScreen.tsx`, `CompareScreen.tsx`                                                                        | Short labels for offers, categories, selection, and status.                        | Uses semantic centralized tones for brand, accent, neutral, success, warning, and error.                                                                                                                      |
| Mercadô brand mark | `MercadoBrandMark.tsx`                                                                                                                                                 | Brand symbol in app identity and headers.                                          | Not migrated yet. The source is inline SVG for the DOM with gradients and filters; it needs an Expo-compatible vector asset using brand tokens. The basket icon in the preview is illustrative, not the logo. |
| `SectionHeader`    | Content headers in `HomeScreen.tsx`, `ListsOverviewScreen.tsx`, `SmartHistoryScreen.tsx`, and `CurrentPurchaseScreen.tsx`                                              | Aligned title, supporting text, and contextual action.                             | Responsive React Native component without Tailwind dependencies.                                                                                                                                              |
| `EmptyState`       | Empty cart in `CurrentPurchaseScreen.tsx`, empty list in `ListsOverviewScreen.tsx`, and history empty states                                                           | Illustration or icon, guidance, and call to action.                                | Generic base accepts an icon from the screen. The 3D art is not part of the shared component.                                                                                                                 |
| `BottomSheet`      | Selectors in `NewPurchaseSetup.tsx`, checklist in `CurrentPurchaseScreen.tsx`, `PurchaseHistoryModal.tsx`, `ListEditorModal.tsx`, and `SmartHistoryScreen.tsx` details | Panel from the bottom, dimmed backdrop, handle, title, and action area.            | Uses native `Modal`, safe areas, system close behavior, backdrop dismissal, keyboard handling, and scrollable content. Drag-to-dismiss gestures are not included in this first version.                       |
| `BudgetProgress`   | Budget cards in `HomeScreen.tsx` and `CurrentPurchaseScreen.tsx`; summary in `CheckoutSummaryScreen.tsx`                                                               | Spent amount, limit, usage bar, and remaining or exceeded amount.                  | Accessible component caps the bar at 100%, states any overage in text, and uses semantic warning/error states.                                                                                                |
| Auth kit (`src/components/ui/auth/`) | `LoginScreen.tsx` | Wine hero with brand tile, dark card, gold-labelled fields with icon tiles, and login/register switch. | `AuthLayout`, `AuthTextField`, `AuthCheckbox`, and `AuthModeSwitch` use `colors.inverse` tokens. The hero uses static PNG exports from the prototype: `assets/images/mercado-logo.png`, `hero-orange.png`, and `hero-box.png`. |

## Theme tokens

The brand values documented in `mercado-rascunho/AGENTS.md` are represented by semantic tokens:

| Role            | Token                    | Value     |
| --------------- | ------------------------ | --------- |
| Primary wine    | `colors.brand.primary`   | `#2B0722` |
| Secondary wine  | `colors.brand.secondary` | `#511730` |
| Deep wine       | `colors.brand.deep`      | `#3D0F32` |
| Champagne gold  | `colors.gold.champagne`  | `#E0D68A` |
| Deep gold       | `colors.gold.deep`       | `#BA9F45` |
| Copper highlight | `colors.gold.copper` | `#CB9173` |
| Warm canvas     | `colors.surface.canvas`  | `#FAF5E8` |
| Neutral surface | `colors.surface.muted`   | `#F7F5F0` |

Prototype variations have been mapped by purpose:

- `#320A28`, used in headers and navigation areas, maps to `colors.brand.primary`; the documented `#3D0F32` remains available as the deep variant.
- `#24051B`, used mostly for text and titles, maps to `colors.text.primary` instead of duplicating a brand-color token.
- `#F8D36A`, used for the central purchase action and highlighted calls to action, maps to `colors.gold.action`. Champagne gold remains the default accent; the brighter gold is reserved for highlighted actions.
- The SVG brand mark also uses `#DDB445`, `#FFF3B8`, and `#CB9173`. The first can map to `colors.gold.deep`; highlights and leather tones should become tokens only if the native asset needs them.
- Dark wine surfaces (auth card, fields, chips, dividers, and muted text on wine) live under `colors.inverse`. `#CB9173` became `colors.gold.copper` for overlines and links on those surfaces.
- Hover color `#3D0A30` maps to `colors.brand.deep`; native pressed states also reduce opacity.
- `#FAF7F2` maps to `colors.surface.muted`. `#8E443D` remains outside the general palette until a concrete interface role needs them.

`src/theme/tokens.ts` centralizes spacing, radii, typography scale, border widths, and shadows. The current font family uses platform defaults. Bricolage Grotesque and Plus Jakarta Sans remain web-prototype references until licensed font files are bundled in the native app.

## Implementation locations

- Shared primitives and exports: `src/components/ui/shared/`.
- Color and layout tokens: `src/theme/colors.ts` and `src/theme/tokens.ts`.
- Interactive component preview: `src/dev/MercadoUiPreview.tsx`, temporarily exposed on the first tab (`/ui-kit`) for kit review.
- The preview's bottom sheet opens and closes locally. Budget values and list content are examples; there is no persistence or API integration.

## Outside this kit

`MobileDeviceFrame`, Three.js, `motion/react`, purchase logic, personal demo data, authentication behavior, real lists, and API contracts are not shared UI primitives. Expo's browser preview is a development aid and does not replace device validation.
