/**
 * Knowledge Graph Explorer Performance Monitor
 *
 * Tracks and analyzes performance metrics for:
 * - Component render times
 * - Neo4j query performance
 * - API response times
 * - Graph rendering bottlenecks
 * - Memory usage
 *
 * Performance Targets:
 * - Initial load: <2s for 100-node graph
 * - Graph interaction: 60 FPS sustained
 * - API response: <500ms for queries
 * - Memory: <100MB for 1000-node graph
 */

const EventEmitter = require('events');

class KnowledgeGraphPerformanceMonitor extends EventEmitter {
  constructor(options = {}) {
    super();

    this.config = {
      sampleRate: options.sampleRate || 1.0, // Sample 100% of interactions
      metricsRetention: options.metricsRetention || 90 * 24 * 60 * 60 * 1000, // 90 days
      alertThresholds: {
        renderTime: 500, // ms
        apiResponseTime: 500, // ms
        fps: 60,
        memoryUsage: 100 * 1024 * 1024, // 100MB
        queryTime: 300, // ms
        graphLoadTime: 2000 // ms for 100 nodes
      },
      ...options
    };

    // Metrics storage
    this.metrics = {
      renders: [],
      queries: [],
      apiCalls: [],
      interactions: [],
      memory: [],
      fps: [],
      bottlenecks: []
    };

    // Real-time statistics
    this.stats = {
      totalRenders: 0,
      totalQueries: 0,
      totalApiCalls: 0,
      avgRenderTime: 0,
      avgQueryTime: 0,
      avgApiResponseTime: 0,
      currentFps: 60,
      peakMemory: 0,
      bottleneckCount: 0
    };

    // Performance marks for Web Performance API
    this.marks = new Map();

    // Start monitoring
    this._startMonitoring();
  }

  // ==================== Component Render Tracking ====================

  /**
   * Track component render performance
   */
  trackRender(componentName, renderData) {
    const timestamp = Date.now();
    const metric = {
      timestamp,
      component: componentName,
      duration: renderData.duration,
      nodeCount: renderData.nodeCount || 0,
      edgeCount: renderData.edgeCount || 0,
      renderType: renderData.renderType || 'full', // full, incremental, update
      phase: renderData.phase || 'mount' // mount, update, unmount
    };

    this.metrics.renders.push(metric);
    this.stats.totalRenders++;

    // Update average
    this._updateAverage('avgRenderTime', metric.duration);

    // Check threshold
    if (metric.duration > this.config.alertThresholds.renderTime) {
      this._recordBottleneck('render', {
        component: componentName,
        duration: metric.duration,
        nodeCount: metric.nodeCount,
        message: `Slow render: ${metric.duration}ms (threshold: ${this.config.alertThresholds.renderTime}ms)`
      });
    }

    // Emit event
    this.emit('render', metric);

    // Cleanup old metrics
    this._cleanupMetrics('renders');

    return metric;
  }

  /**
   * Start tracking component render
   */
  startRender(componentName) {
    const markName = `render-${componentName}-${Date.now()}`;
    this.marks.set(componentName, markName);

    if (typeof performance !== 'undefined') {
      performance.mark(markName);
    }

    return markName;
  }

  /**
   * End tracking component render
   */
  endRender(componentName, renderData = {}) {
    const markName = this.marks.get(componentName);
    let duration = 0;

    if (typeof performance !== 'undefined' && markName) {
      const endMark = `${markName}-end`;
      performance.mark(endMark);

      try {
        const measure = performance.measure(
          `${componentName}-render`,
          markName,
          endMark
        );
        duration = measure.duration;
      } catch (e) {
        console.warn('Performance measurement failed:', e);
      }
    }

    this.marks.delete(componentName);

    return this.trackRender(componentName, {
      ...renderData,
      duration
    });
  }

  // ==================== Neo4j Query Tracking ====================

  /**
   * Track Neo4j query performance
   */
  trackQuery(queryData) {
    const timestamp = Date.now();
    const metric = {
      timestamp,
      query: queryData.query || 'unknown',
      queryType: queryData.queryType || 'unknown', // search, traverse, aggregate
      duration: queryData.duration,
      resultCount: queryData.resultCount || 0,
      cacheHit: queryData.cacheHit || false,
      parameters: queryData.parameters || {}
    };

    this.metrics.queries.push(metric);
    this.stats.totalQueries++;

    // Update average
    this._updateAverage('avgQueryTime', metric.duration);

    // Check threshold
    if (metric.duration > this.config.alertThresholds.queryTime) {
      this._recordBottleneck('query', {
        query: metric.query,
        duration: metric.duration,
        resultCount: metric.resultCount,
        message: `Slow query: ${metric.duration}ms (threshold: ${this.config.alertThresholds.queryTime}ms)`
      });
    }

    // Emit event
    this.emit('query', metric);

    // Cleanup old metrics
    this._cleanupMetrics('queries');

    return metric;
  }

  /**
   * Start tracking Neo4j query
   */
  startQuery(queryType, query) {
    const markName = `query-${queryType}-${Date.now()}`;

    if (typeof performance !== 'undefined') {
      performance.mark(markName);
    }

    return {
      markName,
      startTime: Date.now(),
      queryType,
      query
    };
  }

  /**
   * End tracking Neo4j query
   */
  endQuery(queryHandle, resultCount = 0, cacheHit = false) {
    let duration = Date.now() - queryHandle.startTime;

    if (typeof performance !== 'undefined') {
      const endMark = `${queryHandle.markName}-end`;
      performance.mark(endMark);

      try {
        const measure = performance.measure(
          `${queryHandle.queryType}-query`,
          queryHandle.markName,
          endMark
        );
        duration = measure.duration;
      } catch (e) {
        console.warn('Performance measurement failed:', e);
      }
    }

    return this.trackQuery({
      query: queryHandle.query,
      queryType: queryHandle.queryType,
      duration,
      resultCount,
      cacheHit
    });
  }

  // ==================== API Response Tracking ====================

  /**
   * Track API response performance
   */
  trackApiCall(apiData) {
    const timestamp = Date.now();
    const metric = {
      timestamp,
      endpoint: apiData.endpoint,
      method: apiData.method || 'GET',
      duration: apiData.duration,
      statusCode: apiData.statusCode,
      cacheHit: apiData.cacheHit || false,
      payloadSize: apiData.payloadSize || 0
    };

    this.metrics.apiCalls.push(metric);
    this.stats.totalApiCalls++;

    // Update average
    this._updateAverage('avgApiResponseTime', metric.duration);

    // Check threshold
    if (metric.duration > this.config.alertThresholds.apiResponseTime) {
      this._recordBottleneck('api', {
        endpoint: metric.endpoint,
        duration: metric.duration,
        statusCode: metric.statusCode,
        message: `Slow API call: ${metric.duration}ms (threshold: ${this.config.alertThresholds.apiResponseTime}ms)`
      });
    }

    // Emit event
    this.emit('apiCall', metric);

    // Cleanup old metrics
    this._cleanupMetrics('apiCalls');

    return metric;
  }

  // ==================== Graph Interaction Tracking ====================

  /**
   * Track graph interaction performance (zoom, pan, node click)
   */
  trackInteraction(interactionData) {
    const timestamp = Date.now();
    const metric = {
      timestamp,
      type: interactionData.type, // zoom, pan, click, drag
      duration: interactionData.duration,
      fps: interactionData.fps || 60,
      nodeCount: interactionData.nodeCount || 0
    };

    this.metrics.interactions.push(metric);

    // Update current FPS
    this.stats.currentFps = metric.fps;

    // Check FPS threshold
    if (metric.fps < this.config.alertThresholds.fps) {
      this._recordBottleneck('interaction', {
        type: metric.type,
        fps: metric.fps,
        nodeCount: metric.nodeCount,
        message: `Low FPS during ${metric.type}: ${metric.fps} FPS (threshold: ${this.config.alertThresholds.fps} FPS)`
      });
    }

    // Emit event
    this.emit('interaction', metric);

    // Cleanup old metrics
    this._cleanupMetrics('interactions');

    return metric;
  }

  // ==================== Memory Tracking ====================

  /**
   * Track memory usage
   */
  trackMemory(memoryData = {}) {
    const timestamp = Date.now();

    let memoryUsage = 0;

    // Try to get actual memory usage
    if (typeof performance !== 'undefined' && performance.memory) {
      memoryUsage = performance.memory.usedJSHeapSize;
    } else if (memoryData.usage) {
      memoryUsage = memoryData.usage;
    }

    const metric = {
      timestamp,
      usage: memoryUsage,
      nodeCount: memoryData.nodeCount || 0,
      edgeCount: memoryData.edgeCount || 0
    };

    this.metrics.memory.push(metric);

    // Update peak memory
    if (memoryUsage > this.stats.peakMemory) {
      this.stats.peakMemory = memoryUsage;
    }

    // Check threshold
    if (memoryUsage > this.config.alertThresholds.memoryUsage) {
      this._recordBottleneck('memory', {
        usage: memoryUsage,
        nodeCount: metric.nodeCount,
        message: `High memory usage: ${(memoryUsage / 1024 / 1024).toFixed(2)}MB (threshold: ${(this.config.alertThresholds.memoryUsage / 1024 / 1024).toFixed(2)}MB)`
      });
    }

    // Emit event
    this.emit('memory', metric);

    // Cleanup old metrics
    this._cleanupMetrics('memory');

    return metric;
  }

  // ==================== FPS Tracking ====================

  /**
   * Start FPS monitoring
   */
  startFpsMonitoring() {
    if (this._fpsMonitoringActive) return;

    this._fpsMonitoringActive = true;
    this._fpsFrames = 0;
    this._fpsLastTime = Date.now();

    const measureFps = () => {
      if (!this._fpsMonitoringActive) return;

      this._fpsFrames++;
      const currentTime = Date.now();
      const elapsed = currentTime - this._fpsLastTime;

      if (elapsed >= 1000) {
        const fps = Math.round((this._fpsFrames * 1000) / elapsed);

        this.metrics.fps.push({
          timestamp: currentTime,
          fps
        });

        this.stats.currentFps = fps;

        // Check threshold
        if (fps < this.config.alertThresholds.fps) {
          this._recordBottleneck('fps', {
            fps,
            message: `Low FPS: ${fps} FPS (threshold: ${this.config.alertThresholds.fps} FPS)`
          });
        }

        this.emit('fps', { fps, timestamp: currentTime });

        this._fpsFrames = 0;
        this._fpsLastTime = currentTime;

        // Cleanup old metrics
        this._cleanupMetrics('fps');
      }

      requestAnimationFrame(measureFps);
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(measureFps);
    }
  }

  /**
   * Stop FPS monitoring
   */
  stopFpsMonitoring() {
    this._fpsMonitoringActive = false;
  }

  // ==================== Bottleneck Detection ====================

  /**
   * Record performance bottleneck
   */
  _recordBottleneck(type, data) {
    const bottleneck = {
      timestamp: Date.now(),
      type,
      severity: this._calculateSeverity(type, data),
      ...data
    };

    this.metrics.bottlenecks.push(bottleneck);
    this.stats.bottleneckCount++;

    this.emit('bottleneck', bottleneck);

    // Cleanup old bottlenecks
    this._cleanupMetrics('bottlenecks');

    return bottleneck;
  }

  /**
   * Calculate bottleneck severity
   */
  _calculateSeverity(type, data) {
    const thresholds = this.config.alertThresholds;

    switch (type) {
      case 'render':
        if (data.duration > thresholds.renderTime * 3) return 'critical';
        if (data.duration > thresholds.renderTime * 2) return 'high';
        return 'medium';

      case 'query':
        if (data.duration > thresholds.queryTime * 3) return 'critical';
        if (data.duration > thresholds.queryTime * 2) return 'high';
        return 'medium';

      case 'api':
        if (data.duration > thresholds.apiResponseTime * 3) return 'critical';
        if (data.duration > thresholds.apiResponseTime * 2) return 'high';
        return 'medium';

      case 'fps':
        if (data.fps < 30) return 'critical';
        if (data.fps < 45) return 'high';
        return 'medium';

      case 'memory':
        if (data.usage > thresholds.memoryUsage * 2) return 'critical';
        if (data.usage > thresholds.memoryUsage * 1.5) return 'high';
        return 'medium';

      default:
        return 'low';
    }
  }

  // ==================== Statistics & Reporting ====================

  /**
   * Get current performance statistics
   */
  getStatistics() {
    const now = Date.now();
    const last5Min = now - 5 * 60 * 1000;

    // Calculate recent metrics
    const recentRenders = this.metrics.renders.filter(m => m.timestamp > last5Min);
    const recentQueries = this.metrics.queries.filter(m => m.timestamp > last5Min);
    const recentApiCalls = this.metrics.apiCalls.filter(m => m.timestamp > last5Min);
    const recentBottlenecks = this.metrics.bottlenecks.filter(m => m.timestamp > last5Min);

    return {
      // Overall stats
      overall: {
        totalRenders: this.stats.totalRenders,
        totalQueries: this.stats.totalQueries,
        totalApiCalls: this.stats.totalApiCalls,
        avgRenderTime: this.stats.avgRenderTime,
        avgQueryTime: this.stats.avgQueryTime,
        avgApiResponseTime: this.stats.avgApiResponseTime,
        currentFps: this.stats.currentFps,
        peakMemory: this.stats.peakMemory,
        bottleneckCount: this.stats.bottleneckCount
      },

      // Recent stats (last 5 minutes)
      recent: {
        renders: recentRenders.length,
        avgRenderTime: this._calculateAverage(recentRenders, 'duration'),
        queries: recentQueries.length,
        avgQueryTime: this._calculateAverage(recentQueries, 'duration'),
        apiCalls: recentApiCalls.length,
        avgApiResponseTime: this._calculateAverage(recentApiCalls, 'duration'),
        bottlenecks: recentBottlenecks.length
      },

      // Performance grades
      grades: this._calculateGrades(),

      // Recommendations
      recommendations: this._generateRecommendations()
    };
  }

  /**
   * Calculate performance grades
   */
  _calculateGrades() {
    const grades = {};
    const thresholds = this.config.alertThresholds;

    // Render performance
    if (this.stats.avgRenderTime <= thresholds.renderTime * 0.5) {
      grades.render = 'A';
    } else if (this.stats.avgRenderTime <= thresholds.renderTime) {
      grades.render = 'B';
    } else if (this.stats.avgRenderTime <= thresholds.renderTime * 2) {
      grades.render = 'C';
    } else {
      grades.render = 'F';
    }

    // Query performance
    if (this.stats.avgQueryTime <= thresholds.queryTime * 0.5) {
      grades.query = 'A';
    } else if (this.stats.avgQueryTime <= thresholds.queryTime) {
      grades.query = 'B';
    } else if (this.stats.avgQueryTime <= thresholds.queryTime * 2) {
      grades.query = 'C';
    } else {
      grades.query = 'F';
    }

    // API performance
    if (this.stats.avgApiResponseTime <= thresholds.apiResponseTime * 0.5) {
      grades.api = 'A';
    } else if (this.stats.avgApiResponseTime <= thresholds.apiResponseTime) {
      grades.api = 'B';
    } else if (this.stats.avgApiResponseTime <= thresholds.apiResponseTime * 2) {
      grades.api = 'C';
    } else {
      grades.api = 'F';
    }

    // FPS performance
    if (this.stats.currentFps >= 60) {
      grades.fps = 'A';
    } else if (this.stats.currentFps >= 45) {
      grades.fps = 'B';
    } else if (this.stats.currentFps >= 30) {
      grades.fps = 'C';
    } else {
      grades.fps = 'F';
    }

    // Memory usage
    const memoryThreshold = this.config.alertThresholds.memoryUsage;
    if (this.stats.peakMemory <= memoryThreshold * 0.5) {
      grades.memory = 'A';
    } else if (this.stats.peakMemory <= memoryThreshold) {
      grades.memory = 'B';
    } else if (this.stats.peakMemory <= memoryThreshold * 1.5) {
      grades.memory = 'C';
    } else {
      grades.memory = 'F';
    }

    return grades;
  }

  /**
   * Generate optimization recommendations
   */
  _generateRecommendations() {
    const recommendations = [];
    const thresholds = this.config.alertThresholds;

    // Render recommendations
    if (this.stats.avgRenderTime > thresholds.renderTime) {
      recommendations.push({
        category: 'render',
        priority: 'high',
        issue: `Average render time (${this.stats.avgRenderTime.toFixed(2)}ms) exceeds threshold (${thresholds.renderTime}ms)`,
        suggestions: [
          'Use Canvas rendering for large graphs (>500 nodes)',
          'Implement virtualization for off-screen nodes',
          'Enable incremental rendering',
          'Reduce visual complexity (shadows, effects)'
        ]
      });
    }

    // Query recommendations
    if (this.stats.avgQueryTime > thresholds.queryTime) {
      recommendations.push({
        category: 'query',
        priority: 'high',
        issue: `Average query time (${this.stats.avgQueryTime.toFixed(2)}ms) exceeds threshold (${thresholds.queryTime}ms)`,
        suggestions: [
          'Add indexes on frequently queried properties',
          'Implement query result caching (Redis)',
          'Optimize Cypher queries (use EXPLAIN/PROFILE)',
          'Limit result set sizes',
          'Use query batching for multiple operations'
        ]
      });
    }

    // API recommendations
    if (this.stats.avgApiResponseTime > thresholds.apiResponseTime) {
      recommendations.push({
        category: 'api',
        priority: 'high',
        issue: `Average API response time (${this.stats.avgApiResponseTime.toFixed(2)}ms) exceeds threshold (${thresholds.apiResponseTime}ms)`,
        suggestions: [
          'Enable response caching (Redis, 5-min TTL)',
          'Implement pagination for large datasets',
          'Use HTTP/2 for multiplexing',
          'Add CDN for static assets',
          'Optimize database queries'
        ]
      });
    }

    // FPS recommendations
    if (this.stats.currentFps < thresholds.fps) {
      recommendations.push({
        category: 'fps',
        priority: 'critical',
        issue: `Current FPS (${this.stats.currentFps}) below target (${thresholds.fps} FPS)`,
        suggestions: [
          'Switch to Canvas rendering for better performance',
          'Reduce animation complexity',
          'Throttle interaction handlers',
          'Use requestAnimationFrame for smooth animations',
          'Implement level-of-detail (LOD) rendering'
        ]
      });
    }

    // Memory recommendations
    if (this.stats.peakMemory > thresholds.memoryUsage) {
      const memoryMB = (this.stats.peakMemory / 1024 / 1024).toFixed(2);
      const thresholdMB = (thresholds.memoryUsage / 1024 / 1024).toFixed(2);

      recommendations.push({
        category: 'memory',
        priority: 'high',
        issue: `Peak memory usage (${memoryMB}MB) exceeds threshold (${thresholdMB}MB)`,
        suggestions: [
          'Implement node/edge pooling (reuse objects)',
          'Lazy load graph data (load on demand)',
          'Clear unused data structures',
          'Optimize data serialization',
          'Use WeakMap/WeakSet for caching'
        ]
      });
    }

    // Bottleneck recommendations
    const recentBottlenecks = this.metrics.bottlenecks.filter(
      b => b.timestamp > Date.now() - 5 * 60 * 1000
    );

    if (recentBottlenecks.length > 10) {
      const bottleneckTypes = {};
      recentBottlenecks.forEach(b => {
        bottleneckTypes[b.type] = (bottleneckTypes[b.type] || 0) + 1;
      });

      const topBottleneck = Object.entries(bottleneckTypes)
        .sort((a, b) => b[1] - a[1])[0];

      recommendations.push({
        category: 'bottleneck',
        priority: 'high',
        issue: `${recentBottlenecks.length} performance bottlenecks detected in last 5 minutes`,
        suggestions: [
          `Focus on optimizing ${topBottleneck[0]} operations (${topBottleneck[1]} occurrences)`,
          'Review slow queries in Neo4j query logs',
          'Profile rendering with Chrome DevTools',
          'Consider database query optimization'
        ]
      });
    }

    return recommendations;
  }

  /**
   * Get detailed metrics for a specific category
   */
  getMetrics(category, timeRange = 5 * 60 * 1000) {
    const now = Date.now();
    const cutoff = now - timeRange;

    if (!this.metrics[category]) {
      return [];
    }

    return this.metrics[category].filter(m => m.timestamp > cutoff);
  }

  /**
   * Get all bottlenecks
   */
  getBottlenecks(timeRange = 5 * 60 * 1000) {
    return this.getMetrics('bottlenecks', timeRange);
  }

  // ==================== Helper Methods ====================

  /**
   * Update running average
   */
  _updateAverage(statKey, value) {
    const count = this.stats[statKey.replace('avg', 'total')];
    const currentAvg = this.stats[statKey];
    this.stats[statKey] = ((currentAvg * (count - 1)) + value) / count;
  }

  /**
   * Calculate average from metrics array
   */
  _calculateAverage(metrics, field) {
    if (metrics.length === 0) return 0;
    const sum = metrics.reduce((acc, m) => acc + m[field], 0);
    return sum / metrics.length;
  }

  /**
   * Cleanup old metrics
   */
  _cleanupMetrics(category) {
    const cutoff = Date.now() - this.config.metricsRetention;
    this.metrics[category] = this.metrics[category].filter(
      m => m.timestamp > cutoff
    );
  }

  /**
   * Start monitoring interval
   */
  _startMonitoring() {
    // Memory monitoring
    setInterval(() => {
      this.trackMemory();
    }, 30000); // Every 30 seconds

    // Start FPS monitoring
    if (typeof requestAnimationFrame !== 'undefined') {
      this.startFpsMonitoring();
    }
  }

  /**
   * Export metrics for external storage
   */
  exportMetrics() {
    return {
      timestamp: Date.now(),
      stats: this.stats,
      metrics: {
        renders: this.metrics.renders.slice(-100),
        queries: this.metrics.queries.slice(-100),
        apiCalls: this.metrics.apiCalls.slice(-100),
        interactions: this.metrics.interactions.slice(-100),
        memory: this.metrics.memory.slice(-100),
        fps: this.metrics.fps.slice(-100),
        bottlenecks: this.metrics.bottlenecks.slice(-50)
      }
    };
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.metrics = {
      renders: [],
      queries: [],
      apiCalls: [],
      interactions: [],
      memory: [],
      fps: [],
      bottlenecks: []
    };

    this.stats = {
      totalRenders: 0,
      totalQueries: 0,
      totalApiCalls: 0,
      avgRenderTime: 0,
      avgQueryTime: 0,
      avgApiResponseTime: 0,
      currentFps: 60,
      peakMemory: 0,
      bottleneckCount: 0
    };
  }
}

module.exports = KnowledgeGraphPerformanceMonitor;
