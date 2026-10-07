/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
  ],
  setupFiles: ['<rootDir>/jest.setup.js'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/app/**',
    '!src/dev/**',
    '!**/*.d.ts',
  ],
  // Threshold aplicado só às áreas já cobertas por testes nesta rodada.
  // À medida que novos componentes/telas ganharem testes, adicione o
  // caminho correspondente aqui (ou volte a usar um threshold "global"
  // único quando a cobertura do projeto como um todo estiver mais madura).
  coverageThreshold: {
    './src/utils/**/*.ts': {
      statements: 90,
      branches: 85,
      functions: 90,
      lines: 90,
    },
    './src/services/http/api.ts': {
      statements: 85,
      branches: 75,
      functions: 100,
      lines: 85,
    },
    './src/components/ui/shared/BudgetProgress.tsx': {
      statements: 95,
      branches: 85,
      functions: 95,
      lines: 95,
    },
  },
};
