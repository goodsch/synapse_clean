/**
 * ErrorDashboard - Real-time error monitoring and visualization
 * Provides web-based dashboard for error coordination system monitoring
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

class ErrorDashboard {
    constructor(errorCoordination, config = {}) {
        this.errorCoordination = errorCoordination;
        this.config = {
            port: config.port || 8081,
            updateInterval: config.updateInterval || 5000,
            maxHistoryPoints: config.maxHistoryPoints || 100,
            ...config
        };

        this.app = express();
        this.server = http.createServer(this.app);
        this.io = socketIo(this.server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });

        this.metrics = {
            history: [],
            realTime: {},
            alerts: []
        };

        this.isRunning = false;
        this.setupRoutes();
        this.setupSocketHandlers();
    }

    /**
     * Start the dashboard server
     */
    async start() {
        if (this.isRunning) {
            console.log('Error Dashboard already running');
            return;
        }

        try {
            await new Promise((resolve, reject) => {
                this.server.listen(this.config.port, (error) => {
                    if (error) reject(error);
                    else resolve();
                });
            });

            this.isRunning = true;
            
            // Start real-time updates
            this.startRealTimeUpdates();
            
            console.log(`Error Dashboard started on http://localhost:${this.config.port}`);
            
        } catch (error) {
            console.error('Failed to start Error Dashboard:', error);
            throw error;
        }
    }

    /**
     * Stop the dashboard server
     */
    async stop() {
        if (!this.isRunning) return;

        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }

        await new Promise((resolve) => {
            this.server.close(resolve);
        });

        this.isRunning = false;
        console.log('Error Dashboard stopped');
    }

    /**
     * Setup Express routes
     */
    setupRoutes() {
        // Serve static dashboard files
        this.app.use(express.static(path.join(__dirname, 'dashboard-static')));

        // API endpoints
        this.app.get('/api/status', async (req, res) => {
            try {
                const status = await this.errorCoordination.getSystemStatus();
                res.json(status);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        this.app.get('/api/metrics', async (req, res) => {
            try {
                const metrics = this.getDetailedMetrics();
                res.json(metrics);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        this.app.get('/api/report', async (req, res) => {
            try {
                const report = await this.errorCoordination.generateReport();
                res.json(report);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        this.app.get('/api/circuit-breakers', async (req, res) => {
            try {
                const breakers = this.errorCoordination.circuitBreakerManager.getAllMetrics();
                res.json(breakers);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        // Dashboard home page
        this.app.get('/', (req, res) => {
            res.send(this.generateDashboardHTML());
        });
    }

    /**
     * Setup Socket.IO handlers for real-time updates
     */
    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            console.log('Dashboard client connected');

            // Send initial data
            socket.emit('initial-data', this.metrics);

            // Handle client requests
            socket.on('request-full-report', async () => {
                try {
                    const report = await this.errorCoordination.generateReport();
                    socket.emit('full-report', report);
                } catch (error) {
                    socket.emit('error', { message: error.message });
                }
            });

            socket.on('reset-circuit-breaker', async (breakerName) => {
                try {
                    const breaker = this.errorCoordination.circuitBreakerManager.getBreaker(breakerName);
                    breaker.reset();
                    socket.emit('circuit-breaker-reset', { breaker: breakerName, success: true });
                } catch (error) {
                    socket.emit('error', { message: error.message });
                }
            });

            socket.on('disconnect', () => {
                console.log('Dashboard client disconnected');
            });
        });
    }

    /**
     * Start real-time metrics updates
     */
    startRealTimeUpdates() {
        this.updateInterval = setInterval(async () => {
            try {
                const metrics = await this.collectRealTimeMetrics();
                this.updateMetricsHistory(metrics);
                
                // Broadcast to all connected clients
                this.io.emit('metrics-update', {
                    timestamp: Date.now(),
                    metrics: this.metrics.realTime,
                    history: this.metrics.history.slice(-20), // Last 20 points
                    alerts: this.metrics.alerts
                });
                
            } catch (error) {
                console.error('Error collecting real-time metrics:', error);
            }
        }, this.config.updateInterval);
    }

    /**
     * Collect real-time metrics
     */
    async collectRealTimeMetrics() {
        const systemStatus = await this.errorCoordination.getSystemStatus();
        const circuitBreakers = this.errorCoordination.circuitBreakerManager.getAllMetrics();

        const metrics = {
            timestamp: Date.now(),
            system: {
                status: systemStatus.status,
                uptime: systemStatus.uptime,
                healthScore: this.calculateHealthScore(systemStatus),
                activeErrors: systemStatus.activeErrors
            },
            performance: {
                errorsHandled: systemStatus.metrics.errorsHandled,
                recoverySuccessRate: systemStatus.metrics.recoverySuccessRate,
                cascadesPrevented: systemStatus.metrics.cascadesPrevented,
                averageMTTR: systemStatus.metrics.averageMTTR,
                currentErrorRate: systemStatus.metrics.currentErrorRate
            },
            circuitBreakers: {
                total: circuitBreakers.global.totalBreakers,
                open: circuitBreakers.global.openBreakers,
                halfOpen: circuitBreakers.global.halfOpenBreakers,
                closed: circuitBreakers.global.closedBreakers
            }
        };

        this.metrics.realTime = metrics;
        return metrics;
    }

    /**
     * Update metrics history for trending
     */
    updateMetricsHistory(metrics) {
        this.metrics.history.push({
            timestamp: metrics.timestamp,
            errorRate: metrics.performance.currentErrorRate,
            recoveryRate: metrics.performance.recoverySuccessRate,
            healthScore: metrics.system.healthScore,
            activeErrors: metrics.system.activeErrors
        });

        // Keep only recent history
        if (this.metrics.history.length > this.config.maxHistoryPoints) {
            this.metrics.history = this.metrics.history.slice(-this.config.maxHistoryPoints);
        }
    }

    /**
     * Calculate overall health score
     */
    calculateHealthScore(systemStatus) {
        let score = 100;
        
        // Penalize based on error rate
        const errorRate = systemStatus.metrics.currentErrorRate || 0;
        if (errorRate > 1) {
            score -= Math.min(30, errorRate * 3);
        }
        
        // Penalize based on recovery rate
        const recoveryRate = systemStatus.metrics.recoverySuccessRate || 1;
        if (recoveryRate < 0.95) {
            score -= (0.95 - recoveryRate) * 100;
        }
        
        // Penalize active errors
        const activeErrors = systemStatus.activeErrors || 0;
        if (activeErrors > 0) {
            score -= Math.min(20, activeErrors * 2);
        }
        
        return Math.max(0, Math.floor(score));
    }

    /**
     * Get detailed metrics for API
     */
    getDetailedMetrics() {
        return {
            realTime: this.metrics.realTime,
            history: this.metrics.history,
            alerts: this.metrics.alerts,
            trends: this.calculateTrends(),
            summary: this.generateSummary()
        };
    }

    /**
     * Calculate trends from historical data
     */
    calculateTrends() {
        if (this.metrics.history.length < 2) {
            return { errorRate: 'stable', recoveryRate: 'stable', healthScore: 'stable' };
        }

        const recent = this.metrics.history.slice(-5);
        const older = this.metrics.history.slice(-10, -5);

        return {
            errorRate: this.compareTrend(recent, older, 'errorRate'),
            recoveryRate: this.compareTrend(recent, older, 'recoveryRate'),
            healthScore: this.compareTrend(recent, older, 'healthScore')
        };
    }

    /**
     * Compare trend between two data sets
     */
    compareTrend(recent, older, metric) {
        if (recent.length === 0 || older.length === 0) return 'stable';

        const recentAvg = recent.reduce((sum, item) => sum + (item[metric] || 0), 0) / recent.length;
        const olderAvg = older.reduce((sum, item) => sum + (item[metric] || 0), 0) / older.length;

        const difference = recentAvg - olderAvg;
        const threshold = 0.05; // 5% threshold

        if (Math.abs(difference) < threshold) return 'stable';
        return difference > 0 ? 'improving' : 'degrading';
    }

    /**
     * Generate metrics summary
     */
    generateSummary() {
        const current = this.metrics.realTime;
        if (!current) return {};

        return {
            overallStatus: this.getOverallStatus(current),
            keyMetrics: {
                healthScore: current.system.healthScore,
                errorRate: current.performance.currentErrorRate,
                recoveryRate: current.performance.recoverySuccessRate,
                mttr: current.performance.averageMTTR
            },
            recommendations: this.generateRecommendations(current)
        };
    }

    /**
     * Determine overall system status
     */
    getOverallStatus(metrics) {
        const healthScore = metrics.system.healthScore;
        const errorRate = metrics.performance.currentErrorRate;
        const recoveryRate = metrics.performance.recoverySuccessRate;

        if (healthScore >= 90 && errorRate < 2 && recoveryRate > 0.95) {
            return 'excellent';
        } else if (healthScore >= 75 && errorRate < 5 && recoveryRate > 0.90) {
            return 'good';
        } else if (healthScore >= 50 && errorRate < 10 && recoveryRate > 0.80) {
            return 'fair';
        } else {
            return 'poor';
        }
    }

    /**
     * Generate recommendations based on current metrics
     */
    generateRecommendations(metrics) {
        const recommendations = [];

        if (metrics.performance.currentErrorRate > 5) {
            recommendations.push({
                type: 'performance',
                priority: 'high',
                message: 'High error rate detected. Review system resources and error patterns.'
            });
        }

        if (metrics.performance.recoverySuccessRate < 0.90) {
            recommendations.push({
                type: 'recovery',
                priority: 'high',
                message: 'Low recovery success rate. Review recovery strategies and automation.'
            });
        }

        if (metrics.circuitBreakers.open > 0) {
            recommendations.push({
                type: 'reliability',
                priority: 'medium',
                message: `${metrics.circuitBreakers.open} circuit breakers are open. Check affected services.`
            });
        }

        if (metrics.system.healthScore < 75) {
            recommendations.push({
                type: 'system',
                priority: 'high',
                message: 'System health score is low. Immediate attention required.'
            });
        }

        return recommendations;
    }

    /**
     * Generate dashboard HTML
     */
    generateDashboardHTML() {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Synapse Error Coordination Dashboard</title>
    <script src="/socket.io/socket.io.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f5f5f5;
            color: #333;
        }
        
        .dashboard-container {
            max-width: 1400px;
            margin: 0 auto;
        }
        
        .dashboard-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 10px;
            margin-bottom: 20px;
            text-align: center;
        }
        
        .metrics-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-bottom: 20px;
        }
        
        .metric-card {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        
        .metric-card h3 {
            margin: 0 0 15px 0;
            color: #667eea;
        }
        
        .metric-value {
            font-size: 2em;
            font-weight: bold;
            margin: 10px 0;
        }
        
        .status-excellent { color: #28a745; }
        .status-good { color: #17a2b8; }
        .status-fair { color: #ffc107; }
        .status-poor { color: #dc3545; }
        
        .chart-container {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            margin-bottom: 20px;
        }
        
        .alerts-container {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        
        .alert-item {
            padding: 10px;
            margin: 10px 0;
            border-radius: 5px;
            border-left: 4px solid;
        }
        
        .alert-high { 
            background-color: #f8d7da; 
            border-left-color: #dc3545; 
        }
        
        .alert-medium { 
            background-color: #fff3cd; 
            border-left-color: #ffc107; 
        }
        
        .connection-status {
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 10px 15px;
            border-radius: 5px;
            color: white;
            font-weight: bold;
        }
        
        .connected { background-color: #28a745; }
        .disconnected { background-color: #dc3545; }
        
        .last-updated {
            text-align: center;
            color: #666;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="connection-status" id="connectionStatus">Connecting...</div>
    
    <div class="dashboard-container">
        <div class="dashboard-header">
            <h1>🛡️ Synapse Error Coordination Dashboard</h1>
            <p>Real-time monitoring and error management</p>
        </div>
        
        <div class="metrics-grid">
            <div class="metric-card">
                <h3>System Health</h3>
                <div class="metric-value" id="healthScore">--</div>
                <div id="healthStatus">Loading...</div>
            </div>
            
            <div class="metric-card">
                <h3>Error Rate</h3>
                <div class="metric-value" id="errorRate">--</div>
                <div>errors/minute</div>
            </div>
            
            <div class="metric-card">
                <h3>Recovery Rate</h3>
                <div class="metric-value" id="recoveryRate">--</div>
                <div>success percentage</div>
            </div>
            
            <div class="metric-card">
                <h3>Active Errors</h3>
                <div class="metric-value" id="activeErrors">--</div>
                <div>currently active</div>
            </div>
            
            <div class="metric-card">
                <h3>Circuit Breakers</h3>
                <div>
                    Open: <span id="openBreakers">--</span><br>
                    Half-Open: <span id="halfOpenBreakers">--</span><br>
                    Closed: <span id="closedBreakers">--</span>
                </div>
            </div>
            
            <div class="metric-card">
                <h3>MTTR</h3>
                <div class="metric-value" id="mttr">--</div>
                <div>minutes average</div>
            </div>
        </div>
        
        <div class="chart-container">
            <h3>Error Rate Trend</h3>
            <canvas id="errorTrendChart" width="400" height="100"></canvas>
        </div>
        
        <div class="alerts-container">
            <h3>Active Alerts & Recommendations</h3>
            <div id="alertsList">No active alerts</div>
        </div>
        
        <div class="last-updated" id="lastUpdated">
            Last updated: --
        </div>
    </div>

    <script>
        const socket = io();
        let chart;
        
        // Connection status
        const connectionStatus = document.getElementById('connectionStatus');
        
        socket.on('connect', () => {
            connectionStatus.textContent = 'Connected';
            connectionStatus.className = 'connection-status connected';
        });
        
        socket.on('disconnect', () => {
            connectionStatus.textContent = 'Disconnected';
            connectionStatus.className = 'connection-status disconnected';
        });
        
        // Initialize chart
        function initChart() {
            const ctx = document.getElementById('errorTrendChart').getContext('2d');
            chart = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Error Rate',
                        data: [],
                        borderColor: '#dc3545',
                        backgroundColor: 'rgba(220, 53, 69, 0.1)',
                        tension: 0.4
                    }, {
                        label: 'Health Score',
                        data: [],
                        borderColor: '#28a745',
                        backgroundColor: 'rgba(40, 167, 69, 0.1)',
                        tension: 0.4,
                        yAxisID: 'y1'
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'Error Rate (errors/min)'
                            }
                        },
                        y1: {
                            type: 'linear',
                            display: true,
                            position: 'right',
                            title: {
                                display: true,
                                text: 'Health Score'
                            },
                            grid: {
                                drawOnChartArea: false,
                            },
                            min: 0,
                            max: 100
                        }
                    },
                    plugins: {
                        legend: {
                            display: true
                        }
                    }
                }
            });
        }
        
        // Update metrics display
        function updateMetrics(data) {
            const metrics = data.metrics;
            
            // Update metric values
            document.getElementById('healthScore').textContent = metrics.system.healthScore;
            document.getElementById('errorRate').textContent = metrics.performance.currentErrorRate.toFixed(2);
            document.getElementById('recoveryRate').textContent = (metrics.performance.recoverySuccessRate * 100).toFixed(1) + '%';
            document.getElementById('activeErrors').textContent = metrics.system.activeErrors;
            document.getElementById('openBreakers').textContent = metrics.circuitBreakers.open;
            document.getElementById('halfOpenBreakers').textContent = metrics.circuitBreakers.halfOpen;
            document.getElementById('closedBreakers').textContent = metrics.circuitBreakers.closed;
            document.getElementById('mttr').textContent = (metrics.performance.averageMTTR / 60000).toFixed(1);
            
            // Update health status
            const healthStatusEl = document.getElementById('healthStatus');
            const healthScore = metrics.system.healthScore;
            let statusClass = 'status-excellent';
            let statusText = 'Excellent';
            
            if (healthScore < 75) {
                statusClass = 'status-fair';
                statusText = 'Fair';
            }
            if (healthScore < 50) {
                statusClass = 'status-poor';
                statusText = 'Poor';
            } else if (healthScore >= 90) {
                statusClass = 'status-excellent';
                statusText = 'Excellent';
            } else if (healthScore >= 75) {
                statusClass = 'status-good';
                statusText = 'Good';
            }
            
            healthStatusEl.className = statusClass;
            healthStatusEl.textContent = statusText;
            
            // Update chart
            if (chart && data.history) {
                const labels = data.history.map(h => new Date(h.timestamp).toLocaleTimeString());
                const errorRates = data.history.map(h => h.errorRate);
                const healthScores = data.history.map(h => h.healthScore);
                
                chart.data.labels = labels;
                chart.data.datasets[0].data = errorRates;
                chart.data.datasets[1].data = healthScores;
                chart.update('none');
            }
            
            // Update last updated time
            document.getElementById('lastUpdated').textContent = 
                'Last updated: ' + new Date().toLocaleString();
        }
        
        // Handle metrics updates
        socket.on('metrics-update', updateMetrics);
        
        socket.on('initial-data', (data) => {
            if (data.realTime) {
                updateMetrics({
                    metrics: data.realTime,
                    history: data.history
                });
            }
        });
        
        // Initialize when page loads
        window.addEventListener('load', () => {
            initChart();
        });
    </script>
</body>
</html>
        `;
    }

    /**
     * Cleanup resources
     */
    destroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        
        if (this.isRunning) {
            this.server.close();
        }
        
        console.log('Error Dashboard destroyed');
    }
}

module.exports = ErrorDashboard;