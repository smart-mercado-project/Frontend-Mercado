FROM mcr.microsoft.com/devcontainers/javascript-node:24-bookworm

ARG PLATFORM_TOOLS_VERSION=37.0.1
ARG PLATFORM_TOOLS_SHA256=d230f13842f60f782a8645f9c813f8f845bf36089ea7289f28c48f17979313f1
# Android SDK Command-line Tools 22.0: the last release whose sdkmanager still
# installs packages and writes licenses; 23.0 turns it into a front for the new
# Android CLI that reports missing packages and still exits 0.
ARG CMDLINE_TOOLS_BUILD=15859902
ARG CMDLINE_TOOLS_SHA256=4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        unzip \
        openjdk-17-jdk-headless \
        libasound2 \
        libatk-bridge2.0-0 \
        libatk1.0-0 \
        libatspi2.0-0 \
        libcairo2 \
        libcups2 \
        libdrm2 \
        libgbm1 \
        libgtk-3-0 \
        libnspr4 \
        libnss3 \
        libpango-1.0-0 \
        libx11-xcb1 \
        libxcb-dri3-0 \
        libxcomposite1 \
        libxdamage1 \
        libxfixes3 \
        libxkbcommon0 \
        libxrandr2 \
        libxss1 \
    && rm -rf /var/lib/apt/lists/* \
    && ln -s "/usr/lib/jvm/java-17-openjdk-$(dpkg --print-architecture)" /usr/lib/jvm/java-17

# The JDK's directory is named after the architecture; the link keeps one path.
ENV JAVA_HOME=/usr/lib/jvm/java-17
ENV ANDROID_HOME=/opt/android-sdk
ENV PATH="${ANDROID_HOME}/cmdline-tools/latest/bin:${ANDROID_HOME}/platform-tools:${PATH}"

# Login shells reset PATH, so /etc/profile.d repeats these for them.
# Only the small tools and the accepted licenses live in the image. Platforms,
# build tools and the NDK (several GB) go into the android_sdk volume on
# demand, through `npm run android:sdk` or Gradle's first build. See
# docs/development/android.md.
RUN mkdir -p "${ANDROID_HOME}/cmdline-tools" \
    && curl -fsSL "https://dl.google.com/android/repository/platform-tools_r${PLATFORM_TOOLS_VERSION}-linux.zip" -o /tmp/platform-tools.zip \
    && echo "${PLATFORM_TOOLS_SHA256}  /tmp/platform-tools.zip" | sha256sum -c - \
    && unzip -q /tmp/platform-tools.zip -d "${ANDROID_HOME}" \
    && curl -fsSL "https://dl.google.com/android/repository/commandlinetools-linux-${CMDLINE_TOOLS_BUILD}_latest.zip" -o /tmp/cmdline-tools.zip \
    && echo "${CMDLINE_TOOLS_SHA256}  /tmp/cmdline-tools.zip" | sha256sum -c - \
    && unzip -q /tmp/cmdline-tools.zip -d /tmp/cmdline-tools \
    && mv /tmp/cmdline-tools/cmdline-tools "${ANDROID_HOME}/cmdline-tools/latest" \
    && rm -rf /tmp/platform-tools.zip /tmp/cmdline-tools.zip /tmp/cmdline-tools \
    && (yes | sdkmanager --licenses > /dev/null 2>&1 || true) \
    && test -f "${ANDROID_HOME}/licenses/android-sdk-license" \
    && printf 'export JAVA_HOME=%s\nexport ANDROID_HOME=%s\nexport PATH="%s/cmdline-tools/latest/bin:%s/platform-tools:$PATH"\n' \
        "${JAVA_HOME}" "${ANDROID_HOME}" "${ANDROID_HOME}" "${ANDROID_HOME}" > /etc/profile.d/android-sdk.sh \
    && mkdir -p /workspace/node_modules /home/node/.gradle \
    && chown -R node:node /workspace /home/node/.gradle "${ANDROID_HOME}"

USER node
