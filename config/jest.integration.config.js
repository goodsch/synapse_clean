/**
 * Jest Configuration for Search-Graph Integration Tests
 *
 * Optimized configuration for running integration, accessibility,
 * and performance tests for SYNAP-57 & SYNAP-58 integration.
 */

const baseConfig = require('./jest.config');

module.exports = {
  ...baseConfig,

  // Test match patterns
  testMatch: [
    '**/tests/integration/**/*.test.js',
    '**/tests/accessibility/**/*.test.js',
    '**/tests/performance/**/*.test.js'
  ],

  // Test environment
  testEnvironment: 'jsdom',
  testEnvironmentOptions: {
    url: 'http://localhost:5173',
    resources: 'usable',
    runScripts: 'dangerously'
  },

  // Setup files
  setupFilesAfterEnv: [
    '<rootDir>/tests/setup.js',
    '<rootDir>/tests/integration/setup-integration.js'
  ],

  // Coverage configuration
  collectCoverageFrom: [
    'src/neurogarden/src/**/*.{js,vue}',
    'src/neurogarden/src/stores/search.js',
    'src/neurogarden/src/stores/knowledgeGraph.{js,ts}',
    'src/neurogarden/src/views/SearchView.vue',
    'src/neurogarden/src/views/KnowledgeGraphView.vue',
    'src/neurogarden/src/components/Search/**/*.vue',
    'src/neurogarden/src/components/KnowledgeGraph/**/*.vue',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/*.stories.{js,ts}',
    '!**/*.spec.{js,ts}'
  ],

  coverageThresholds: {
    global: {
      statements: 90,
      branches: 85,
      functions: 90,
      lines: 90
    },
    './src/neurogarden/src/stores/': {
      statements: 95,
      branches: 90,
      functions: 95,
      lines: 95
    },
    './src/neurogarden/src/views/': {
      statements: 92,
      branches: 88,
      functions: 92,
      lines: 92
    }
  },

  // Module name mapper
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    '^@/(.*)$': '<rootDir>/src/neurogarden/src/$1',
    '^@stores/(.*)$': '<rootDir>/src/neurogarden/src/stores/$1',
    '^@components/(.*)$': '<rootDir>/src/neurogarden/src/components/$1',
    '^@views/(.*)$': '<rootDir>/src/neurogarden/src/views/$1',
    '^@services/(.*)$': '<rootDir>/src/neurogarden/src/services/$1'
  },

  // Transform configuration
  transform: {
    ...baseConfig.transform,
    '^.+\\.vue$': '@vue/vue3-jest',
    '^.+\\.(js|jsx)$': 'babel-jest',
    '^.+\\.(ts|tsx)$': 'ts-jest'
  },

  // Module file extensions
  moduleFileExtensions: ['js', 'jsx', 'ts', 'tsx', 'vue', 'json'],

  // Global setup
  globalSetup: '<rootDir>/tests/integration/global-setup.js',
  globalTeardown: '<rootDir>/tests/integration/global-teardown.js',

  // Test timeout (increased for integration tests)
  testTimeout: 30000,

  // Reporters
  reporters: [
    'default',
    [
      'jest-junit',
      {
        outputDirectory: './test-results',
        outputName: 'integration-test-results.xml',
        classNameTemplate: '{classname}',
        titleTemplate: '{title}',
        ancestorSeparator: ' › ',
        usePathForSuiteName: true
      }
    ],
    [
      'jest-html-reporter',
      {
        pageTitle: 'Search-Graph Integration Test Report',
        outputPath: './test-results/integration-report.html',
        includeFailureMsg: true,
        includeConsoleLog: true,
        theme: 'darkTheme',
        dateFormat: 'yyyy-mm-dd HH:MM:ss'
      }
    ]
  ],

  // Max workers (optimized for CI)
  maxWorkers: process.env.CI ? 2 : '50%',

  // Bail on first failure (optional, for faster feedback)
  bail: process.env.CI ? false : 1,

  // Verbose output
  verbose: true,

  // Cache directory
  cacheDirectory: '<rootDir>/.jest-cache',

  // Clear mocks between tests
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,

  // Error handling
  errorOnDeprecated: true,

  // Notify on completion (local dev only)
  notify: !process.env.CI,
  notifyMode: 'failure-change',

  // Performance monitoring
  slowTestThreshold: 5,

  // Custom test sequencer (run performance tests last)
  testSequencer: '<rootDir>/tests/integration/test-sequencer.js'
};
