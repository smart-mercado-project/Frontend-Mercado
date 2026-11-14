// onnxruntime-react-native ships a unimodule.json and no react-native.config.js, so
// Expo's autolinking takes it for an Expo module and leaves OnnxruntimePackage out
// of the React Native package list: the native library is built but the module is
// never registered. Declaring Android here makes it link as a React Native module.
module.exports = {
  dependencies: {
    'onnxruntime-react-native': {
      platforms: {
        android: {},
      },
    },
  },
};
