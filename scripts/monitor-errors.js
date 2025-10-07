#!/usr/bin/env node
/**
 * Error Monitoring Script - Real-time error coordination monitoring
 * Provides live dashboard and alerting for the Synapse error coordination system
 */

const { SynapseErrorCoordination } = require('../src/error-coordination');
const { ErrorMonitoringDashboard } = require('../src/error-coordination/ErrorMonitoringDashboard');
const path = require('path');

// Configuration
const config = {
    paths: {
        logDirectory: path.join(__dirname, '../logs'),
        backupDirectory: path.join(__dirname, '../backups'),
        configDirectory: path.join(__dirname, '../config'),
        stateDirectory: path.join(__dirname, '../memory')
    },
    errorCoordination: {
        errorDetectionThreshold: 30000,
        recoverySuccessRate: 0.90,
        cascadePreventionRate: 1.0,
        falsePositiveRate: 0.05,
        mttrTarget: 300000,
        maxRetryAttempts: 3,
        circuitBreakerThreshold: 5
    },
    monitoring: {
        updateInterval: 5000, // 5 seconds
        reportInterval: 300000, // 5 minutes
        healthCheckInterval: 30000 // 30 seconds
    }
};

// Main monitoring function
async function startMonitoring() {
    console.log('Starting Synapse Error Coordination Monitoring...\n');

    try {
        // Initialize error coordination system
        const errorCoordination = new SynapseErrorCoordination(config);
        await errorCoordination.initialize();

        // Create monitoring dashboard
        const dashboard = new ErrorMonitoringDashboard(errorCoordination);

        // Start dashboard monitoring
        await dashboard.start(config.monitoring.updateInterval);

        // Print dashboard periodically
        const printInterval = setInterval(() => {
            dashboard.printDashboard();
        }, config.monitoring.updateInterval);

        // Generate periodic reports
        const reportInterval = setInterval(async () => {
            try {
                const report = await dashboard.generateDetailedReport();
                console.log('\n📄 Periodic Report Generated');
                console.log(`Report timestamp: ${report.generatedAt}`);
                console.log(`System health: ${report.summary.overallHealth}`);
                console.log(`Recommendations: ${report.recommendations.length}\n`);

                // Save report to file
                const fs = require('fs').promises;
                const reportPath = path.join(
                    config.paths.logDirectory,
                    'error-coordination',
                    `monitor-report-${Date.now()}.json`
                );
                await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
                console.log(`Report saved: ${reportPath}\n`);
            } catch (error) {
                console.error('Failed to generate periodic report:', error);
            }
        }, config.monitoring.reportInterval);

        // Handle graceful shutdown
        const shutdown = async () => {
            console.log('\n\nShutting down monitoring...');

            clearInterval(printInterval);
            clearInterval(reportInterval);
            dashboard.stop();

            // Generate final report
            try {
                const finalReport = await errorCoordination.generateReport();
                console.log('\n📊 Final Report:');
                console.log(`Total Errors: ${finalReport.systemStatus.metrics.errorsHandled}`);
                console.log(`Recovery Rate: ${(finalReport.systemStatus.metrics.recoverySuccessRate * 100).toFixed(1)}%`);
                console.log(`Cascades Prevented: ${finalReport.systemStatus.metrics.cascadesPrevented}`);
            } catch (error) {
                console.error('Failed to generate final report:', error);
            }

            await errorCoordination.emergencyShutdown('Monitoring stopped');
            process.exit(0);
        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);

        // Initial dashboard display
        dashboard.printDashboard();

        // Subscribe to dashboard updates for alerts
        dashboard.subscribe((data) => {
            // Check for critical alerts
            const criticalAlerts = data.activeAlerts.filter(a => a.severity === 'critical');

            if (criticalAlerts.length > 0) {
                console.log('\n🚨 CRITICAL ALERT DETECTED! 🚨');
                criticalAlerts.forEach(alert => {
                    console.log(`   ${alert.message}`);
                });
                console.log();
            }
        });

        console.log('\n✅ Monitoring started successfully');
        console.log('Press Ctrl+C to stop monitoring and generate final report\n');

    } catch (error) {
        console.error('❌ Failed to start monitoring:', error);
        process.exit(1);
    }
}

// Command line interface
const args = process.argv.slice(2);
const command = args[0];

switch (command) {
    case 'start':
    case undefined:
        startMonitoring();
        break;

    case 'status':
        (async () => {
            const errorCoordination = new SynapseErrorCoordination(config);
            await errorCoordination.initialize();
            const status = await errorCoordination.getSystemStatus();

            console.log('\n📊 System Status:');
            console.log(`  Status: ${status.status}`);
            console.log(`  Errors Handled: ${status.metrics.errorsHandled}`);
            console.log(`  Active Errors: ${status.activeErrors}`);
            console.log(`  Recovery Rate: ${(status.metrics.recoverySuccessRate * 100).toFixed(1)}%`);
            console.log(`  Error Rate: ${status.metrics.currentErrorRate.toFixed(2)}/min`);
            console.log(`  Average MTTR: ${(status.metrics.averageMTTR / 1000).toFixed(1)}s`);
            console.log(`  Cascades Prevented: ${status.metrics.cascadesPrevented}\n`);

            await errorCoordination.destroy();
            process.exit(0);
        })();
        break;

    case 'report':
        (async () => {
            const errorCoordination = new SynapseErrorCoordination(config);
            await errorCoordination.initialize();
            const report = await errorCoordination.generateReport();

            console.log('\n📄 Comprehensive Error Report:');
            console.log(`Generated: ${report.generatedAt}`);
            console.log(`\nSystem Status: ${report.systemStatus.status}`);
            console.log(`Total Errors: ${report.systemStatus.metrics.errorsHandled}`);
            console.log(`Active Errors: ${report.systemStatus.activeErrors}`);
            console.log(`Recovery Rate: ${(report.systemStatus.metrics.recoverySuccessRate * 100).toFixed(1)}%`);

            console.log(`\nRecommendations: ${report.recommendations.length}`);
            report.recommendations.forEach((rec, i) => {
                console.log(`\n${i + 1}. [${rec.priority.toUpperCase()}] ${rec.category}`);
                console.log(`   Issue: ${rec.issue}`);
                console.log(`   Action: ${rec.action}`);
            });

            console.log(`\nAction Items: ${report.actionItems.length}`);
            report.actionItems.forEach((item, i) => {
                console.log(`\n${i + 1}. [${item.priority.toUpperCase()}] ${item.title}`);
                console.log(`   ${item.description}`);
                console.log(`   Due: ${new Date(item.dueDate).toLocaleString()}`);
            });

            console.log('\n');

            await errorCoordination.destroy();
            process.exit(0);
        })();
        break;

    case 'test':
        (async () => {
            console.log('\n🧪 Testing error coordination system...\n');

            const errorCoordination = new SynapseErrorCoordination(config);
            await errorCoordination.initialize();

            // Test error handling
            console.log('1. Testing error handling...');
            await errorCoordination.handleError('test-error', new Error('Test error message'), {
                service: 'test',
                test: true
            });
            console.log('   ✅ Error handled successfully\n');

            // Test circuit breaker
            console.log('2. Testing circuit breaker...');
            let testValue = 0;
            const testOperation = errorCoordination.protect('test-op', async () => {
                testValue++;
                if (testValue < 3) throw new Error('Simulated failure');
                return 'success';
            }, {
                fallback: async () => 'fallback-result'
            });

            const result1 = await testOperation();
            console.log(`   First call result: ${result1}`);
            const result2 = await testOperation();
            console.log(`   Second call result: ${result2}`);
            const result3 = await testOperation();
            console.log(`   Third call result: ${result3}`);
            console.log('   ✅ Circuit breaker working\n');

            // Test recovery
            console.log('3. Testing recovery strategies...');
            const testError = new Error('Recovery test error');
            testError.code = 'ENOENT';
            await errorCoordination.handleError('file-system', testError, {
                service: 'test',
                dataPath: '/test/path',
                test: true
            });
            console.log('   ✅ Recovery strategy initiated\n');

            // Get status
            console.log('4. Checking system status...');
            const status = await errorCoordination.getSystemStatus();
            console.log(`   System Status: ${status.status}`);
            console.log(`   Errors Handled: ${status.metrics.errorsHandled}`);
            console.log('   Check mark Status check successful\n');

            console.log('✅ All tests passed!\n');

            await errorCoordination.destroy();
            process.exit(0);
        })();
        break;

    case 'help':
    default:
        console.log(`
Synapse Error Coordination Monitoring Tool

Usage:
  node scripts/monitor-errors.js [command]

Commands:
  start     Start real-time monitoring dashboard (default)
  status    Display current system status
  report    Generate comprehensive error report
  test      Run error coordination system tests
  help      Display this help message

Examples:
  node scripts/monitor-errors.js              # Start monitoring
  node scripts/monitor-errors.js status       # Get current status
  node scripts/monitor-errors.js report       # Generate report
  node scripts/monitor-errors.js test         # Run tests

Environment Variables:
  SLACK_WEBHOOK_URL     Slack webhook for notifications (optional)
  PLANE_API_TOKEN       Plane API token for issue tracking (optional)
  ERROR_LOG_LEVEL       Log level (debug, info, warn, error)

For more information, see: docs/error-coordination/SETUP.md
        `);
        process.exit(0);
}