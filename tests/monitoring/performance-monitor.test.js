/**
 * Performance Monitor Tests
 */

const PerformanceMonitor = require('../../src/monitoring/performance-monitor');

describe('PerformanceMonitor', () => {
  let monitor;

  beforeEach(() => {
    monitor = new PerformanceMonitor({
      metrics: { interval: 1000, retentionPeriod: 60000 }
    });
  });

  afterEach(() => {
    monitor.shutdown();
  });

  describe('Layer Processing Tracking', () => {
    test('tracks layer processing metrics', () => {
      const record = monitor.trackLayerProcessing('layer01_ingestion', 'doc-123', {
        latency: 250,
        memory_usage: 50 * 1024 * 1024,
        success: true
      });

      expect(record).toMatchObject({
        layerId: 'layer01_ingestion',
        documentId: 'doc-123',
        latency: 250,
        success: true
      });
      expect(record.efficiency).toBeGreaterThan(0);
      expect(record.deviation).toBeGreaterThanOrEqual(0);
    });

    test('stores metrics in time-series', () => {
      monitor.trackLayerProcessing('layer01_ingestion', 'doc-1', { latency: 100 });
      monitor.trackLayerProcessing('layer01_ingestion', 'doc-2', { latency: 150 });

      const metrics = monitor.metrics.layers.get('layer01_ingestion');
      expect(metrics).toHaveLength(2);
      expect(metrics[0].latency).toBe(100);
      expect(metrics[1].latency).toBe(150);
    });

    test('emits layer:processed event', (done) => {
      monitor.on('layer:processed', (record) => {
        expect(record.layerId).toBe('layer01_ingestion');
        done();
      });

      monitor.trackLayerProcessing('layer01_ingestion', 'doc-123', { latency: 200 });
    });
  });

  describe('API Request Tracking', () => {
    test('tracks API requests', () => {
      const record = monitor.trackApiRequest('/api/documents', 'POST', 201, 150, {
        userId: 'user-123'
      });

      expect(record).toMatchObject({
        endpoint: '/api/documents',
        method: 'POST',
        statusCode: 201,
        latency: 150,
        success: true
      });
    });

    test('detects slow requests', (done) => {
      monitor.on('alert:triggered', (alert) => {
        expect(alert.id).toBe('high_latency');
        expect(alert.severity).toBe('critical');
        done();
      });

      monitor.trackApiRequest('/api/slow', 'GET', 200, 1500);
    });

    test('calculates success rate correctly', () => {
      monitor.trackApiRequest('/api/test', 'GET', 200, 100);
      monitor.trackApiRequest('/api/test', 'GET', 200, 120);
      monitor.trackApiRequest('/api/test', 'GET', 500, 80);

      const metrics = monitor.metrics.api.get('GET:/api/test');
      expect(metrics).toHaveLength(3);

      const successCount = metrics.filter(m => m.success).length;
      expect(successCount).toBe(2);
    });
  });

  describe('Database Query Tracking', () => {
    test('tracks database queries', () => {
      const record = monitor.trackDatabaseQuery('neo4j', 'cypher_query', 50, {
        query: 'MATCH (n) RETURN n'
      });

      expect(record).toMatchObject({
        database: 'neo4j',
        queryType: 'cypher_query',
        latency: 50
      });
    });

    test('stores queries by database and type', () => {
      monitor.trackDatabaseQuery('neo4j', 'read', 30);
      monitor.trackDatabaseQuery('neo4j', 'write', 80);
      monitor.trackDatabaseQuery('postgres', 'read', 20);

      expect(monitor.metrics.database.get('neo4j:read')).toHaveLength(1);
      expect(monitor.metrics.database.get('neo4j:write')).toHaveLength(1);
      expect(monitor.metrics.database.get('postgres:read')).toHaveLength(1);
    });
  });

  describe('Request/Processing Tracking', () => {
    test('starts and ends tracking', () => {
      const tracker = monitor.startTracking('request', 'req-123', {
        endpoint: '/api/test'
      });

      expect(tracker.id).toBe('req-123');
      expect(tracker.type).toBe('request');
      expect(monitor.activeRequests.has('req-123')).toBe(true);

      const record = monitor.endTracking('request', 'req-123', {
        endpoint: '/api/test',
        method: 'GET',
        statusCode: 200
      });

      expect(record).toBeDefined();
      expect(record.duration).toBeGreaterThanOrEqual(0);
      expect(monitor.activeRequests.has('req-123')).toBe(false);
    });

    test('handles processing tracking', () => {
      monitor.startTracking('processing', 'proc-456', { layerId: 'layer01_ingestion' });
      expect(monitor.activeProcessing.has('proc-456')).toBe(true);

      monitor.endTracking('processing', 'proc-456', {
        layerId: 'layer01_ingestion',
        success: true
      });

      expect(monitor.activeProcessing.has('proc-456')).toBe(false);
    });
  });

  describe('System Metrics Collection', () => {
    test('collects system resource metrics', () => {
      const metrics = monitor._collectSystemMetrics();

      expect(metrics).toHaveProperty('cpu');
      expect(metrics).toHaveProperty('memory');
      expect(metrics).toHaveProperty('active');

      expect(metrics.memory.usagePercent).toBeGreaterThan(0);
      expect(metrics.memory.usagePercent).toBeLessThanOrEqual(100);
    });
  });

  describe('Aggregation', () => {
    beforeEach(() => {
      // Add sample data
      for (let i = 0; i < 10; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `doc-${i}`, {
          latency: 100 + i * 10,
          memory_usage: 50 * 1024 * 1024
        });
      }

      monitor.trackApiRequest('/api/test', 'GET', 200, 100);
      monitor.trackApiRequest('/api/test', 'GET', 200, 150);
      monitor.trackApiRequest('/api/test', 'GET', 500, 200);
    });

    test('calculates layer aggregates', () => {
      const aggregates = monitor._calculateAggregates();

      expect(aggregates.layers).toHaveProperty('layer01_ingestion');

      const layerAgg = aggregates.layers.layer01_ingestion;
      expect(layerAgg.count).toBe(10);
      expect(layerAgg.throughput).toBeGreaterThan(0);
      expect(layerAgg.latency).toHaveProperty('p50');
      expect(layerAgg.latency).toHaveProperty('p95');
      expect(layerAgg.latency).toHaveProperty('p99');
    });

    test('calculates API aggregates', () => {
      const aggregates = monitor._calculateAggregates();

      expect(aggregates.api).toHaveProperty('GET:/api/test');

      const apiAgg = aggregates.api['GET:/api/test'];
      expect(apiAgg.count).toBe(3);
      expect(apiAgg.success_rate).toBeCloseTo(2 / 3);
    });

    test('emits aggregates:calculated event', (done) => {
      monitor.on('aggregates:calculated', (aggregates) => {
        expect(aggregates).toHaveProperty('layers');
        expect(aggregates).toHaveProperty('api');
        done();
      });

      monitor._calculateAggregates();
    });
  });

  describe('Bottleneck Detection', () => {
    test('detects performance bottlenecks', () => {
      // Add baseline data
      for (let i = 0; i < 20; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `doc-${i}`, {
          latency: 100
        });
      }

      // Add slow samples
      for (let i = 0; i < 10; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `slow-${i}`, {
          latency: 600 // 6x baseline
        });
      }

      const bottlenecks = monitor._detectBottlenecks();

      expect(bottlenecks.length).toBeGreaterThan(0);
      expect(bottlenecks[0]).toMatchObject({
        type: 'layer',
        id: 'layer01_ingestion',
        severity: expect.any(String)
      });
    });

    test('generates recommendations for bottlenecks', () => {
      for (let i = 0; i < 10; i++) {
        monitor.trackLayerProcessing('layer10_embeddings', `doc-${i}`, {
          latency: 5000
        });
      }

      const bottlenecks = monitor._detectBottlenecks();

      if (bottlenecks.length > 0) {
        expect(bottlenecks[0].recommendation).toBeDefined();
        expect(typeof bottlenecks[0].recommendation).toBe('string');
      }
    });

    test('emits bottleneck:detected event', (done) => {
      monitor.on('bottleneck:detected', (bottleneck) => {
        expect(bottleneck.type).toBe('layer');
        done();
      });

      // Add slow data
      for (let i = 0; i < 10; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `doc-${i}`, {
          latency: 2000
        });
      }

      monitor._detectBottlenecks();
    });
  });

  describe('Alert Management', () => {
    test('respects alert cooldowns', () => {
      const alertId = 'test_alert';
      let alertCount = 0;

      monitor.on('alert:triggered', () => {
        alertCount++;
      });

      // Trigger same alert twice
      monitor._triggerAlert(alertId, 'high', { test: 1 });
      monitor._triggerAlert(alertId, 'high', { test: 2 });

      // Should only fire once due to cooldown
      expect(alertCount).toBe(1);
    });

    test('stores alert state', () => {
      monitor._triggerAlert('test_alert', 'critical', { value: 100 });

      expect(monitor.alertState.has('test_alert')).toBe(true);

      const alert = monitor.alertState.get('test_alert');
      expect(alert.severity).toBe('critical');
      expect(alert.data.value).toBe(100);
    });
  });

  describe('Percentile Calculations', () => {
    test('calculates percentiles correctly', () => {
      const values = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      const percentiles = monitor._calculatePercentiles(values);

      expect(percentiles.p50).toBe(50);
      // p95 of 10 values should be 95th percentile = index 9 (ceiling) = 100
      expect(percentiles.p95).toBeGreaterThanOrEqual(90);
      expect(percentiles.p99).toBeGreaterThanOrEqual(95);
    });

    test('handles empty values', () => {
      const percentiles = monitor._calculatePercentiles([]);

      expect(percentiles.p50).toBe(0);
      expect(percentiles.p95).toBe(0);
    });

    test('handles single value', () => {
      const percentiles = monitor._calculatePercentiles([42]);

      expect(percentiles.p50).toBe(42);
      expect(percentiles.p99).toBe(42);
    });
  });

  describe('Snapshot', () => {
    test('returns complete snapshot', () => {
      monitor.trackLayerProcessing('layer01_ingestion', 'doc-1', { latency: 100 });
      monitor.trackApiRequest('/api/test', 'GET', 200, 50);

      const snapshot = monitor.getSnapshot();

      expect(snapshot).toHaveProperty('timestamp');
      expect(snapshot).toHaveProperty('uptime');
      expect(snapshot).toHaveProperty('stats');
      expect(snapshot).toHaveProperty('aggregates');
      expect(snapshot).toHaveProperty('health');
      expect(snapshot).toHaveProperty('active');
    });

    test('calculates health score', () => {
      const snapshot = monitor.getSnapshot();

      expect(snapshot.health).toHaveProperty('score');
      expect(snapshot.health).toHaveProperty('status');
      expect(snapshot.health.score).toBeGreaterThanOrEqual(0);
      expect(snapshot.health.score).toBeLessThanOrEqual(100);
      expect(['healthy', 'degraded', 'warning', 'critical']).toContain(snapshot.health.status);
    });
  });

  describe('Insights', () => {
    test('generates insights with trends', () => {
      // Add trending data
      for (let i = 0; i < 20; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `doc-${i}`, {
          latency: 100 + i * 10 // Increasing trend
        });
      }

      const insights = monitor.getInsights(3600000);

      expect(insights).toHaveProperty('recommendations');
      expect(insights).toHaveProperty('trends');
      expect(insights).toHaveProperty('anomalies');
    });

    test('provides actionable recommendations', () => {
      for (let i = 0; i < 15; i++) {
        monitor.trackLayerProcessing('layer01_ingestion', `doc-${i}`, {
          latency: 100 + i * 50 // Strong increasing trend
        });
      }

      const insights = monitor.getInsights();

      if (insights.recommendations.length > 0) {
        expect(insights.recommendations[0]).toHaveProperty('target');
        expect(insights.recommendations[0]).toHaveProperty('issue');
        expect(insights.recommendations[0]).toHaveProperty('recommendation');
        expect(insights.recommendations[0]).toHaveProperty('priority');
      }
    });
  });

  describe('Cleanup', () => {
    test('cleans up old metrics', () => {
      // Add old metric
      const oldTimestamp = Date.now() - (100 * 24 * 60 * 60 * 1000); // 100 days ago
      monitor.metrics.layers.set('test_layer', [
        { timestamp: oldTimestamp, latency: 100 }
      ]);

      // Add recent metric
      monitor.trackLayerProcessing('test_layer', 'doc-1', { latency: 150 });

      monitor._cleanupOldMetrics();

      const metrics = monitor.metrics.layers.get('test_layer');
      expect(metrics).toHaveLength(1);
      expect(metrics[0].latency).toBe(150);
    });

    test('emits cleanup:completed event', (done) => {
      monitor.on('cleanup:completed', (result) => {
        expect(result).toHaveProperty('removed');
        expect(result).toHaveProperty('cutoff');
        done();
      });

      monitor._cleanupOldMetrics();
    });
  });

  describe('Export', () => {
    test('exports metrics as JSON', () => {
      monitor.trackLayerProcessing('layer01_ingestion', 'doc-1', { latency: 100 });

      const exported = monitor.exportMetrics('json');

      expect(exported).toHaveProperty('timestamp');
      expect(exported).toHaveProperty('stats');
      expect(exported).toHaveProperty('aggregates');
    });

    test('exports metrics as Prometheus format', () => {
      monitor.trackLayerProcessing('layer01_ingestion', 'doc-1', { latency: 100 });

      const exported = monitor.exportMetrics('prometheus');

      expect(typeof exported).toBe('string');
      expect(exported).toContain('# HELP');
      expect(exported).toContain('# TYPE');
      expect(exported).toContain('synapse_');
    });
  });
});
