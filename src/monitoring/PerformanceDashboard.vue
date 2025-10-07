<template>
  <div class="performance-dashboard">
    <div class="dashboard-header">
      <h2>Knowledge Graph Performance Monitor</h2>
      <div class="header-actions">
        <button @click="toggleAutoRefresh" :class="{ active: autoRefresh }">
          {{ autoRefresh ? 'Auto-Refresh: ON' : 'Auto-Refresh: OFF' }}
        </button>
        <button @click="exportMetrics">Export Metrics</button>
        <button @click="resetMetrics" class="danger">Reset</button>
      </div>
    </div>

    <!-- Performance Grades -->
    <div class="grades-panel">
      <div class="grade-card" :class="getGradeClass(grades.render)">
        <div class="grade-letter">{{ grades.render || 'N/A' }}</div>
        <div class="grade-label">Render Performance</div>
        <div class="grade-value">{{ stats.overall.avgRenderTime.toFixed(2) }}ms avg</div>
      </div>

      <div class="grade-card" :class="getGradeClass(grades.query)">
        <div class="grade-letter">{{ grades.query || 'N/A' }}</div>
        <div class="grade-label">Query Performance</div>
        <div class="grade-value">{{ stats.overall.avgQueryTime.toFixed(2) }}ms avg</div>
      </div>

      <div class="grade-card" :class="getGradeClass(grades.api)">
        <div class="grade-letter">{{ grades.api || 'N/A' }}</div>
        <div class="grade-label">API Performance</div>
        <div class="grade-value">{{ stats.overall.avgApiResponseTime.toFixed(2) }}ms avg</div>
      </div>

      <div class="grade-card" :class="getGradeClass(grades.fps)">
        <div class="grade-letter">{{ grades.fps || 'N/A' }}</div>
        <div class="grade-label">Frame Rate</div>
        <div class="grade-value">{{ stats.overall.currentFps }} FPS</div>
      </div>

      <div class="grade-card" :class="getGradeClass(grades.memory)">
        <div class="grade-letter">{{ grades.memory || 'N/A' }}</div>
        <div class="grade-label">Memory Usage</div>
        <div class="grade-value">{{ formatMemory(stats.overall.peakMemory) }}</div>
      </div>
    </div>

    <!-- Real-time Metrics -->
    <div class="metrics-grid">
      <!-- Render Performance Chart -->
      <div class="metric-panel">
        <h3>Render Performance</h3>
        <div class="chart-container">
          <canvas ref="renderChart"></canvas>
        </div>
        <div class="metric-stats">
          <div class="stat">
            <span class="stat-label">Total Renders:</span>
            <span class="stat-value">{{ stats.overall.totalRenders }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Avg Time:</span>
            <span class="stat-value">{{ stats.overall.avgRenderTime.toFixed(2) }}ms</span>
          </div>
          <div class="stat">
            <span class="stat-label">Target:</span>
            <span class="stat-value">&lt;500ms</span>
          </div>
        </div>
      </div>

      <!-- Query Performance Chart -->
      <div class="metric-panel">
        <h3>Neo4j Query Performance</h3>
        <div class="chart-container">
          <canvas ref="queryChart"></canvas>
        </div>
        <div class="metric-stats">
          <div class="stat">
            <span class="stat-label">Total Queries:</span>
            <span class="stat-value">{{ stats.overall.totalQueries }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Avg Time:</span>
            <span class="stat-value">{{ stats.overall.avgQueryTime.toFixed(2) }}ms</span>
          </div>
          <div class="stat">
            <span class="stat-label">Target:</span>
            <span class="stat-value">&lt;300ms</span>
          </div>
        </div>
      </div>

      <!-- API Performance Chart -->
      <div class="metric-panel">
        <h3>API Response Time</h3>
        <div class="chart-container">
          <canvas ref="apiChart"></canvas>
        </div>
        <div class="metric-stats">
          <div class="stat">
            <span class="stat-label">Total Calls:</span>
            <span class="stat-value">{{ stats.overall.totalApiCalls }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Avg Time:</span>
            <span class="stat-value">{{ stats.overall.avgApiResponseTime.toFixed(2) }}ms</span>
          </div>
          <div class="stat">
            <span class="stat-label">Target:</span>
            <span class="stat-value">&lt;500ms</span>
          </div>
        </div>
      </div>

      <!-- FPS Chart -->
      <div class="metric-panel">
        <h3>Frame Rate (FPS)</h3>
        <div class="chart-container">
          <canvas ref="fpsChart"></canvas>
        </div>
        <div class="metric-stats">
          <div class="stat">
            <span class="stat-label">Current:</span>
            <span class="stat-value">{{ stats.overall.currentFps }} FPS</span>
          </div>
          <div class="stat">
            <span class="stat-label">Target:</span>
            <span class="stat-value">60 FPS</span>
          </div>
          <div class="stat" :class="{ warning: stats.overall.currentFps < 60 }">
            <span class="stat-label">Status:</span>
            <span class="stat-value">{{ stats.overall.currentFps >= 60 ? '✓ Smooth' : '⚠ Choppy' }}</span>
          </div>
        </div>
      </div>

      <!-- Memory Usage Chart -->
      <div class="metric-panel">
        <h3>Memory Usage</h3>
        <div class="chart-container">
          <canvas ref="memoryChart"></canvas>
        </div>
        <div class="metric-stats">
          <div class="stat">
            <span class="stat-label">Peak:</span>
            <span class="stat-value">{{ formatMemory(stats.overall.peakMemory) }}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Target:</span>
            <span class="stat-value">&lt;100MB</span>
          </div>
          <div class="stat" :class="{ warning: stats.overall.peakMemory > 100 * 1024 * 1024 }">
            <span class="stat-label">Status:</span>
            <span class="stat-value">{{ stats.overall.peakMemory <= 100 * 1024 * 1024 ? '✓ Good' : '⚠ High' }}</span>
          </div>
        </div>
      </div>

      <!-- Bottlenecks -->
      <div class="metric-panel full-width">
        <h3>Performance Bottlenecks (Last 5 minutes)</h3>
        <div v-if="bottlenecks.length === 0" class="empty-state">
          ✓ No bottlenecks detected
        </div>
        <div v-else class="bottleneck-list">
          <div v-for="bottleneck in bottlenecks" :key="bottleneck.timestamp"
               class="bottleneck-item" :class="bottleneck.severity">
            <span class="bottleneck-time">{{ formatTime(bottleneck.timestamp) }}</span>
            <span class="bottleneck-type">{{ bottleneck.type }}</span>
            <span class="bottleneck-severity">{{ bottleneck.severity }}</span>
            <span class="bottleneck-message">{{ bottleneck.message }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Optimization Recommendations -->
    <div class="recommendations-panel">
      <h3>Optimization Recommendations</h3>
      <div v-if="recommendations.length === 0" class="empty-state">
        ✓ All performance metrics within targets
      </div>
      <div v-else class="recommendations-list">
        <div v-for="(rec, index) in recommendations" :key="index"
             class="recommendation-item" :class="rec.priority">
          <div class="rec-header">
            <span class="rec-priority">{{ rec.priority.toUpperCase() }}</span>
            <span class="rec-category">{{ rec.category }}</span>
          </div>
          <div class="rec-issue">{{ rec.issue }}</div>
          <div class="rec-suggestions">
            <div class="rec-label">Suggestions:</div>
            <ul>
              <li v-for="(suggestion, i) in rec.suggestions" :key="i">{{ suggestion }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

export default {
  name: 'PerformanceDashboard',

  props: {
    monitor: {
      type: Object,
      required: true
    }
  },

  data() {
    return {
      stats: {
        overall: {
          totalRenders: 0,
          totalQueries: 0,
          totalApiCalls: 0,
          avgRenderTime: 0,
          avgQueryTime: 0,
          avgApiResponseTime: 0,
          currentFps: 60,
          peakMemory: 0,
          bottleneckCount: 0
        },
        recent: {
          renders: 0,
          avgRenderTime: 0,
          queries: 0,
          avgQueryTime: 0,
          apiCalls: 0,
          avgApiResponseTime: 0,
          bottlenecks: 0
        }
      },
      grades: {},
      recommendations: [],
      bottlenecks: [],
      autoRefresh: true,
      charts: {}
    };
  },

  mounted() {
    this.initializeCharts();
    this.updateMetrics();

    if (this.autoRefresh) {
      this.startAutoRefresh();
    }

    // Listen for performance events
    this.monitor.on('render', () => this.updateMetrics());
    this.monitor.on('query', () => this.updateMetrics());
    this.monitor.on('apiCall', () => this.updateMetrics());
    this.monitor.on('fps', () => this.updateMetrics());
    this.monitor.on('memory', () => this.updateMetrics());
    this.monitor.on('bottleneck', (bottleneck) => {
      this.bottlenecks.unshift(bottleneck);
      if (this.bottlenecks.length > 50) {
        this.bottlenecks.pop();
      }
    });
  },

  beforeUnmount() {
    this.stopAutoRefresh();
    Object.values(this.charts).forEach(chart => chart.destroy());
  },

  methods: {
    initializeCharts() {
      const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          }
        },
        scales: {
          x: {
            display: false
          },
          y: {
            beginAtZero: true
          }
        }
      };

      // Render chart
      this.charts.render = new Chart(this.$refs.renderChart, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Render Time (ms)',
            data: [],
            borderColor: 'rgb(75, 192, 192)',
            tension: 0.1
          }]
        },
        options: chartOptions
      });

      // Query chart
      this.charts.query = new Chart(this.$refs.queryChart, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Query Time (ms)',
            data: [],
            borderColor: 'rgb(255, 159, 64)',
            tension: 0.1
          }]
        },
        options: chartOptions
      });

      // API chart
      this.charts.api = new Chart(this.$refs.apiChart, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'API Response Time (ms)',
            data: [],
            borderColor: 'rgb(153, 102, 255)',
            tension: 0.1
          }]
        },
        options: chartOptions
      });

      // FPS chart
      this.charts.fps = new Chart(this.$refs.fpsChart, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'FPS',
            data: [],
            borderColor: 'rgb(255, 99, 132)',
            tension: 0.1
          }]
        },
        options: {
          ...chartOptions,
          scales: {
            ...chartOptions.scales,
            y: {
              ...chartOptions.scales.y,
              max: 70
            }
          }
        }
      });

      // Memory chart
      this.charts.memory = new Chart(this.$refs.memoryChart, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Memory Usage (MB)',
            data: [],
            borderColor: 'rgb(54, 162, 235)',
            tension: 0.1
          }]
        },
        options: chartOptions
      });
    },

    updateMetrics() {
      const fullStats = this.monitor.getStatistics();
      this.stats = fullStats;
      this.grades = fullStats.grades;
      this.recommendations = fullStats.recommendations;

      // Update charts
      this.updateChart('render', 'renders', 'duration');
      this.updateChart('query', 'queries', 'duration');
      this.updateChart('api', 'apiCalls', 'duration');
      this.updateChart('fps', 'fps', 'fps');
      this.updateChart('memory', 'memory', 'usage', (v) => v / 1024 / 1024);
    },

    updateChart(chartName, metricCategory, field, transform = (v) => v) {
      const chart = this.charts[chartName];
      if (!chart) return;

      const metrics = this.monitor.getMetrics(metricCategory, 5 * 60 * 1000);
      const labels = metrics.map(m => new Date(m.timestamp).toLocaleTimeString());
      const data = metrics.map(m => transform(m[field]));

      chart.data.labels = labels.slice(-30);
      chart.data.datasets[0].data = data.slice(-30);
      chart.update('none');
    },

    getGradeClass(grade) {
      return {
        'grade-a': grade === 'A',
        'grade-b': grade === 'B',
        'grade-c': grade === 'C',
        'grade-f': grade === 'F'
      };
    },

    formatMemory(bytes) {
      if (bytes === 0) return '0 MB';
      return (bytes / 1024 / 1024).toFixed(2) + ' MB';
    },

    formatTime(timestamp) {
      return new Date(timestamp).toLocaleTimeString();
    },

    toggleAutoRefresh() {
      this.autoRefresh = !this.autoRefresh;
      if (this.autoRefresh) {
        this.startAutoRefresh();
      } else {
        this.stopAutoRefresh();
      }
    },

    startAutoRefresh() {
      this.refreshInterval = setInterval(() => {
        this.updateMetrics();
      }, 2000);
    },

    stopAutoRefresh() {
      if (this.refreshInterval) {
        clearInterval(this.refreshInterval);
        this.refreshInterval = null;
      }
    },

    exportMetrics() {
      const data = this.monitor.exportMetrics();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `performance-metrics-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },

    resetMetrics() {
      if (confirm('Are you sure you want to reset all performance metrics?')) {
        this.monitor.reset();
        this.bottlenecks = [];
        this.updateMetrics();
      }
    }
  }
};
</script>

<style scoped>
.performance-dashboard {
  padding: 20px;
  background: #f5f5f5;
  min-height: 100vh;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.dashboard-header h2 {
  margin: 0;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.header-actions button {
  padding: 10px 20px;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.header-actions button.active {
  background: #4CAF50;
  color: white;
}

.header-actions button.danger {
  background: #f44336;
  color: white;
}

/* Performance Grades */
.grades-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.grade-card {
  background: white;
  border-radius: 10px;
  padding: 20px;
  text-align: center;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
  transition: transform 0.2s;
}

.grade-card:hover {
  transform: translateY(-5px);
}

.grade-letter {
  font-size: 48px;
  font-weight: bold;
  margin-bottom: 10px;
}

.grade-card.grade-a .grade-letter { color: #4CAF50; }
.grade-card.grade-b .grade-letter { color: #8BC34A; }
.grade-card.grade-c .grade-letter { color: #FFC107; }
.grade-card.grade-f .grade-letter { color: #f44336; }

.grade-label {
  font-size: 14px;
  color: #666;
  margin-bottom: 5px;
}

.grade-value {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.metric-panel {
  background: white;
  border-radius: 10px;
  padding: 20px;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
}

.metric-panel.full-width {
  grid-column: 1 / -1;
}

.metric-panel h3 {
  margin: 0 0 15px 0;
  color: #333;
  font-size: 18px;
}

.chart-container {
  height: 200px;
  margin-bottom: 15px;
}

.metric-stats {
  display: flex;
  justify-content: space-between;
  padding-top: 15px;
  border-top: 1px solid #eee;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 5px;
}

.stat-value {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.stat.warning .stat-value {
  color: #f44336;
}

/* Bottlenecks */
.bottleneck-list {
  max-height: 400px;
  overflow-y: auto;
}

.bottleneck-item {
  display: grid;
  grid-template-columns: 100px 100px 100px 1fr;
  gap: 10px;
  padding: 10px;
  border-left: 4px solid #ccc;
  margin-bottom: 10px;
  background: #f9f9f9;
  border-radius: 5px;
}

.bottleneck-item.critical { border-left-color: #f44336; }
.bottleneck-item.high { border-left-color: #FF9800; }
.bottleneck-item.medium { border-left-color: #FFC107; }
.bottleneck-item.low { border-left-color: #4CAF50; }

.bottleneck-time,
.bottleneck-type,
.bottleneck-severity {
  font-size: 12px;
  font-weight: 600;
}

.bottleneck-message {
  font-size: 14px;
  color: #666;
}

/* Recommendations */
.recommendations-panel {
  background: white;
  border-radius: 10px;
  padding: 20px;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
}

.recommendations-panel h3 {
  margin: 0 0 20px 0;
  color: #333;
  font-size: 18px;
}

.recommendations-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.recommendation-item {
  border-left: 4px solid #ccc;
  padding: 15px;
  background: #f9f9f9;
  border-radius: 5px;
}

.recommendation-item.critical { border-left-color: #f44336; }
.recommendation-item.high { border-left-color: #FF9800; }
.recommendation-item.medium { border-left-color: #FFC107; }
.recommendation-item.low { border-left-color: #4CAF50; }

.rec-header {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
}

.rec-priority,
.rec-category {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 3px;
  font-size: 12px;
  font-weight: 600;
  background: #e0e0e0;
}

.rec-issue {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 10px;
}

.rec-suggestions {
  font-size: 14px;
  color: #666;
}

.rec-label {
  font-weight: 600;
  margin-bottom: 5px;
}

.rec-suggestions ul {
  margin: 5px 0 0 20px;
  padding: 0;
}

.rec-suggestions li {
  margin-bottom: 5px;
}

.empty-state {
  text-align: center;
  padding: 40px;
  color: #4CAF50;
  font-size: 16px;
}
</style>
