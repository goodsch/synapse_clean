/**
 * Integration Test Setup
 *
 * Common setup for search-graph integration tests.
 * Configures mocks, test utilities, and environment.
 */

import { config } from '@vue/test-utils';
import { vi } from '@jest/globals';
import 'jest-axe/extend-expect';

// Setup Vue Test Utils global config
config.global.mocks = {
  $route: {
    path: '/',
    query: {},
    params: {},
    meta: {}
  },
  $router: {
    push: vi.fn(),
    replace: vi.fn(),
    go: vi.fn(),
    back: vi.fn(),
    forward: vi.fn()
  }
};

// Mock window.matchMedia for responsive tests
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  }))
});

// Mock IntersectionObserver for lazy loading tests
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  takeRecords() { return []; }
  unobserve() {}
};

// Mock ResizeObserver for responsive tests
global.ResizeObserver = class ResizeObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};

// Mock localStorage
const localStorageMock = (() => {
  let store = {};

  return {
    getItem: (key) => store[key] || null,
    setItem: (key, value) => {
      store[key] = value.toString();
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    }
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock sessionStorage
Object.defineProperty(window, 'sessionStorage', {
  value: localStorageMock
});

// Mock performance.memory for memory tests
if (!performance.memory) {
  Object.defineProperty(performance, 'memory', {
    value: {
      usedJSHeapSize: 1000000,
      totalJSHeapSize: 2000000,
      jsHeapSizeLimit: 4000000
    },
    writable: true
  });
}

// Mock requestAnimationFrame
global.requestAnimationFrame = (cb) => {
  return setTimeout(cb, 0);
};

global.cancelAnimationFrame = (id) => {
  clearTimeout(id);
};

// Setup fake timers utility
global.useFakeTimers = () => {
  vi.useFakeTimers();
};

global.useRealTimers = () => {
  vi.useRealTimers();
};

// Cleanup after each test
afterEach(() => {
  // Clear all mocks
  vi.clearAllMocks();

  // Clear localStorage/sessionStorage
  localStorage.clear();
  sessionStorage.clear();

  // Restore real timers if fake timers were used
  if (vi.isFakeTimers()) {
    vi.useRealTimers();
  }
});

// Global error handler
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    // Suppress Vue warnings in tests
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Not implemented: HTMLFormElement.prototype.submit')
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});

// Export test utilities
export const flushPromises = () => {
  return new Promise(resolve => setImmediate(resolve));
};

export const wait = (ms) => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

export const waitForNextTick = () => {
  return new Promise(resolve => process.nextTick(resolve));
};

// Performance testing utilities
export const measurePerformance = async (fn, label = 'Operation') => {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();
  const duration = end - start;

  console.log(`${label}: ${duration.toFixed(2)}ms`);

  return { result, duration };
};

// Memory testing utilities
export const measureMemory = (fn) => {
  if (!performance.memory) {
    console.warn('Memory API not available');
    return { initialMemory: 0, finalMemory: 0, memoryUsed: 0 };
  }

  const initialMemory = performance.memory.usedJSHeapSize;
  fn();
  const finalMemory = performance.memory.usedJSHeapSize;
  const memoryUsed = finalMemory - initialMemory;

  return { initialMemory, finalMemory, memoryUsed };
};

console.log('✅ Integration test environment configured');
