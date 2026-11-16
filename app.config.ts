import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json holds the app's configuration. With APP_VARIANT=development this
 * turns it into the development build: another package, name and scheme, so it
 * installs next to the release app instead of replacing it on the phone.
 * See docs/development/android.md.
 */
/**
 * AdMob needs the app id at build time, and the real one may not sit in the
 * repository: it arrives from the environment of the release build. Google's
 * public sample id is the default, so a build from source serves test ads
 * instead of someone else's inventory.
 */
const ADMOB_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

export default ({ config }: ConfigContext): ExpoConfig => {
  const app = config as ExpoConfig;
  const withAds: ExpoConfig = {
    ...app,
    plugins: [
      ...(app.plugins ?? []),
      [
        'react-native-google-mobile-ads',
        {
          androidAppId: process.env.ADMOB_ANDROID_APP_ID ?? ADMOB_TEST_APP_ID,
          iosAppId: process.env.ADMOB_IOS_APP_ID ?? ADMOB_TEST_APP_ID,
        },
      ],
    ],
  };

  if (process.env.APP_VARIANT !== 'development') return withAds;

  return {
    ...withAds,
    name: 'Mercadô (dev)',
    scheme: 'mercado-dev',
    android: { ...app.android, package: 'com.smartmercado.app.dev' },
  };
};
