/**
 * Jest Setup for Node.js Tests
 * Configuration for API, integration, and performance tests
 */

// Increase EventEmitter max listeners for tests
process.setMaxListeners(20);

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8080';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '5432';
process.env.DB_NAME = process.env.DB_NAME || 'synapse_test';
process.env.DB_USER = process.env.DB_USER || 'postgres';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || '';
process.env.NEO4J_URI = process.env.NEO4J_URI || 'bolt://localhost:7687';
process.env.REDIS_HOST = process.env.REDIS_HOST || 'localhost';
process.env.REDIS_PORT = process.env.REDIS_PORT || '6379';
process.env.QDRANT_HOST = process.env.QDRANT_HOST || 'localhost';
process.env.QDRANT_PORT = process.env.QDRANT_PORT || '6333';

// Store original handlers
const originalHandlers = {
  unhandledRejection: process.listeners('unhandledRejection').slice(),
  uncaughtException: process.listeners('uncaughtException').slice()
};

// Clean up event listeners after each test
afterEach(() => {
  // Remove all unhandledRejection handlers added during test
  const rejectionHandlers = process.listeners('unhandledRejection');
  rejectionHandlers.forEach(handler => {
    if (!originalHandlers.unhandledRejection.includes(handler)) {
      process.removeListener('unhandledRejection', handler);
    }
  });

  // Remove all uncaughtException handlers added during test
  const exceptionHandlers = process.listeners('uncaughtException');
  exceptionHandlers.forEach(handler => {
    if (!originalHandlers.uncaughtException.includes(handler)) {
      process.removeListener('uncaughtException', handler);
    }
  });
});

// Global test timeout for integration tests
jest.setTimeout(30000);

// Mock external services if not available
global.mockExternalServices = () => {
  // Will be called by tests that don't have services running
};
