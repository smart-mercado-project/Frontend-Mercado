# Android development

How to run the app on a phone plugged in with a USB cable, build it and debug it, on a computer
with the Android SDK or inside the Dev Container. Every command here is an `npm run` script backed by
`scripts/android.mjs`; run `npm run android:help` for the list.

## Run modes

| Mode | Start with | Native modules (label reading) | Use it for |
| --- | --- | --- | --- |
| Expo Go | `npm start` or `npm run start:tunnel` | No | Screens, cart, barcode scanning; nothing to build or install |
| Web | `npm run web` | No, and no camera | Layout in the browser |
| Development build | `npm run dev` | Yes | Everything, including label reading |

Expo Go cannot load native code the app adds itself, such as on-device text recognition. The app
detects that and hides those features, so Expo Go and the web stay fully usable without them.

A development build is the app compiled in debug mode with `expo-dev-client`. It loads JavaScript
from Metro like Expo Go does, with Fast Refresh and the debugger, and has to be rebuilt only when a
native dependency changes.

## Run on a phone: `npm run dev`

Turn on USB debugging on the phone, plug it in, and run:

```bash
npm run dev
```

The same command works on Linux, Windows and macOS, on the computer or inside the Dev Container. It:

1. finds the phone over the cable (accept the "Allow USB debugging?" prompt the first time);
2. builds the development build for the phone's architecture and installs it, but only when the app
   is not on the phone yet or its native side changed since the last build (it compares an
   [Expo fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/)); JavaScript changes
   reach the phone through Metro without a build;
3. lets the phone reach Metro through the cable (`adb reverse`);
4. reads `EXPO_PUBLIC_API_URL` and clears Metro's cache when it changed since the last run;
5. starts Metro in the foreground and opens the app on the phone.

The first build takes several minutes; later runs start in seconds. Press `j` in the Metro terminal
to open the React Native DevTools, and Ctrl+C to stop.

### The API URL

The app calls the URL in `EXPO_PUBLIC_API_URL` (from the environment, or `.env`) exactly as written:
a backend on this computer through its local network address (`http://192.168.0.10:18080`), a
deployed one (`https://….onrender.com`), or any other. Nothing rewrites it, and nothing calls a
route on it: `npm run dev` only checks that something accepts a TCP connection at its host and port,
and warns if not, since the phone may reach what the computer cannot.

- The phone must reach that address itself: for a backend on this computer, the phone and the
  computer must be on the same network, and the computer's firewall must allow the port.
- Plain `http` works only in the development build; a release APK needs `https`.
- `EXPO_PUBLIC_*` values are inlined when Metro bundles; `npm run dev` clears the cache by itself when
  the URL changes. If you run Metro another way, restart it with `--clear`.

With the Backend-Mercado stack running on this computer (`./api all up`, API on port 18080):

```bash
EXPO_PUBLIC_API_URL=http://<this computer's LAN IP>:18080 npm run dev
```

## What to install

| Where you run `npm run dev` | Needs on the computer |
| --- | --- |
| Inside the Dev Container | Docker, and Android SDK Platform-Tools (`adb`) on `PATH` |
| On the computer itself | Node, Android SDK Platform-Tools, Java 17 and the Android SDK (`ANDROID_HOME`), for example from Android Studio |

On Windows, also install your phone maker's USB driver, or the Google USB Driver, so `adb devices`
lists the phone.

## The Dev Container

The image carries Java 17 (React Native's Gradle setup), the Android SDK Command-line Tools 22.0 and
Platform-Tools, with the SDK licenses already accepted. It does not carry the platform, build tools
or NDK: they take several GB and live in volumes instead, so rebuilding the image does not download
them again. `npm run dev` downloads what is missing before the first build.

| Volume | Path in the container | Holds |
| --- | --- | --- |
| `android_sdk` | `/opt/android-sdk` | SDK packages; seeded from the image the first time it is used |
| `gradle_cache` | `/home/node/.gradle` | Gradle caches and wrappers |
| `node_modules` | `/workspace/node_modules` | npm dependencies |

```bash
npm run android:doctor   # what is installed and what is missing
npm run android:sdk      # download the platform, build tools and NDK React Native declares
```

`android:sdk` reads the versions from the installed React Native
(`node_modules/react-native/gradle/libs.versions.toml`), so an Expo upgrade brings its own versions
without changing the script.

Because the `android_sdk` volume is seeded only once, a newer Platform-Tools in the image does not
reach an existing volume. To start over, stop the container and remove the volume (it is named after
the Compose project, for example `frontend-mercado_devcontainer_android_sdk`):

```bash
docker volume ls | grep android_sdk
docker volume rm <name>
```

A Gradle build needs about 4 GB of free memory. If the build stops with "Gradle daemon disappeared"
or the container is killed, give Docker more memory or close other heavy programs.

Compose publishes Metro on `127.0.0.1:8081` of the computer. If that port is taken, set `METRO_PORT`
on the computer before opening the container; `npm run dev` points the phone at it by itself.

## How the container reaches the phone

**Why it works this way.** Whoever can reach an ADB server controls every phone attached to it: they
can open a shell, install apps and read files. The phone stays attached to the computer, whose ADB
server owns the USB connection and listens only on `127.0.0.1:5037`. The container does not touch
USB; its `adb` is a client of that server. When the Dev Container opens, it runs
`adb start-server` on the computer (`initializeCommand`), and `scripts/android.mjs` finds the server
by itself, trying in order:

| Computer | Docker | The container connects to | Who else can connect |
| --- | --- | --- | --- |
| Windows, macOS | Docker Desktop | `host.docker.internal:5037`, which Docker Desktop forwards to the computer's loopback | Programs on this computer; not the local network |
| Linux | Docker Engine | `host.docker.internal:5038`, served by the `adb-bridge` Compose service | Containers on this computer; not the local network |

The `adb-bridge` service (`.devcontainer/adb/bridge.mjs`) runs with the host's network, listens only
on the `docker0` gateway, closes connections that do not come from a Docker network, and forwards the
rest to `127.0.0.1:5037`. On Docker Desktop it finds no `docker0` and exits, since nothing needs
bridging there. Set `ADB_SERVER_SOCKET` to override the search.

Never do any of these, because each one exposes the phone to the network or the computer to the
container:

- start the ADB server with `adb -a` (listen on every interface), or make anything listen on
  `0.0.0.0` for it;
- pass `/dev/bus/usb` into the container or run it privileged;
- debug over Wi-Fi with `adb tcpip`.

On Windows with Docker Engine inside WSL2 instead of Docker Desktop, attach the phone to WSL2 with
[usbipd-win](https://github.com/dorssel/usbipd-win) (`usbipd bind` and `usbipd attach --wsl`) and
follow the Linux setup inside WSL2.

## Other commands

```bash
npm run android:run                      # debug build, install, Metro, every time
npm run android:build                    # debug APK (needs Metro to run)
npm run android:build -- --release       # self-contained APK
npm run android:flash                    # install the newest APK; or pass a path
npm run start:dev                        # serve JavaScript to an installed development build
npm run android:reverse -- 18080         # let the phone reach port 18080 of the computer as localhost
npm run android:logs                     # follow the app's JavaScript and crash logs
```

Gradle properties go after `--`, for example a single architecture for a faster build:
`npm run android:build -- -PreactNativeArchitectures=arm64-v8a`. With more than one phone attached,
choose one with `ANDROID_SERIAL=<serial>`.

## Development build and release APK

The GitHub Actions workflow **Release APK** (`.github/workflows/apk.yml`) builds either variant:

- `release`: the APK testers install, published as the latest release.
- `dev`: the development build, published as a prerelease (`apk-dev-<run>`) that does not replace
  the latest release.

Tick **prerelease** to publish a `release` build for a test without making it the latest release.

The release build does not run R8 (`plugins/withoutReleaseMinify.js`): with it, ML Kit lost what it
reaches through reflection and the camera stopped reading barcodes, only in the release and without
an error.

The development build is its own app (`app.config.ts` with `APP_VARIANT=development`): package
`com.smartmercado.app.dev`, name "Mercadô (dev)" and scheme `mercado-dev`. It installs next to the
release app (`com.smartmercado.app`) instead of replacing it. `npm run dev`, `npm run android:build`
and `npm run android:run` build the development variant; `npm run android:build -- --release` builds
the release one. `android:logs` follows the development build;
`APP_VARIANT=release npm run android:logs` follows the release app.

## Troubleshooting

`npm run android:doctor` checks each piece and says what to do:

| Message | Cause | Fix |
| --- | --- | --- |
| `The ADB server on this computer is not running` | Platform-Tools missing on the computer, or `adb` not on `PATH` when the container opened | Install Platform-Tools, add `adb` to `PATH`, reopen the container |
| `Java 17: found none` or another version | No JDK 17 on `PATH` | Use the Dev Container, or point `JAVA_HOME` at a JDK 17 |
| `ANDROID_HOME: not set` | No Android SDK | Use the Dev Container, or install the SDK and export `ANDROID_HOME` |
| `MISS Platform / Build tools / NDK` | SDK packages not downloaded yet | `npm run android:sdk` |
| `different versions` | The container's `adb` and the computer's server differ | Update Platform-Tools on the computer or in the image |
| `Device: unauthorized` | The phone has not trusted this computer | Accept the USB debugging prompt on the phone |
| `Device: none attached` | No phone, USB debugging off, or (Windows) no USB driver | Plug it in, turn on USB debugging, install the driver |
| `nothing answers at <host>:<port>` | The API is down, or this computer cannot reach it | Start the backend, or check the address; the app still uses the URL as written |
| The app shows a red screen about Metro | Metro stopped, or the cable was unplugged | Run `npm run dev` again |
