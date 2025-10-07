/**
 * Jest Test Setup
 * Global configuration and cleanup for all tests
 */

// Increase EventEmitter max listeners for tests
process.setMaxListeners(20);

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

// Global test timeout
jest.setTimeout(10000);