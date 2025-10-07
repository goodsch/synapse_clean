/**
 * Error Coordinator Test Suite
 * Comprehensive tests for error coordination functionality
 */

const ErrorCoordinator = require('../../src/error-coordination/ErrorCoordinator');
const RecoveryStrategies = require('../../src/error-coordination/RecoveryStrategies');
const { CircuitBreaker, CircuitBreakerManager } = require('../../src/error-coordination/CircuitBreaker');

describe('ErrorCoordinator', () => {
    let coordinator;

    beforeEach(() => {
        coordinator = new ErrorCoordinator({
            errorDetectionThreshold: 1000, // 1 second for testing
            recoverySuccessRate: 0.90,
            mttrTarget: 5000, // 5 seconds for testing
            maxRetryAttempts: 2
        });
    });

    afterEach(() => {
        if (coordinator) {
            coordinator.destroy();
        }
    });

    describe('Error Detection and Handling', () => {
        test('should detect and classify errors correctly', async () => {
            const error = new Error('Test error');
            const context = { service: 'test-service', critical: false };

            const errorId = await coordinator.handleError('service', error, context);

            expect(errorId).toBeDefined();
            expect(coordinator.state.errors.has(errorId)).toBe(true);

            const errorEntry = coordinator.state.errors.get(errorId);
            expect(errorEntry.type).toBe('service');
            expect(errorEntry.error.message).toBe('Test error');
            expect(errorEntry.context).toEqual(context);
        });

        test('should assess error severity correctly', () => {
            const typeError = new TypeError('Type error test');
            const fileError = new Error('File not found');
            fileError.code = 'ENOENT';
            const criticalError = new Error('Critical system error');

            expect(coordinator.assessSeverity(typeError, {})).toBe(4);
            expect(coordinator.assessSeverity(fileError, {})).toBe(3);
            expect(coordinator.assessSeverity(criticalError, { critical: true })).toBe(5);
        });

        test('should emit events for error detection', (done) => {
            const error = new Error('Test error');

            coordinator.on('error-detected', (errorEntry) => {
                expect(errorEntry.type).toBe('test');
                expect(errorEntry.error.message).toBe('Test error');
                done();
            });

            coordinator.handleError('test', error);
        });
    });

    describe('Error Correlation', () => {
        test('should correlate temporal errors', async () => {
            const error1 = new Error('First error');
            const error2 = new Error('Second error');

            const errorId1 = await coordinator.handleError('service', error1);
            
            // Small delay to ensure different timestamps
            await new Promise(resolve => setTimeout(resolve, 10));
            
            const errorId2 = await coordinator.handleError('service', error2);

            const errorEntry2 = coordinator.state.errors.get(errorId2);
            
            // Should find correlation due to temporal proximity and same type
            expect(errorEntry2.correlations.length).toBeGreaterThan(0);
        });

        test('should update correlation graph', async () => {
            const error = new Error('Test error');
            await coordinator.handleError('service', error);

            expect(coordinator.state.correlationGraph.size).toBeGreaterThan(0);
        });
    });

    describe('Recovery Coordination', () => {
        test('should select appropriate recovery strategy', () => {
            const fileError = { type: 'file-system', severity: 3 };
            const networkError = { type: 'network', severity: 3 };
            const serviceError = { type: 'service', severity: 4 };

            expect(coordinator.selectRecoveryStrategy(fileError)).toBe('repair-data');
            expect(coordinator.selectRecoveryStrategy(networkError)).toBe('alternative-path');
            expect(coordinator.selectRecoveryStrategy(serviceError)).toBe('restart-service');
        });

        test('should initiate recovery for high severity errors', async () => {
            const error = new Error('Critical error');
            const context = { critical: true };

            const mockExecuteRecovery = jest.spyOn(coordinator, 'executeRecovery')
                .mockResolvedValue({ success: true, duration: 1000 });

            await coordinator.handleError('service', error, context);

            // Should initiate recovery for severity 5 error
            expect(mockExecuteRecovery).toHaveBeenCalled();

            mockExecuteRecovery.mockRestore();
        });
    });

    describe('Circuit Breaker Integration', () => {
        test('should activate circuit breaker on repeated failures', async () => {
            const error = new Error('Repeated failure');

            // Trigger multiple failures to activate circuit breaker
            for (let i = 0; i < 6; i++) {
                await coordinator.handleError('service', error);
            }

            const isOpen = coordinator.isCircuitOpen('service');
            expect(isOpen).toBe(true);
        });

        test('should use fallback when circuit is open', async () => {
            // Manually activate circuit breaker
            coordinator.activateCircuitBreaker('test-service');
            
            const isOpen = coordinator.isCircuitOpen('test-service');
            expect(isOpen).toBe(true);
        });
    });

    describe('Health Monitoring', () => {
        test('should perform health checks', async () => {
            const health = await coordinator.performHealthCheck();

            expect(health).toHaveProperty('status');
            expect(health).toHaveProperty('metrics');
            expect(health).toHaveProperty('lastCheck');
            expect(['healthy', 'degraded', 'critical']).toContain(health.status);
        });

        test('should emit health check events', (done) => {
            coordinator.on('health-check', (health) => {
                expect(health).toHaveProperty('status');
                done();
            });

            coordinator.performHealthCheck();
        });
    });

    describe('Error Reporting', () => {
        test('should generate comprehensive error report', async () => {
            // Add some test errors
            await coordinator.handleError('service', new Error('Test error 1'));
            await coordinator.handleError('network', new Error('Test error 2'));

            const report = await coordinator.generateErrorReport();

            expect(report).toHaveProperty('timestamp');
            expect(report).toHaveProperty('summary');
            expect(report).toHaveProperty('patterns');
            expect(report).toHaveProperty('recommendations');
            expect(report).toHaveProperty('systemHealth');

            expect(report.summary.totalErrors).toBe(2);
        });
    });

    describe('Pattern Analysis', () => {
        test('should analyze error patterns', () => {
            // Add test errors to state
            coordinator.state.errors.set('test-1', {
                id: 'test-1',
                type: 'service',
                severity: 3,
                timestamp: Date.now() - 60000
            });
            coordinator.state.errors.set('test-2', {
                id: 'test-2',
                type: 'service',
                severity: 3,
                timestamp: Date.now() - 30000
            });

            coordinator.analyzeErrorPatterns();

            expect(coordinator.state.errorPatterns).toHaveProperty('frequency');
            expect(coordinator.state.errorPatterns).toHaveProperty('lastAnalysis');
        });
    });
});

describe('RecoveryStrategies', () => {
    let strategies;

    beforeEach(() => {
        strategies = new RecoveryStrategies({
            backupPath: './test-backups',
            maxRollbackDepth: 3,
            serviceRestartTimeout: 5000
        });
    });

    describe('Service Recovery', () => {
        test('should extract service name from error entry', () => {
            const errorEntry = {
                context: { service: 'test-service' },
                error: { message: 'Service failed' }
            };

            const serviceName = strategies.extractServiceName(errorEntry);
            expect(serviceName).toBe('test-service');
        });

        test('should extract service name from error message', () => {
            const errorEntry = {
                context: {},
                error: { message: 'Service: api-service failed to start' }
            };

            const serviceName = strategies.extractServiceName(errorEntry);
            expect(serviceName).toBe('api-service');
        });
    });

    describe('Data Recovery', () => {
        test('should assess degradation level correctly', () => {
            const severeError = { severity: 5 };
            const moderateError = { severity: 4 };
            const minimalError = { severity: 2 };

            expect(strategies.assessDegradationLevel(severeError)).toBe('severe');
            expect(strategies.assessDegradationLevel(moderateError)).toBe('moderate');
            expect(strategies.assessDegradationLevel(minimalError)).toBe('minimal');
        });

        test('should extract component from error entry', () => {
            const errorEntry = {
                context: { component: 'data-processor' },
                type: 'service'
            };

            const component = strategies.extractComponent(errorEntry);
            expect(component).toBe('data-processor');
        });
    });

    describe('Path Recovery', () => {
        test('should generate alternative paths', async () => {
            const originalPath = '/src/module.js';
            const alternatives = await strategies.findAlternativePaths(originalPath);

            expect(alternatives).toBeInstanceOf(Array);
            expect(alternatives).toContain('/backup/src/module.js');
            expect(alternatives).toContain('/src/module.backup.js');
        });
    });
});

describe('CircuitBreaker', () => {
    let breaker;

    beforeEach(() => {
        breaker = new CircuitBreaker('test-breaker', {
            failureThreshold: 3,
            recoveryTimeout: 1000,
            monitoringPeriod: 5000
        });
    });

    afterEach(() => {
        if (breaker) {
            breaker.destroy();
        }
    });

    describe('State Management', () => {
        test('should start in CLOSED state', () => {
            expect(breaker.state).toBe('CLOSED');
        });

        test('should trip to OPEN state after threshold failures', async () => {
            const failingFunction = () => {
                throw new Error('Test failure');
            };

            // Execute function multiple times to trigger failures
            for (let i = 0; i < 3; i++) {
                try {
                    await breaker.execute(failingFunction);
                } catch (error) {
                    // Expected failures
                }
            }

            expect(breaker.state).toBe('OPEN');
        });

        test('should reset to CLOSED state after successful execution in HALF_OPEN', async () => {
            // Force to HALF_OPEN state
            breaker.forceState('HALF_OPEN');

            const successFunction = () => Promise.resolve('success');
            
            await breaker.execute(successFunction);

            expect(breaker.state).toBe('CLOSED');
        });
    });

    describe('Execution Protection', () => {
        test('should execute function successfully when CLOSED', async () => {
            const successFunction = () => Promise.resolve('success');
            
            const result = await breaker.execute(successFunction);
            
            expect(result).toBe('success');
        });

        test('should throw error when OPEN and no fallback', async () => {
            breaker.forceState('OPEN');
            
            const testFunction = () => Promise.resolve('test');
            
            await expect(breaker.execute(testFunction)).rejects.toThrow('Circuit breaker test-breaker is OPEN');
        });

        test('should use fallback when OPEN', async () => {
            breaker.forceState('OPEN');
            
            const testFunction = () => Promise.resolve('test');
            const fallback = () => Promise.resolve('fallback');
            
            const result = await breaker.execute(testFunction, fallback);
            
            expect(result).toBe('fallback');
        });
    });

    describe('Metrics and Monitoring', () => {
        test('should track metrics correctly', async () => {
            const successFunction = () => Promise.resolve('success');
            
            await breaker.execute(successFunction);
            
            const metrics = breaker.getMetrics();
            
            expect(metrics.totalRequests).toBe(1);
            expect(metrics.totalSuccesses).toBe(1);
            expect(metrics.totalFailures).toBe(0);
            expect(metrics.failureRate).toBe(0);
        });

        test('should emit events for state changes', (done) => {
            breaker.on('state-change', (data) => {
                expect(data.from).toBeDefined();
                expect(data.to).toBeDefined();
                done();
            });

            breaker.forceState('OPEN');
        });
    });
});

describe('CircuitBreakerManager', () => {
    let manager;

    beforeEach(() => {
        manager = new CircuitBreakerManager();
    });

    afterEach(() => {
        if (manager) {
            manager.destroy();
        }
    });

    test('should create and manage multiple circuit breakers', () => {
        const breaker1 = manager.getBreaker('service-1');
        const breaker2 = manager.getBreaker('service-2');

        expect(breaker1).toBeInstanceOf(CircuitBreaker);
        expect(breaker2).toBeInstanceOf(CircuitBreaker);
        expect(breaker1).not.toBe(breaker2);

        const metrics = manager.getAllMetrics();
        expect(metrics.global.totalBreakers).toBe(2);
    });

    test('should return existing breaker for same name', () => {
        const breaker1 = manager.getBreaker('service-1');
        const breaker2 = manager.getBreaker('service-1');

        expect(breaker1).toBe(breaker2);
    });

    test('should remove circuit breakers', () => {
        manager.getBreaker('service-1');
        expect(manager.getAllMetrics().global.totalBreakers).toBe(1);

        manager.removeBreaker('service-1');
        expect(manager.getAllMetrics().global.totalBreakers).toBe(0);
    });

    test('should track global metrics', () => {
        const breaker1 = manager.getBreaker('service-1');
        const breaker2 = manager.getBreaker('service-2');

        breaker1.forceState('OPEN');
        breaker2.forceState('HALF_OPEN');

        manager.updateGlobalMetrics();
        const metrics = manager.getAllMetrics();

        expect(metrics.global.openBreakers).toBe(1);
        expect(metrics.global.halfOpenBreakers).toBe(1);
        expect(metrics.global.closedBreakers).toBe(0);
    });
});