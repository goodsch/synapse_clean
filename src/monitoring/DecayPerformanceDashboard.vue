<template>
  <div class="decay-performance-dashboard" :class="{ minimized: isMinimized }">
    <!-- Dashboard Header -->
    <div class="dashboard-header">
      <h3>
        <span class="icon">⚡</span>
        Performance Monitor
        <span class="health-badge" :class="`health-${overallHealth}`">
          {{ overallHealth.toUpperCase() }}
        </span>
      </h3>
      <div class="header-controls">
        <button
          @click="toggleRealTimeMonitoring"
          class="btn-control"
          :class="{ active: isMonitoring }"
        >
          <span>{{ isMonitoring ? '⏸' : '▶' }}</span>
          {{ isMonitoring ? 'Pause' : 'Start' }}
        </button>
        <button @click="exportMetrics" class="btn-control">
          <span>💾</span> Export
        </button>
        <button @click="clearMetrics" class="btn-control btn-danger">
          <span>🗑</span> Clear
        </button>
        <button @click="toggleMinimize" class="btn-control">
          <span>{{ isMinimized ? '⬆' : '⬇' }}</span>
        </button>
      </div>
    </div>

    <!-- Dashboard Content -->
    <div v-if="!isMinimized" class="dashboard-content">
      <!-- Real-time Metrics Grid -->
      <div class="metrics-grid">
        <!-- Timeline Rendering -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">📊</span>
            <h4>Timeline Render</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('timeline_render')">
            {{ formatMetric('timeline_render') }}
            <span class="unit">ms</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.timeline_render.target }}ms</span>
            </div>
            <div class="detail-row">
              <span>P95:</span>
              <span>{{ formatP95('timeline_render') }}ms</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.timeline_render = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>

        <!-- Chart Rendering -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">📈</span>
            <h4>Chart Render</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('chart_render')">
            {{ formatMetric('chart_render') }}
            <span class="unit">ms</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.chart_render.target }}ms</span>
            </div>
            <div class="detail-row">
              <span>P95:</span>
              <span>{{ formatP95('chart_render') }}ms</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.chart_render = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>

        <!-- API Response -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">🌐</span>
            <h4>API Response</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('api_response')">
            {{ formatMetric('api_response') }}
            <span class="unit">ms</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.api_response.target }}ms</span>
            </div>
            <div class="detail-row">
              <span>P95:</span>
              <span>{{ formatP95('api_response') }}ms</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.api_response = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>

        <!-- Frame Rate -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">🎬</span>
            <h4>Frame Rate</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('playback_fps', true)">
            {{ formatMetric('playback_fps') }}
            <span class="unit">FPS</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.playback_fps.target }} FPS</span>
            </div>
            <div class="detail-row">
              <span>Min:</span>
              <span>{{ formatMin('playback_fps') }} FPS</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.playback_fps = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>

        <!-- Memory Usage -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">💾</span>
            <h4>Memory Increase</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('memory_increase')">
            {{ formatMetric('memory_increase') }}
            <span class="unit">MB</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.memory_increase.target }}MB</span>
            </div>
            <div class="detail-row">
              <span>Max:</span>
              <span>{{ formatMax('memory_increase') }}MB</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.memory_increase = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>

        <!-- WebSocket Latency -->
        <div class="metric-card">
          <div class="metric-header">
            <span class="metric-icon">⚡</span>
            <h4>WebSocket</h4>
          </div>
          <div class="metric-value" :class="getHealthClass('websocket_latency')">
            {{ formatMetric('websocket_latency') }}
            <span class="unit">ms</span>
          </div>
          <div class="metric-details">
            <div class="detail-row">
              <span>Target:</span>
              <span>{{ thresholds.websocket_latency.target }}ms</span>
            </div>
            <div class="detail-row">
              <span>P95:</span>
              <span>{{ formatP95('websocket_latency') }}ms</span>
            </div>
          </div>
          <div class="metric-sparkline">
            <canvas
              :ref="el => sparklineRefs.websocket_latency = el"
              width="200"
              height="40"
            ></canvas>
          </div>
        </div>
      </div>

      <!-- Bottleneck Analysis -->
      <div v-if="bottlenecks.length > 0" class="bottlenecks-section">
        <h4>⚠️ Performance Bottlenecks Detected</h4>
        <div class="bottleneck-list">
          <div
            v-for="(bottleneck, index) in bottlenecks"
            :key="index"
            class="bottleneck-item"
          >
            <div class="bottleneck-header">
              <span class="bottleneck-component">{{ bottleneck.component }}</span>
              <span
                v-if="bottleneck.proportion"
                class="bottleneck-impact"
              >
                {{ (bottleneck.proportion * 100).toFixed(1) }}% of time
              </span>
            </div>
            <p class="bottleneck-description">{{ bottleneck.description }}</p>
            <p class="bottleneck-recommendation">
              💡 {{ bottleneck.recommendation }}
            </p>
          </div>
        </div>
      </div>

      <!-- Recommendations -->
      <div v-if="recommendations.length > 0" class="recommendations-section">
        <h4>💡 Performance Recommendations</h4>
        <div class="recommendation-list">
          <div
            v-for="(rec, index) in recommendations"
            :key="index"
            class="recommendation-item"
            :class="`severity-${rec.severity}`"
          >
            <div class="recommendation-header">
              <span class="recommendation-category">{{ rec.category }}</span>
              <span class="recommendation-severity">{{ rec.severity }}</span>
            </div>
            <p class="recommendation-issue">{{ rec.issue }}</p>
            <p class="recommendation-suggestion">{{ rec.suggestion }}</p>
            <div v-if="rec.currentValue" class="recommendation-values">
              <span>Current: {{ rec.currentValue.toFixed(1) }}</span>
              <span>Target: {{ rec.targetValue.toFixed(1) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Historical Chart -->
      <div class="historical-section">
        <h4>Performance Trends (Last 5 Minutes)</h4>
        <canvas ref="historicalChart" width="800" height="200"></canvas>
      </div>
    </div>

    <!-- Minimized View -->
    <div v-else class="dashboard-minimized">
      <div class="minimized-metrics">
        <div class="mini-metric" :class="getHealthClass('timeline_render')">
          <span>Timeline:</span>
          <strong>{{ formatMetric('timeline_render') }}ms</strong>
        </div>
        <div class="mini-metric" :class="getHealthClass('playback_fps', true)">
          <span>FPS:</span>
          <strong>{{ formatMetric('playback_fps') }}</strong>
        </div>
        <div class="mini-metric" :class="getHealthClass('memory_increase')">
          <span>Memory:</span>
          <strong>{{ formatMetric('memory_increase') }}MB</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { DecayPerformanceMonitor } from './DecayPerformanceMonitor.js';

// Props
const props = defineProps({
  monitor: {
    type: Object,
    default: null
  },
  autoStart: {
    type: Boolean,
    default: true
  },
  updateInterval: {
    type: Number,
    default: 1000
  }
});

// Emit events
const emit = defineEmits(['export', 'clear', 'bottleneck-detected']);

// State
const isMonitoring = ref(false);
const isMinimized = ref(false);
const metrics = ref({});
const bottlenecks = ref([]);
const recommendations = ref([]);
const sparklineRefs = reactive({});
const historicalChart = ref(null);

// Performance monitor instance
let performanceMonitor = null;
let updateInterval = null;
let sparklineContexts = {};
let historicalContext = null;
let metricsHistory = {};

// Performance thresholds
const thresholds = {
  timeline_render: { target: 100, warning: 150, critical: 200 },
  chart_render: { target: 150, warning: 200, critical: 300 },
  api_response: { target: 200, warning: 500, critical: 1000 },
  playback_fps: { target: 60, warning: 45, critical: 30 },
  websocket_latency: { target: 50, warning: 100, critical: 200 },
  memory_increase: { target: 100, warning: 150, critical: 200 }
};

// Computed
const overallHealth = computed(() => {
  const metricsList = Object.values(metrics.value);
  if (metricsList.length === 0) return 'unknown';

  let criticalCount = 0;
  let warningCount = 0;

  for (const [name, stats] of Object.entries(metrics.value)) {
    const threshold = thresholds[name];
    if (!threshold || !stats) continue;

    const value = stats.mean || 0;

    if (name === 'playback_fps') {
      // FPS is inverted (higher is better)
      if (value < threshold.critical) criticalCount++;
      else if (value < threshold.warning) warningCount++;
    } else {
      if (value > threshold.critical) criticalCount++;
      else if (value > threshold.warning) warningCount++;
    }
  }

  if (criticalCount > 0) return 'critical';
  if (warningCount > 2) return 'warning';
  if (warningCount > 0) return 'fair';
  return 'good';
});

// Methods
function initializeMonitor() {
  performanceMonitor = props.monitor || new DecayPerformanceMonitor({
    enabled: true,
    bufferSize: 1000,
    samplingInterval: 100,
    aggregationWindow: 5000
  });

  // Listen to monitor events
  performanceMonitor.on('realtime_metrics', (newMetrics) => {
    metrics.value = newMetrics;
    updateSparklines(newMetrics);
    updateHistoricalChart(newMetrics);
  });

  performanceMonitor.on('bottleneck', (bottleneck) => {
    bottlenecks.value.push(bottleneck);
    emit('bottleneck-detected', bottleneck);
  });

  performanceMonitor.on('threshold_exceeded', (event) => {
    console.warn('Performance threshold exceeded:', event);
  });

  if (props.autoStart) {
    startMonitoring();
  }
}

function startMonitoring() {
  if (isMonitoring.value) return;

  isMonitoring.value = true;

  // Start performance monitor
  performanceMonitor.startFrameRateMonitoring();

  // Update dashboard periodically
  updateInterval = setInterval(() => {
    updateDashboard();
  }, props.updateInterval);
}

function stopMonitoring() {
  if (!isMonitoring.value) return;

  isMonitoring.value = false;

  performanceMonitor.stopFrameRateMonitoring();

  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

function toggleRealTimeMonitoring() {
  if (isMonitoring.value) {
    stopMonitoring();
  } else {
    startMonitoring();
  }
}

function toggleMinimize() {
  isMinimized.value = !isMinimized.value;
}

function updateDashboard() {
  // Get aggregated metrics
  const aggregated = performanceMonitor.getAllAggregatedMetrics();
  metrics.value = aggregated;

  // Detect bottlenecks
  bottlenecks.value = performanceMonitor.detectBottlenecks();

  // Get performance report for recommendations
  const report = performanceMonitor.getPerformanceReport();
  recommendations.value = report.recommendations;
}

function updateSparklines(newMetrics) {
  nextTick(() => {
    for (const [metricName, stats] of Object.entries(newMetrics)) {
      const canvas = sparklineRefs[metricName];
      if (!canvas) continue;

      if (!sparklineContexts[metricName]) {
        sparklineContexts[metricName] = canvas.getContext('2d');
      }

      const ctx = sparklineContexts[metricName];

      // Store history
      if (!metricsHistory[metricName]) {
        metricsHistory[metricName] = [];
      }

      metricsHistory[metricName].push(stats.mean);

      // Keep last 50 values
      if (metricsHistory[metricName].length > 50) {
        metricsHistory[metricName].shift();
      }

      // Draw sparkline
      drawSparkline(ctx, metricsHistory[metricName], canvas.width, canvas.height);
    }
  });
}

function drawSparkline(ctx, values, width, height) {
  if (values.length === 0) return;

  ctx.clearRect(0, 0, width, height);

  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  ctx.beginPath();
  ctx.strokeStyle = '#4299e1';
  ctx.lineWidth = 2;

  values.forEach((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - ((value - min) / range) * height;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();
}

function updateHistoricalChart(newMetrics) {
  if (!historicalChart.value) return;

  if (!historicalContext) {
    historicalContext = historicalChart.value.getContext('2d');
  }

  const ctx = historicalContext;
  const width = historicalChart.value.width;
  const height = historicalChart.value.height;

  ctx.clearRect(0, 0, width, height);

  // Draw grid
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 5; i++) {
    const y = (i / 5) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw metric lines
  const colors = {
    timeline_render: '#3182ce',
    chart_render: '#38a169',
    api_response: '#d69e2e',
    playback_fps: '#805ad5',
    memory_increase: '#e53e3e'
  };

  for (const [metricName, color] of Object.entries(colors)) {
    if (!metricsHistory[metricName] || metricsHistory[metricName].length === 0) continue;

    const values = metricsHistory[metricName];
    const threshold = thresholds[metricName];

    if (!threshold) continue;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    values.forEach((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const normalizedValue = value / (threshold.critical * 1.5);
      const y = height - (normalizedValue * height);

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();
  }
}

function formatMetric(metricName) {
  const stats = metrics.value[metricName];
  if (!stats) return '-';

  return stats.mean.toFixed(1);
}

function formatP95(metricName) {
  const stats = metrics.value[metricName];
  if (!stats) return '-';

  return stats.p95.toFixed(1);
}

function formatMin(metricName) {
  const stats = metrics.value[metricName];
  if (!stats) return '-';

  return stats.min.toFixed(1);
}

function formatMax(metricName) {
  const stats = metrics.value[metricName];
  if (!stats) return '-';

  return stats.max.toFixed(1);
}

function getHealthClass(metricName, inverted = false) {
  const stats = metrics.value[metricName];
  const threshold = thresholds[metricName];

  if (!stats || !threshold) return '';

  const value = stats.mean;

  if (inverted) {
    // For FPS where higher is better
    if (value < threshold.critical) return 'health-critical';
    if (value < threshold.warning) return 'health-warning';
    if (value >= threshold.target) return 'health-good';
    return 'health-fair';
  } else {
    // For metrics where lower is better
    if (value > threshold.critical) return 'health-critical';
    if (value > threshold.warning) return 'health-warning';
    if (value <= threshold.target) return 'health-good';
    return 'health-fair';
  }
}

function exportMetrics() {
  const data = performanceMonitor.exportMetrics();
  emit('export', data);

  // Download as JSON
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `decay-performance-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearMetrics() {
  if (confirm('Clear all performance metrics?')) {
    performanceMonitor.clearMetrics();
    metrics.value = {};
    bottlenecks.value = [];
    recommendations.value = [];
    metricsHistory = {};
    emit('clear');
  }
}

// Lifecycle
onMounted(() => {
  initializeMonitor();
});

onUnmounted(() => {
  stopMonitoring();
  if (performanceMonitor) {
    performanceMonitor.destroy();
  }
});
</script>

<style scoped>
.decay-performance-dashboard {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 900px;
  max-height: 80vh;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  z-index: 9999;
  transition: all 0.3s ease;
}

.decay-performance-dashboard.minimized {
  width: 400px;
  max-height: 80px;
}

/* Header */
.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.dashboard-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.health-badge {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 12px;
  font-weight: 700;
}

.health-good { background: #48bb78; }
.health-fair { background: #ed8936; }
.health-warning { background: #ecc94b; color: #744210; }
.health-critical { background: #f56565; }

.header-controls {
  display: flex;
  gap: 8px;
}

.btn-control {
  padding: 6px 12px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-control:hover {
  background: rgba(255, 255, 255, 0.3);
}

.btn-control.active {
  background: rgba(255, 255, 255, 0.4);
}

.btn-control.btn-danger:hover {
  background: #f56565;
}

/* Content */
.dashboard-content {
  padding: 16px;
  max-height: calc(80vh - 60px);
  overflow-y: auto;
}

/* Metrics Grid */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.metric-card {
  background: #f7fafc;
  border-radius: 6px;
  padding: 12px;
  border: 1px solid #e2e8f0;
}

.metric-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.metric-header h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: #2d3748;
}

.metric-icon {
  font-size: 18px;
}

.metric-value {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 8px;
}

.metric-value .unit {
  font-size: 12px;
  font-weight: 400;
  color: #718096;
  margin-left: 4px;
}

.metric-details {
  font-size: 11px;
  color: #718096;
  margin-bottom: 8px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  margin: 2px 0;
}

.metric-sparkline {
  margin-top: 8px;
  height: 40px;
}

/* Bottlenecks */
.bottlenecks-section {
  margin-bottom: 16px;
  padding: 12px;
  background: #fff5f5;
  border-radius: 6px;
  border: 1px solid #feb2b2;
}

.bottlenecks-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #c53030;
}

.bottleneck-item {
  background: white;
  padding: 10px;
  margin-bottom: 8px;
  border-radius: 4px;
  font-size: 12px;
}

.bottleneck-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-weight: 600;
}

.bottleneck-component {
  color: #2d3748;
}

.bottleneck-impact {
  color: #e53e3e;
}

.bottleneck-description {
  margin: 4px 0;
  color: #4a5568;
}

.bottleneck-recommendation {
  margin: 4px 0;
  color: #2c5282;
  font-style: italic;
}

/* Recommendations */
.recommendations-section {
  margin-bottom: 16px;
  padding: 12px;
  background: #fffaf0;
  border-radius: 6px;
  border: 1px solid #fbd38d;
}

.recommendations-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #744210;
}

.recommendation-item {
  background: white;
  padding: 10px;
  margin-bottom: 8px;
  border-radius: 4px;
  font-size: 12px;
  border-left: 3px solid #ed8936;
}

.recommendation-item.severity-critical {
  border-left-color: #e53e3e;
}

.recommendation-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-weight: 600;
}

.recommendation-category {
  color: #2d3748;
  text-transform: capitalize;
}

.recommendation-severity {
  color: #ed8936;
  text-transform: uppercase;
  font-size: 10px;
}

.recommendation-issue {
  margin: 4px 0;
  color: #4a5568;
}

.recommendation-suggestion {
  margin: 4px 0;
  color: #2c5282;
}

.recommendation-values {
  margin-top: 6px;
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: #718096;
}

/* Historical Chart */
.historical-section {
  margin-top: 16px;
  padding: 12px;
  background: #f7fafc;
  border-radius: 6px;
}

.historical-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #2d3748;
}

/* Minimized View */
.dashboard-minimized {
  padding: 12px 16px;
}

.minimized-metrics {
  display: flex;
  gap: 16px;
}

.mini-metric {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.mini-metric span {
  color: #718096;
}

.mini-metric strong {
  font-size: 14px;
}
</style>
