/**
 * Neural Decay Visualization - API Integration Tests
 *
 * Tests all API endpoints, WebSocket connections, and Neo4j integration.
 * Target: 30 tests
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import WebSocket from 'ws';
import { app } from '@/server';
import { db } from '@/database';

describe('Decay API Integration', () => {
  let server;
  let testPathwayIds;

  beforeAll(async () => {
    server = app.listen(0);

    // Create test pathways in database
    const pathways = await db.query(`
      INSERT INTO knowledge.entities (id, name, type, properties) VALUES
        (gen_random_uuid(), 'Test Pathway 1', 'pathway', '{"strength": 0.8, "decay_rate": 0.01}'::jsonb),
        (gen_random_uuid(), 'Test Pathway 2', 'pathway', '{"strength": 0.3, "decay_rate": 0.02}'::jsonb),
        (gen_random_uuid(), 'Test Pathway 3', 'pathway', '{"strength": 0.6, "decay_rate": 0.015}'::jsonb)
      RETURNING id
    `);
    testPathwayIds = pathways.rows.map(r => r.id);
  });

  afterAll(async () => {
    // Cleanup test data
    await db.query(`DELETE FROM knowledge.entities WHERE id = ANY($1)`, [testPathwayIds]);
    server.close();
  });

  describe('GET /api/ui/decay', () => {
    it('should return decay data with pagination', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ limit: 10, page: 1 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('summary');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter by urgency level', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ urgency: 'high' });

      expect(response.status).toBe(200);
      expect(response.body.data.every(p => p.urgency === 'high')).toBe(true);
    });

    it('should filter by pathway type', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ pathway_type: 'memory_node' });

      expect(response.status).toBe(200);
      expect(response.body.data.every(p => p.pathway_type === 'memory_node')).toBe(true);
    });

    it('should apply threshold filtering', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ threshold: 0.5 });

      expect(response.status).toBe(200);
      expect(response.body.summary).toHaveProperty('pathways_at_risk');
    });

    it('should sort by current strength', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ sort: 'current_strength', order: 'desc' });

      expect(response.status).toBe(200);
      const data = response.body.data;

      for (let i = 0; i < data.length - 1; i++) {
        expect(data[i].current_strength).toBeGreaterThanOrEqual(data[i + 1].current_strength);
      }
    });

    it('should sort by urgency', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ sort: 'urgency', order: 'desc' });

      expect(response.status).toBe(200);
      // Verify urgency ordering (high > medium > low)
      const urgencyOrder = { high: 3, medium: 2, low: 1 };
      const data = response.body.data;

      for (let i = 0; i < data.length - 1; i++) {
        expect(urgencyOrder[data[i].urgency]).toBeGreaterThanOrEqual(urgencyOrder[data[i + 1].urgency]);
      }
    });

    it('should include summary statistics', async () => {
      const response = await request(app)
        .get('/api/ui/decay');

      expect(response.status).toBe(200);
      expect(response.body.summary).toHaveProperty('total_pathways');
      expect(response.body.summary).toHaveProperty('high_urgency');
      expect(response.body.summary).toHaveProperty('medium_urgency');
      expect(response.body.summary).toHaveProperty('low_urgency');
      expect(response.body.summary).toHaveProperty('avg_current_strength');
      expect(response.body.summary).toHaveProperty('avg_decay_rate');
      expect(response.body.summary).toHaveProperty('pathways_at_risk');
    });

    it('should handle invalid urgency parameter', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ urgency: 'invalid' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should handle invalid threshold range', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ threshold: 1.5 });

      expect(response.status).toBe(400);
    });

    it('should respect pagination limits', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ limit: 5, page: 1 });

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeLessThanOrEqual(5);
      expect(response.body.pagination.limit).toBe(5);
    });
  });

  describe('GET /api/ui/decay/:id', () => {
    it('should return detailed decay information for pathway', async () => {
      const pathwayId = testPathwayIds[0];

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('pathway');
      expect(response.body).toHaveProperty('current_state');
      expect(response.body).toHaveProperty('predictions');
      expect(response.body).toHaveProperty('usage_history');
      expect(response.body).toHaveProperty('recommendations');
    });

    it('should include decay predictions for multiple time periods', async () => {
      const pathwayId = testPathwayIds[0];

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(response.body.predictions).toHaveProperty('days_1');
      expect(response.body.predictions).toHaveProperty('days_7');
      expect(response.body.predictions).toHaveProperty('days_30');
      expect(response.body.predictions).toHaveProperty('days_90');
      expect(response.body.predictions).toHaveProperty('days_365');
    });

    it('should return 404 for non-existent pathway', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';

      const response = await request(app)
        .get(`/api/ui/decay/${fakeId}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('PATHWAY_NOT_FOUND');
    });

    it('should calculate decay velocity', async () => {
      const pathwayId = testPathwayIds[0];

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(response.body.current_state).toHaveProperty('decay_velocity');
      expect(typeof response.body.current_state.decay_velocity).toBe('number');
    });

    it('should calculate half-life days', async () => {
      const pathwayId = testPathwayIds[0];

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(response.body.current_state).toHaveProperty('half_life_days');
      expect(response.body.current_state.half_life_days).toBeGreaterThan(0);
    });

    it('should provide intervention recommendations', async () => {
      const pathwayId = testPathwayIds[1]; // Critical pathway

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.recommendations)).toBe(true);
      expect(response.body.recommendations.length).toBeGreaterThan(0);
    });

    it('should determine urgency level', async () => {
      const pathwayId = testPathwayIds[0];

      const response = await request(app)
        .get(`/api/ui/decay/${pathwayId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('urgency');
      expect(['low', 'medium', 'high']).toContain(response.body.urgency);
    });
  });

  describe('POST /api/ui/decay/strengthen', () => {
    it('should strengthen multiple pathways', async () => {
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: testPathwayIds.slice(0, 2),
          boost_factor: 1.2,
          reason: 'test_strengthen'
        });

      expect(response.status).toBe(200);
      expect(response.body.strengthened_pathways).toBe(2);
      expect(Array.isArray(response.body.pathways)).toBe(true);
    });

    it('should validate pathway_ids parameter', async () => {
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          boost_factor: 1.2
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('errors');
    });

    it('should validate boost_factor range', async () => {
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: testPathwayIds,
          boost_factor: 5.0 // Out of range
        });

      expect(response.status).toBe(400);
    });

    it('should log strengthening activity', async () => {
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: [testPathwayIds[0]],
          boost_factor: 1.3
        });

      expect(response.status).toBe(200);

      // Verify activity logged in database
      const activity = await db.query(`
        SELECT * FROM analytics.user_activity
        WHERE activity_type = 'pathway_strengthen'
          AND resource_id = $1
        ORDER BY timestamp DESC
        LIMIT 1
      `, [testPathwayIds[0]]);

      expect(activity.rows.length).toBe(1);
    });

    it('should emit WebSocket event on strengthen', async (done) => {
      const ws = new WebSocket(`ws://localhost:${server.address().port}/api/decay/ws`);

      ws.on('message', (data) => {
        const event = JSON.parse(data);
        if (event.action === 'strengthened') {
          expect(event).toHaveProperty('pathway_id');
          expect(event).toHaveProperty('new_strength');
          expect(event).toHaveProperty('boost_factor');
          ws.close();
          done();
        }
      });

      ws.on('open', async () => {
        await request(app)
          .post('/api/ui/decay/strengthen')
          .send({
            pathway_ids: [testPathwayIds[0]],
            boost_factor: 1.2
          });
      });
    });
  });

  describe('GET /api/ui/decay/alerts', () => {
    it('should return decay alerts', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('alerts');
      expect(response.body).toHaveProperty('summary');
      expect(Array.isArray(response.body.alerts)).toBe(true);
    });

    it('should filter alerts by severity', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts')
        .query({ severity: 'high' });

      expect(response.status).toBe(200);
      expect(response.body.alerts.every(a => a.severity === 'high')).toBe(true);
    });

    it('should limit number of alerts', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts')
        .query({ limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.alerts.length).toBeLessThanOrEqual(10);
    });

    it('should include recommended actions in alerts', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts');

      expect(response.status).toBe(200);
      if (response.body.alerts.length > 0) {
        expect(response.body.alerts[0]).toHaveProperty('recommended_actions');
        expect(Array.isArray(response.body.alerts[0].recommended_actions)).toBe(true);
      }
    });

    it('should include alert summary statistics', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts');

      expect(response.status).toBe(200);
      expect(response.body.summary).toHaveProperty('total_alerts');
      expect(response.body.summary).toHaveProperty('high_severity');
      expect(response.body.summary).toHaveProperty('medium_severity');
      expect(response.body.summary).toHaveProperty('low_severity');
    });
  });

  describe('GET /api/ui/decay/trends', () => {
    it('should return decay trends', async () => {
      const response = await request(app)
        .get('/api/ui/decay/trends')
        .query({ period: '30d', granularity: 'daily' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('strengthening_activity');
      expect(response.body).toHaveProperty('decay_distribution');
      expect(response.body).toHaveProperty('summary');
    });

    it('should support different time periods', async () => {
      const periods = ['7d', '30d', '90d', '1y'];

      for (const period of periods) {
        const response = await request(app)
          .get('/api/ui/decay/trends')
          .query({ period });

        expect(response.status).toBe(200);
        expect(response.body.period).toBe(period);
      }
    });

    it('should support different granularities', async () => {
      const granularities = ['daily', 'weekly', 'monthly'];

      for (const granularity of granularities) {
        const response = await request(app)
          .get('/api/ui/decay/trends')
          .query({ granularity });

        expect(response.status).toBe(200);
        expect(response.body.granularity).toBe(granularity);
      }
    });

    it('should filter trends by pathway type', async () => {
      const response = await request(app)
        .get('/api/ui/decay/trends')
        .query({ pathway_type: 'memory_node' });

      expect(response.status).toBe(200);
    });
  });

  describe('POST /api/ui/decay/simulate', () => {
    it('should simulate decay scenarios', async () => {
      const response = await request(app)
        .post('/api/ui/decay/simulate')
        .send({
          scenarios: [
            {
              name: 'No intervention',
              parameters: {
                time_period_days: 30,
                decay_rate_multiplier: 1.0,
                strengthening_frequency: 0
              }
            }
          ]
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('scenarios');
      expect(response.body.scenarios).toHaveLength(1);
    });

    it('should simulate with strengthening interventions', async () => {
      const response = await request(app)
        .post('/api/ui/decay/simulate')
        .send({
          scenarios: [
            {
              name: 'Weekly strengthening',
              parameters: {
                time_period_days: 30,
                strengthening_frequency: 7,
                strengthening_boost: 1.2
              }
            }
          ]
        });

      expect(response.status).toBe(200);
      expect(response.body.scenarios[0].summary.total_strengthening_events).toBeGreaterThan(0);
    });

    it('should provide effectiveness recommendations', async () => {
      const response = await request(app)
        .post('/api/ui/decay/simulate')
        .send({
          scenarios: [
            { name: 'Scenario 1', parameters: { time_period_days: 30 } },
            { name: 'Scenario 2', parameters: { time_period_days: 60 } }
          ]
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('recommendations');
      expect(response.body.recommendations).toHaveLength(2);
    });
  });
});
