const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Load .svg files as React components instead of raster assets.
config.transformer.babelTransformerPath =
  require.resolve('react-native-svg-transformer/expo');
config.resolver.assetExts = config.resolver.assetExts.filter(
  (ext) => ext !== 'svg',
);
config.resolver.sourceExts = [...config.resolver.sourceExts, 'svg'];

// The AdMob SDK is native only: bundling it for web fails on its native view
// components. Nothing on web reaches it at runtime, so the web bundle gets an
// empty stand-in instead.
const adsStub = require.resolve('./src/services/ads/adsModule.web.ts');
const defaultResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'react-native-google-mobile-ads') {
    return { filePath: adsStub, type: 'sourceFile' };
  }

  return (defaultResolve ?? context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};

module.exports = config;
