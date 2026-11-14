const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['.expo/*', 'dist/*']),
  expoConfig,
  {
    // Importing the recognition library is safe without its native module, but
    // calling it is not, so one file decides whether it may be called. See
    // docs/capture/label-reading.md.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/services/device/**', 'src/dev/**', 'jest.setup.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@react-native-ml-kit/text-recognition',
              message:
                'Use src/services/device/textRecognition.ts, which checks that this build can read text.',
            },
            {
              name: 'onnxruntime-react-native',
              message:
                'Use src/services/device/produceRecognizer.ts, which checks that this build can run the model.',
            },
          ],
        },
      ],
    },
  },
]);
