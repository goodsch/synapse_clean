const path = require('path');

module.exports = {
  testEnvironment: 'jsdom',
  // Only scan these specific directories for tests
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  rootDir: path.resolve(__dirname),
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/**/node_modules/**',
    '!src/**/examples/**',
    '!src/**/reference/**',
    '!src/**/*.stories.{js,jsx}',
    '!src/**/index.js'
  ],
  testMatch: [
    '**/__tests__/**/*.{js,jsx,ts,tsx}',
    '**/?(*.)+(spec|test).{js,jsx,ts,tsx}'
  ],
  testEnvironmentOptions: {
    customExportConditions: ['node', 'node-addons'],
  },
  projects: [
    {
      displayName: 'node',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/tests/api/**/*.test.js',
        '<rootDir>/tests/performance/**/*.test.js',
        '<rootDir>/tests/integration/**/*.test.js',
        '<rootDir>/tests/websocket/**/*.test.js',
        '<rootDir>/tests/monitoring/**/*.test.js',
        '<rootDir>/tests/error-coordination/**/*.test.js',
        '<rootDir>/tests/webhook/**/*.test.js',
        '<rootDir>/tests/*.test.js',
        '<rootDir>/src/api/tests/**/*.test.js',
        '<rootDir>/src/cortex/api/tests/**/*.test.js'
      ],
      setupFilesAfterEnv: ['<rootDir>/tests/setup-node.js']
    },
    {
      displayName: 'jsdom',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/tests/unit/**/*.test.js',
        '<rootDir>/tests/accessibility/**/*.test.js',
        '<rootDir>/tests/security/**/*.test.js',
        '<rootDir>/src/ui/**/*.test.js',
        '<rootDir>/src/neurogarden/**/*.test.js'
      ],
      setupFilesAfterEnv: ['<rootDir>/tests/setup.js', '<rootDir>/jest.setup.js'],
      transform: {
        '^.+\\.js$': 'babel-jest',
        '^.+\\.vue$': '@vue/vue3-jest'
      }
    }
  ],
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/**/node_modules/**',
    '!src/**/examples/**',
    '!src/**/reference/**',
    '!src/**/*.stories.{js,jsx}',
    '!src/**/index.js'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coverageThreshold: {
    global: {
      statements: 80,
      branches: 75,
      functions: 80,
      lines: 80
    },
    './src/ui/components/': {
      statements: 85,
      branches: 80,
      functions: 85,
      lines: 85
    },
    './src/api/': {
      statements: 90,
      branches: 85,
      functions: 90,
      lines: 90
    }
  },
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|svg)$': '<rootDir>/tests/mocks/fileMock.js',
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@neurogarden/(.*)$': '<rootDir>/src/neurogarden/src/$1'
  },
  // These patterns prevent Jest from scanning problematic directories
  modulePathIgnorePatterns: [
    '<rootDir>/worktrees',
    '<rootDir>/reference',
    '<rootDir>/examples',
    '<rootDir>/node_modules',
    '<rootDir>/.git',
    '<rootDir>/dist',
    '<rootDir>/build'
  ],
  testPathIgnorePatterns: [
    '/worktrees/',
    '/reference/',
    '/examples/',
    '/node_modules/',
    '/.git/',
    '/tests/e2e/'  // E2E tests run with Playwright
  ],
  watchPathIgnorePatterns: [
    '<rootDir>/worktrees',
    '<rootDir>/reference',
    '<rootDir>/examples',
    '<rootDir>/node_modules',
    '<rootDir>/.git'
  ],
  // Tell Jest's haste-map to ignore these directories
  haste: {
    forceNodeFilesystemAPI: true,
  },
  testTimeout: 10000,
  transform: {
    '^.+\\.js$': 'babel-jest',
    '^.+\\.vue$': '@vue/vue3-jest'
  },
  globals: {
    'ts-jest': {
      isolatedModules: true
    }
  },
  maxWorkers: '50%',  // Use half of available CPU cores
  bail: false,  // Continue running tests after first failure
  verbose: true
};
