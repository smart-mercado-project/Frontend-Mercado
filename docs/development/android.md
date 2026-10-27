# Android development

How to build the app, install it on a phone, and debug it, on a host with the Android SDK or inside
the Dev Container. Every command here is an `npm run` script backed by `scripts/android.mjs`; run
`npm run android:help` for the list.

## Run modes

| Mode | Start with | Native modules (label reading) | Use it for |
| --- | --- | --- | --- |
| Expo Go | `npm start` or `npm run start:tunnel` | No | Screens, cart, barcode scanning; nothing to build or install |
| Web | `npm run web` | No, and no camera | Layout in the browser |
| Development build | `npm run android:run`, or install once and then `npm run start:dev` | Yes | Everything, including label reading |

Expo Go cannot load native code the app adds itself, such as on-device text recognition. The app
detects that and hides those features, so Expo Go and the web stay fully usable without them.

A development build is the app compiled in debug mode with `expo-dev-client`. It loads JavaScript
from Metro like Expo Go does, with Fast Refresh and the debugger, and has to be rebuilt only when a
native dependency changes. `npm start` keeps opening Expo Go (`--go`); `npm run start:dev` serves a
development build (`--dev-client`).

## The Dev Container

The image carries Java 17 (React Native's Gradle setup), the Android SDK Command-line Tools 22.0 and
Platform-Tools, with the SDK licenses already accepted. It does not carry the platform, build tools
or NDK: they take several GB and live in volumes instead, so rebuilding the image does not download
them again.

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

## The ADB bridge

**Why it exists.** Whoever can reach an ADB server controls every phone attached to it: they can
open a shell, install apps and read files. The ADB server on your computer listens only on
`127.0.0.1:5037`, so nothing else can reach it. The container cannot reach that loopback address
either, so `.devcontainer/adb/bridge.py` opens one more port, 5038, only where containers can
reach it. The container's `adb` talks to it through `ADB_SERVER_SOCKET=tcp:host.docker.internal:5038`.

| Host | Docker | The bridge listens on | Who can connect |
| --- | --- | --- | --- |
| Linux | Docker Engine | The `docker0` gateway address, port 5038 | Containers on this machine (connections from outside Docker networks are closed) and the host itself; not the local network |
| Windows | Docker Desktop | `127.0.0.1:5038` | Programs on this computer, and containers through Docker Desktop's `host.docker.internal`; not the local network |
| Windows | Docker Engine inside WSL2 | The `docker0` gateway inside WSL2, as on Linux | As on Linux |

Never do any of these, because each one exposes the phone to the network or the host to the
container:

- start the ADB server with `adb -a` or make anything listen on `0.0.0.0` (the bridge refuses);
- pass `/dev/bus/usb` into the container or run it privileged.

### Setup on Linux

1. Install Android SDK Platform-Tools (`adb`) and Python 3 on the host.
2. Turn on USB debugging on the phone and plug it in.
3. On the host, run `.devcontainer/adb/start-bridge.sh` and keep it open.
4. In the container, run `npm run android:doctor`. Accept the "Allow USB debugging?" prompt on the
   phone the first time.

### Setup on Windows with Docker Desktop

1. Install Android SDK Platform-Tools and add the folder with `adb.exe` to `PATH`; install Python 3.
2. Install your phone maker's USB driver, or the Google USB Driver.
3. Turn on USB debugging on the phone and plug it in.
4. Double-click `.devcontainer\adb\start-bridge.cmd` and keep the window open.
5. In the container, run `npm run android:doctor`.

If the container still cannot reach the bridge, use Wi-Fi debugging (below).

### Setup on Windows with Docker inside WSL2

1. Attach the phone to WSL2 with [usbipd-win](https://github.com/dorssel/usbipd-win):
   `usbipd list`, then `usbipd bind --busid <id>` and `usbipd attach --wsl --busid <id>`.
2. Inside WSL2, follow the Linux steps.

### Wi-Fi debugging, without the bridge

Phones with Android 11 or later can pair over Wi-Fi. The container then runs its own ADB server and
talks to the phone directly, and nothing on the host is exposed:

```bash
env -u ADB_SERVER_SOCKET adb pair <phone-ip>:<pairing-port>     # code from Developer options
env -u ADB_SERVER_SOCKET adb connect <phone-ip>:<port>
```

Prefix every `adb` and `npm run android:*` command with `env -u ADB_SERVER_SOCKET` while you work this
way.

## Build, install, run

```bash
npm run android:run                      # debug build, install, Metro, JavaScript logs here
npm run android:build                    # debug APK (needs Metro to run)
npm run android:build -- --release       # self-contained APK
npm run android:flash                    # install the newest APK; or pass a path
npm run start:dev                        # serve JavaScript to an installed development build
npm run android:reverse                  # let a USB phone reach Metro on the host
npm run android:reverse -- 18080         # let it reach a local backend on port 18080
npm run android:logs                     # follow the app's JavaScript and crash logs
npm run android:pull-labels              # copy readings saved for the label evaluation set
```

`android:run` is the equivalent of `flutter run`: it compiles the debug app, installs it over ADB,
starts Metro and shows the JavaScript logs in the terminal. Press `j` there to open the React
Native DevTools.

Gradle properties go after `--`, for example a single architecture for a faster build:
`npm run android:build -- -PreactNativeArchitectures=arm64-v8a`.

Inside the Dev Container, Compose publishes Metro on a host port between 8080 and 8099. If it is not
8081, tell `android:reverse` which one: `METRO_HOST_PORT=<port> npm run android:reverse`.

### Against a local backend

With the Backend-Mercado stack running on this machine (`./api all up`, API on port 18080), point a
debug or development build at it:

```bash
npm run android:reverse -- 18080
EXPO_PUBLIC_API_URL=http://localhost:18080 npm run start:dev -- --clear
```

Only debug builds accept plain HTTP; a release APK cannot reach a local backend. `EXPO_PUBLIC_*`
values are inlined when Metro bundles, so changing one needs a restart with `--clear`.

## Development build and release APK

The GitHub Actions workflow **Release APK** (`.github/workflows/apk.yml`) builds either variant:

- `release`: the APK testers install, published as the latest release.
- `dev`: the development build, published as a prerelease (`apk-dev-<run>`) that does not replace
  the latest release.

The development build is its own app (`app.config.ts` with `APP_VARIANT=development`): package
`com.smartmercado.app.dev`, name "Mercadô (dev)" and scheme `mercado-dev`. It installs next to the
release app (`com.smartmercado.app`) instead of replacing it. `npm run android:build` and
`npm run android:run` build the development variant; `npm run android:build -- --release` builds
the release one. `android:logs` and `android:pull-labels` target the development build;
`APP_VARIANT=release npm run android:logs` follows the release app (readings are saved only by the
development build).

## Troubleshooting

`npm run android:doctor` checks each piece and says what to do:

| Message | Cause | Fix |
| --- | --- | --- |
| `Java 17: found none` or another version | No JDK 17 on `PATH` | Use the Dev Container, or point `JAVA_HOME` at a JDK 17 |
| `ANDROID_HOME: not set` | No Android SDK | Use the Dev Container, or install the SDK and export `ANDROID_HOME` |
| `MISS Platform / Build tools / NDK` | SDK packages not downloaded yet | `npm run android:sdk` |
| `Nothing answers at tcp:host.docker.internal:5038` | The ADB bridge is not running | Start it on the host (see above) and keep it open |
| `different versions` | The container's `adb` and the host's server differ | Update Platform-Tools on the host or in the image |
| `Device: unauthorized` | The phone has not trusted this computer | Accept the USB debugging prompt on the phone |
| `Device: none attached` | No phone, or USB debugging is off | Plug it in and turn on USB debugging |
