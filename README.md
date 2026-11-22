# Expo React Native Starter

A small, ready-to-develop foundation for mobile apps built with Expo, React Native, TypeScript, and Expo Router. It includes a working navigation shell, reusable form and UI components, a central HTTP client, server-state setup, a browser preview, and an optional Dev Container.

The goal is to make common project decisions consistent without inventing a product. The starter has no sample business domain, API endpoints, sign-in flow, token persistence, or offline synchronization. Add those when the app has real requirements for them.

## Quick start

### Requirements

- Node.js `>=22.13.0` and npm.
- Expo Go on a phone for the quickest native preview. Use an Expo Go release compatible with this project's Expo SDK.
- A development computer and phone that can reach each other over the local network.

### Install and run

```bash
npm ci
cp .env.example .env
npm start
```

Scan the QR code in the terminal with Expo Go. If `.env` already exists, keep it and check that `EXPO_PUBLIC_API_URL` points to the API you intend to use. The example URL is only a placeholder.

Variables prefixed with `EXPO_PUBLIC_` are included in the client bundle. Use them only for public configuration; never put passwords, private API keys, or server secrets in the app environment. See [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

The app uses `/api/purchases/spending-series` by default. Set
`EXPO_PUBLIC_SPENDING_SERIES_MOCK=true` to opt in to the deterministic fixture
instead; the value is inlined into the client bundle.

## What the starter includes

- **Navigation:** Expo Router with a root Stack, Home and Settings bottom tabs, and a not-found route. Tab icons use Ionicons from `@react-native-vector-icons/ionicons`.
- **UI and forms:** shared `Button`, `TextInputField`, and `CredentialsForm` components. The example form uses React Hook Form and Zod schemas for basic email and password validation.
- **API foundation:** one Axios client named `api`, with the configured base URL, timeout, JSON header, and in-memory JWT handling through request and unauthorized-response interceptors.
- **Remote data:** a root TanStack Query provider, including native app-focus integration. Query manages remote data lifecycle and cache; it is not an offline write queue.
- **Utilities:** request error classification and user-facing error message helpers, plus reusable credential schemas.
- **Development:** a phone-shaped browser preview for layout work and an optional Dev Container with Node and Android platform tools.
- **CI:** a GitHub Actions quality workflow and the matching local `npm run ci` command.

## Run modes

| Mode | Start with | What it lacks |
| --- | --- | --- |
| Expo Go | `npm start` or `npm run start:tunnel` | Native code the app adds itself, such as shelf-label reading and produce recognition |
| Web | `npm run web` | The camera, and the same native code |
| Development build (Android) | `npm run dev`, with the phone plugged in by USB | Nothing |

The app detects Expo Go and the web and hides what they cannot run, so both stay fully usable. Building, installing and debugging the development build, on a host with the Android SDK or inside the Dev Container, is described in [Android development](docs/development/android.md).

### Native with Expo Go

Run `npm start` on your computer and open the QR code with Expo Go. The device needs network access to the Metro URL printed by Expo.

When Metro runs inside the Dev Container, use the tunnel command instead:

```bash
npm run start:tunnel
```

Open the resulting QR code in Expo Go. The tunnel requires internet access. Expo Go does not require ADB; ADB is for the development build (see [Android development](docs/development/android.md)).

### Browser preview

```bash
npm run web
```

Open the web address provided by Expo or by your development environment. During development, the app is shown in a phone-sized frame with `360x800`, `390x844`, and `430x932` viewport presets. Use the preview to review layout and screen composition while developing.

This is a browser preview, not a device emulator. It does not reproduce native system UI, physical pixel density, safe-area behavior, or the keyboard. Verify important native interactions on a phone or simulator.

## Start developing

### Routes and navigation

Expo Router uses files in `src/app/` as routes. Route files own screen composition and navigation options; there is no separate `screens/` directory.

- `src/app/_layout.tsx` sets up the root Stack and app-wide providers.
- `src/app/(tabs)/_layout.tsx` configures the bottom tabs.
- `src/app/index.tsx` redirects to `/login`, and `src/app/login.tsx` is the login route.
- `src/app/(tabs)/ui-kit.tsx` is the UI kit preview route, and `settings.tsx` is the Settings route.
- Add a route inside `(tabs)` when it belongs in the tab bar. Add a route outside that group for screens pushed onto the root Stack.

Keep route files focused. Leave one-off UI with its route; extract components when reuse or clearer composition justifies it. Add nested stacks when a real tab needs a drill-down flow.

### Components and shared state

Put components used across unrelated parts of the app in `src/components/ui/shared/`. Use `src/components/ui/<domain>/` for reusable UI owned by a specific domain. Keep one-off presentation in its route until it has a clear reason to move.

Use Context for client-owned state shared across distant parts of the tree, with a clear lifecycle. Keep form state in React Hook Form and API state in TanStack Query rather than duplicating either in Context. The `src/contexts/` directory is an extension point; it does not contain a preset global store.

### API and server data

Import the shared Axios client from `src/services/http/api.ts`. Put endpoint operations under `src/services/domains/<domain>/` once the backend contract is known, and keep request and response types close to the service that owns them. `src/services/domains/` is intentionally empty until an actual API domain is added.

The client exposes `setAccessToken()`, `clearAccessToken()`, and `setUnauthorizedHandler()` for in-memory token handling. It does not persist tokens, refresh them, or implement authentication. Add those behaviors only after deciding how the server session works and how credentials should be stored securely.

Use TanStack Query for remote data that benefits from caching, deduplication, invalidation, or refetching. Keep query hooks focused and add them when a real query needs them; there is no prebuilt domain hook layer. On native platforms, the query focus manager follows React Native `AppState` so focus behavior responds when the app returns to the foreground.

### Forms and errors

`CredentialsForm` demonstrates connecting React Native inputs to React Hook Form. The shared Zod schemas trim and check email format, and require passwords to contain at least eight characters without trimming the password. Reuse these rules only when their behavior matches the product's needs.

Use `classifyRequestError()` to identify cancellation, timeout, network, HTTP, and unknown errors. Use `getRequestErrorMessage()` to produce safe UI text. Avoid showing arbitrary server response bodies directly to users.

## Project structure

```text
assets/
├── images/                         # Raster images and other image assets
└── svg/                            # SVG assets
src/
├── app/                            # Expo Router routes and navigation layouts
│   └── (tabs)/                     # Home and Settings tab routes
├── components/ui/
│   └── shared/                     # Reusable cross-domain components
├── config/                         # Client environment configuration
├── contexts/                       # Client-owned shared state, when needed
├── dev/                            # Development-only browser preview
├── providers/                      # App-wide providers, including TanStack Query
├── services/
│   ├── http/                        # Central Axios client
│   └── domains/                     # API operations organized by domain
├── theme/                          # Shared visual tokens
└── utils/
    ├── errors/                     # Request error classification and messages
    └── validation/                 # Reusable validation schemas
```

The `assets` subfolders, `src/contexts/`, and `src/services/domains/` currently contain `.gitkeep` placeholders. Add `src/hooks/` or other focused directories when real behavior needs them. Avoid empty abstractions and catch-all utility files.

## Project conventions

- **Routes own navigation screens.** Keep route files in `src/app/`; do not create a parallel `screens/` tree.
- **Components follow reuse and ownership.** Put broadly shared UI in `components/ui/shared/`, domain-owned UI in `components/ui/<domain>/`, and one-off UI beside its route.
- **Services own API calls.** Use the centralized `api` client and group real endpoint operations by domain.
- **TanStack Query owns remote-data lifecycle.** Do not copy the same API cache into Context or local state without a specific reason.
- **Forms own input state.** Use React Hook Form and validate at the form boundary. Keep schemas focused on rules the app actually uses.
- **Utilities stay focused.** Add helpers when a concrete use case defines their behavior and owner.
- **Keep the base lean.** Do not add hypothetical endpoints, authentication flows, global stores, or generic helpers before a product requirement calls for them.

## CI and local checks

The workflow in `.github/workflows/quality.yml` runs on pull requests and pushes to `main`. It uses Node 24, installs dependencies with `npm ci`, creates `.env` from `.env.example`, and runs `npm run ci`.

Run the same checks locally before opening a pull request:

```bash
npm run ci
```

The command runs Expo Doctor, TypeScript, ESLint, Prettier checks for `src/`, and Android/iOS plus web production exports. The exports catch bundling issues but do not compile native projects or produce installable binaries. This repository currently has no automated test script and CI does not run device, simulator, ADB, or container integration tests.

Other useful commands are `npm start`, `npm run start:tunnel`, `npm run web`, `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run export:check`. Android builds and the phone are driven by `npm run android:*`; `npm run android:help` lists them.

## Dev Container

The Dev Container is an optional, reproducible development environment based on Node 24. Open the repository in VS Code and choose **Dev Containers: Reopen in Container**; container creation installs dependencies and creates `.env` from `.env.example` only when it does not already exist. The project workspace is mounted into the container, while `node_modules` uses a container volume.

The image includes Java 17, the Android SDK Command-line Tools and Platform-Tools, so Android builds run inside the container; the SDK packages they need go into an `android_sdk` volume, downloaded on the first build. Expo Go can connect through `npm run start:tunnel`. With Android SDK Platform-Tools on the host, `npm run dev` in the container reaches a phone plugged into the host by USB on Linux, Windows and macOS, without exposing it to the network. See [Android development](docs/development/android.md).

VS Code can forward the host's Git credentials into its Dev Container session. Configure Git authentication on the host rather than copying private keys into the image. The environment is defined in `.devcontainer/` and can also be started through Docker Compose without VS Code; build the image first with `docker build -t mercado-mobile-devcontainer .devcontainer`, which VS Code otherwise does through `initializeCommand` (it also starts the host's ADB server).

## Contributing and adapting the template

1. Replace the starter Home and Settings content with the app's actual routes.
2. Set the app name, slug, and scheme in `app.json`, and update the package name.
3. Configure `EXPO_PUBLIC_API_URL` for the API reachable from the app runtime.
4. Add domain services, query hooks, components, contexts, and validation only when their behavior and ownership are clear.
5. Keep user-facing strings and project documentation in English, and run `npm run ci` before opening a pull request.
6. Verify behavior on a device or simulator when a change depends on native platform behavior; CI exports are not device tests.

Keep the shared base small and let the app's real contracts shape what comes next.
