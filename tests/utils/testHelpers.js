/**
 * Test helper utilities for Synapse tests
 * Provides common testing utilities across all test suites
 */

/**
 * Wait for a condition to be true
 */
async function waitFor(condition, options = {}) {
  const {
    timeout = 5000,
    interval = 100,
    message = 'Condition not met within timeout'
  } = options;

  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return true;
    }
    await sleep(interval);
  }

  throw new Error(message);
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a deferred promise
 */
function createDeferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Retry an async function with exponential backoff
 */
async function retry(fn, options = {}) {
  const {
    maxAttempts = 3,
    initialDelay = 100,
    maxDelay = 5000,
    factor = 2
  } = options;

  let lastError;
  let delay = initialDelay;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        await sleep(Math.min(delay, maxDelay));
        delay *= factor;
      }
    }
  }

  throw lastError;
}

/**
 * Measure execution time of a function
 */
async function measureTime(fn) {
  const startTime = performance.now();
  const result = await fn();
  const duration = performance.now() - startTime;
  return { result, duration };
}

/**
 * Create a spy that tracks calls
 */
function createSpy() {
  const calls = [];
  const spy = (...args) => {
    calls.push(args);
    return spy.returnValue;
  };
  spy.calls = calls;
  spy.returnValue = undefined;
  spy.callCount = () => calls.length;
  spy.calledWith = (...expectedArgs) => {
    return calls.some(args =>
      args.length === expectedArgs.length &&
      args.every((arg, i) => arg === expectedArgs[i])
    );
  };
  return spy;
}

/**
 * Deep clone an object
 */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Compare objects for deep equality
 */
function deepEqual(obj1, obj2) {
  return JSON.stringify(obj1) === JSON.stringify(obj2);
}

/**
 * Generate a random ID
 */
function randomId(prefix = 'test') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create a mock file object
 */
function createMockFile(name, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  blob.name = name;
  blob.lastModified = Date.now();
  return blob;
}

/**
 * Wait for element to be visible (for component tests)
 */
async function waitForElement(getElement, options = {}) {
  const { timeout = 3000, interval = 50 } = options;
  return waitFor(
    async () => {
      const element = getElement();
      return element && element.offsetParent !== null;
    },
    { timeout, interval, message: 'Element not visible within timeout' }
  );
}

/**
 * Simulate user typing
 */
async function simulateTyping(input, text, options = {}) {
  const { delay = 10 } = options;
  for (const char of text) {
    input.value += char;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(delay);
  }
}

/**
 * Get memory usage
 */
function getMemoryUsage() {
  if (typeof process !== 'undefined' && process.memoryUsage) {
    const usage = process.memoryUsage();
    return {
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      rss: usage.rss
    };
  }
  return null;
}

/**
 * Monitor memory for a function execution
 */
async function monitorMemory(fn) {
  const before = getMemoryUsage();
  const result = await fn();
  const after = getMemoryUsage();

  return {
    result,
    memoryDelta: after ? {
      heapUsed: after.heapUsed - before.heapUsed,
      heapTotal: after.heapTotal - before.heapTotal,
      external: after.external - before.external,
      rss: after.rss - before.rss
    } : null
  };
}

/**
 * Create a timeout promise
 */
function timeout(ms, message = 'Operation timed out') {
  return new Promise((_, reject) =>
    setTimeout(() => reject(new Error(message)), ms)
  );
}

/**
 * Race a promise against a timeout
 */
function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    timeout(ms, message)
  ]);
}

/**
 * Batch multiple promises and return results
 */
async function batchPromises(promises, batchSize = 5) {
  const results = [];
  for (let i = 0; i < promises.length; i += batchSize) {
    const batch = promises.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch);
    results.push(...batchResults);
  }
  return results;
}

/**
 * Create a mock logger
 */
function createMockLogger() {
  return {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  };
}

/**
 * Suppress console output during tests
 */
function suppressConsole() {
  const original = {
    log: console.log,
    warn: console.warn,
    error: console.error
  };

  console.log = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();

  return () => {
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  };
}

module.exports = {
  waitFor,
  sleep,
  createDeferred,
  retry,
  measureTime,
  createSpy,
  deepClone,
  deepEqual,
  randomId,
  createMockFile,
  waitForElement,
  simulateTyping,
  getMemoryUsage,
  monitorMemory,
  timeout,
  withTimeout,
  batchPromises,
  createMockLogger,
  suppressConsole
};