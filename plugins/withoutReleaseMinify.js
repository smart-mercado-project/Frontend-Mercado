const { withGradleProperties } = require('expo/config-plugins');

/**
 * Turns R8 off for the release build. R8 shrinks and renames the Java code,
 * and ML Kit reaches parts of itself through reflection and native code that
 * R8 cannot see: with it on, the release camera opened but never read a
 * barcode, with no crash and no log. Most of the APK is native libraries and
 * ML Kit models that R8 does not touch, so the few megabytes it saves are not
 * worth breakage that only shows up in the release. android/ is regenerated
 * on every prebuild, so the setting lives here.
 */
const KEY = 'android.enableMinifyInReleaseBuilds';

module.exports = function withoutReleaseMinify(config) {
  return withGradleProperties(config, (modConfig) => {
    modConfig.modResults = modConfig.modResults.filter(
      (item) => !(item.type === 'property' && item.key === KEY),
    );
    modConfig.modResults.push({ type: 'property', key: KEY, value: 'false' });

    return modConfig;
  });
};
