/**
 * What differs on Windows when the scripts run on the host: the Gradle
 * wrapper is a .bat file, and npx and .bat files run only through a shell.
 */
export function gradleWrapper(platform = process.platform) {
  return platform === 'win32' ? 'gradlew.bat' : './gradlew';
}

export function needsShell(platform = process.platform) {
  return platform === 'win32';
}

/** The development build opened on the phone, pointed at Metro through the cable. */
export function devClientLink(scheme, metroPort = 8081) {
  const url = encodeURIComponent(`http://localhost:${metroPort}`);

  return `${scheme}://expo-development-client/?url=${url}`;
}
