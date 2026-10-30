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
  moduleNameMapper: {
    ...expoPreset.moduleNameMapper,
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@assets/(.*)$': '<rootDir>/assets/$1',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/dev/**'],
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
};
