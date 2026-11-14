const expoPreset = require('jest-expo/jest-preset');

/** @type {import('jest').Config} */
module.exports = {
  ...expoPreset,
  setupFiles: [
    ...(expoPreset.setupFiles ?? []),
    '<rootDir>/jest.env.js',
    '<rootDir>/jest.setup.js',
  ],
  transform: {
    // Jest matches these in insertion order, and the preset's asset patterns
    // also cover .svg. This entry has to come first, or an icon resolves to an
    // asset object instead of the component the app imports.
    '\\.svg$': '<rootDir>/svgTransformer.js',
    ...expoPreset.transform,
  },
  // @noble/hashes ships ES modules only, which Jest has to compile like the
  // React Native packages the preset already lets through.
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.startsWith('/node_modules/(?!(')
      ? pattern.replace('/node_modules/(?!(', '/node_modules/(?!(@noble|')
      : pattern,
  ),
  moduleNameMapper: {
    ...expoPreset.moduleNameMapper,
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@assets/(.*)$': '<rootDir>/assets/$1',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/dev/**'],
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
};
