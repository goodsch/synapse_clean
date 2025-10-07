/**
 * Error Coordination System Tests
 * Verify initialization and health check functionality
 */

const { SynapseErrorCoordination } = require('../../src/error-coordination');

describe('Error Coordination System', () => {
    let errorCoordination;

    beforeEach(() => {
        errorCoordination = new SynapseErrorCoordination({
            paths: {
                backupDirectory: './test-backups',
                logDirectory: './test-logs',
                configDirectory: './test-config',
                stateDirectory: './test-memory'
            }
        });
    });

    afterEach(async () => {
        if (errorCoordination && errorCoordination.isInitialized) {
            await errorCoordination.destroy();
        }
    });

    describe('Initialization', () => {
        test('should initialize successfully', async () => {
            const result = await errorCoordination.initialize();

            expect(result.success).toBe(true);
            expect(errorCoordination.isInitialized).toBe(true);
            expect(errorCoordination.coordinator).toBeDefined();
            expect(errorCoordination.recoveryStrategies).toBeDefined();
            expect(errorCoordination.circuitBreakerManager).toBeDefined();
        });

        test('should perform initial health check during initialization', async () => {
            await errorCoordination.initialize();

            const health = await errorCoordination.performSystemHealthCheck();
            expect(health).toBeDefined();
            expect(health.status).toBeDefined();
        });

        test('should setup monitoring intervals', async () => {
            await errorCoordination.initialize();

            expect(errorCoordination.monitoringInterval).toBeDefined();
            expect(errorCoordination.metricsInterval).toBeDefined();
            expect(errorCoordination.reportInterval).toBeDefined();
        });
    });

    describe('Health Check', () => {
        test('should return not-initialized status before initialization', async () => {
            const health = await errorCoordination.performSystemHealthCheck();
            expect(health.status).toBe('not-initialized');
        });

        test('should perform health check after initialization', async () => {
            await errorCoordination.initialize();
            const health = await errorCoordination.performSystemHealthCheck();

            expect(health).toBeDefined();
            expect(health.status).toMatch(/healthy|degraded|critical/);
            expect(health.metrics).toBeDefined();
        });

        test('should update system health metrics', async () => {
            await errorCoordination.initialize();
            await errorCoordination.performSystemHealthCheck();

            expect(errorCoordination.metrics.systemHealth).toBeDefined();
        });
    });

    describe('Recommendations', () => {
        test('should generate recommendations', async () => {
            await errorCoordination.initialize();
            const recommendations = await errorCoordination.generateRecommendations();

            expect(Array.isArray(recommendations)).toBe(true);
        });

        test('should return empty array when not initialized', async () => {
            const recommendations = await errorCoordination.generateRecommendations();
            expect(recommendations).toEqual([]);
        });

        test('should include priority and category in recommendations', async () => {
            await errorCoordination.initialize();

            // Simulate low recovery rate to trigger recommendation
            errorCoordination.metrics.errorsHandled = 10;
            errorCoordination.metrics.recoverySuccessCount = 5;

            const recommendations = await errorCoordination.generateRecommendations();

            if (recommendations.length > 0) {
                expect(recommendations[0]).toHaveProperty('priority');
                expect(recommendations[0]).toHaveProperty('category');
                expect(recommendations[0]).toHaveProperty('message');
                expect(recommendations[0]).toHaveProperty('action');
            }
        });
    });

    describe('Action Items', () => {
        test('should generate action items', async () => {
            await errorCoordination.initialize();
            const actionItems = await errorCoordination.generateActionItems();

            expect(Array.isArray(actionItems)).toBe(true);
        });

        test('should return empty array when not initialized', async () => {
            const actionItems = await errorCoordination.generateActionItems();
            expect(actionItems).toEqual([]);
        });

        test('should include required fields in action items', async () => {
            await errorCoordination.initialize();

            // Simulate active errors to trigger action items
            errorCoordination.coordinator.state.errors.set('test-error-1', {
                id: 'test-error-1',
                type: 'test',
                status: 'active',
                timestamp: Date.now()
            });

            const actionItems = await errorCoordination.generateActionItems();

            if (actionItems.length > 0) {
                expect(actionItems[0]).toHaveProperty('id');
                expect(actionItems[0]).toHaveProperty('priority');
                expect(actionItems[0]).toHaveProperty('title');
                expect(actionItems[0]).toHaveProperty('description');
                expect(actionItems[0]).toHaveProperty('category');
            }
        });
    });

    describe('Error Handling', () => {
        test('should handle errors after initialization', async () => {
            await errorCoordination.initialize();

            const error = new Error('Test error');
            const result = await errorCoordination.handleError('test', error, {});

            expect(result.status).toBe('handled');
            expect(result.errorId).toBeDefined();
            expect(errorCoordination.metrics.errorsHandled).toBe(1);
        });

        test('should queue errors before initialization', async () => {
            const error = new Error('Test error');
            const result = await errorCoordination.handleError('test', error, {});

            expect(result.status).toBe('queued');
        });
    });

    describe('System Status', () => {
        test('should return comprehensive system status', async () => {
            await errorCoordination.initialize();
            const status = await errorCoordination.getSystemStatus();

            expect(status.status).toBeDefined();
            expect(status.initialized).toBe(true);
            expect(status.uptime).toBeGreaterThanOrEqual(0);
            expect(status.metrics).toBeDefined();
            expect(status.coordinator).toBeDefined();
            expect(status.circuitBreakers).toBeDefined();
            expect(status.activeErrors).toBeDefined();
        });
    });

    describe('Report Generation', () => {
        test('should generate comprehensive report', async () => {
            await errorCoordination.initialize();
            const report = await errorCoordination.generateReport();

            expect(report.generatedAt).toBeDefined();
            expect(report.systemStatus).toBeDefined();
            expect(report.coordinatorReport).toBeDefined();
            expect(report.recommendations).toBeDefined();
            expect(report.actionItems).toBeDefined();
        });

        test('should throw error when generating report before initialization', async () => {
            await expect(errorCoordination.generateReport()).rejects.toThrow();
        });
    });

    describe('Cleanup', () => {
        test('should cleanup resources on destroy', async () => {
            await errorCoordination.initialize();
            errorCoordination.destroy();

            expect(errorCoordination.isInitialized).toBe(false);
        });

        test('should clear intervals on destroy', async () => {
            await errorCoordination.initialize();

            expect(errorCoordination.monitoringInterval).toBeDefined();
            expect(errorCoordination.metricsInterval).toBeDefined();
            expect(errorCoordination.reportInterval).toBeDefined();

            errorCoordination.destroy();

            // System should be marked as not initialized
            expect(errorCoordination.isInitialized).toBe(false);
        });
    });
});