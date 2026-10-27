import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json holds the app's configuration. With APP_VARIANT=development this
 * turns it into the development build: another package, name and scheme, so it
 * installs next to the release app instead of replacing it on the phone.
 * See docs/development/android.md.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const app = config as ExpoConfig;

  if (process.env.APP_VARIANT !== 'development') return app;

  return {
    ...app,
    name: 'Mercadô (dev)',
    scheme: 'mercado-dev',
    android: { ...app.android, package: 'com.smartmercado.app.dev' },
  };
};
