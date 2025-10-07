/**
 * Neural API Integration Tests
 * Tests the complete neural processing API endpoints with real service integration
 */

const request = require('supertest');
const testData = require('../../fixtures/testData');
const { waitFor, measureTime } = require('../../utils/testHelpers');

// These tests require the neural processing service to be running
describe('Neural API Integration Tests', () => {
  let app;
  const BASE_URL = process.env.NEURAL_API_URL || 'http://localhost:8001';

  beforeAll(async () => {
    // Verify service is running
    try {
      const response = await request(BASE_URL).get('/health');
      if (response.status !== 200) {
        throw new Error('Neural API service not available');
      }
    } catch (error) {
      console.warn('Neural API service not running. Skipping integration tests.');
      return;
    }
  });

  describe('POST /process - Process Document', () => {
    test('processes simple document successfully', async () => {
      const response = await request(BASE_URL)
        .post('/process')
        .send({ text: testData.documents.simple.content })
        .expect('Content-Type', /json/)
        .expect(202); // Accepted for processing

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('status', 'processing');
    }, 30000);

    test('processes complex document within time limit', async () => {
      const { result, duration } = await measureTime(async () => {
        return await request(BASE_URL)
          .post('/process')
          .send({ text: testData.documents.complex.content });
      });

      expect(result.status).toBe(202);
      expect(duration).toBeLessThan(testData.benchmarks.processing.complex.maxTime);
    }, 60000);

    test('validates input text is required', async () => {
      const response = await request(BASE_URL)
        .post('/process')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/text.*required/i);
    });

    test('rejects excessively large documents', async () => {
      const largeText = 'a'.repeat(10 * 1024 * 1024); // 10MB

      const response = await request(BASE_URL)
        .post('/process')
        .send({ text: largeText })
        .expect(413);

      expect(response.body).toHaveProperty('error');
    });

    test('handles concurrent processing requests', async () => {
      const requests = Array(5).fill(null).map(() =>
        request(BASE_URL)
          .post('/process')
          .send({ text: testData.documents.simple.content })
      );

      const responses = await Promise.all(requests);

      responses.forEach(response => {
        expect(response.status).toBe(202);
        expect(response.body).toHaveProperty('id');
      });
    }, 30000);
  });

  describe('GET /process/:id - Check Processing Status', () => {
    let processingId;

    beforeEach(async () => {
      // Start a processing task
      const response = await request(BASE_URL)
        .post('/process')
        .send({ text: testData.documents.simple.content });

      processingId = response.body.id;
    });

    test('retrieves processing status', async () => {
      const response = await request(BASE_URL)
        .get(`/process/${processingId}`)
        .expect(200);

      expect(response.body).toHaveProperty('id', processingId);
      expect(response.body).toHaveProperty('status');
      expect(['processing', 'completed', 'failed']).toContain(response.body.status);
    });

    test('waits for processing completion', async () => {
      let status = 'processing';
      let attempts = 0;
      const maxAttempts = 30; // 30 seconds max

      while (status === 'processing' && attempts < maxAttempts) {
        const response = await request(BASE_URL)
          .get(`/process/${processingId}`)
          .expect(200);

        status = response.body.status;
        if (status === 'processing') {
          await new Promise(resolve => setTimeout(resolve, 1000));
          attempts++;
        }
      }

      expect(status).toBe('completed');
      expect(attempts).toBeLessThan(maxAttempts);
    }, 60000);

    test('returns 404 for non-existent processing ID', async () => {
      await request(BASE_URL)
        .get('/process/non-existent-id')
        .expect(404);
    });
  });

  describe('GET /results/:id - Get Processing Results', () => {
    let processingId;

    beforeEach(async () => {
      // Start and wait for processing to complete
      const startResponse = await request(BASE_URL)
        .post('/process')
        .send({ text: testData.documents.simple.content });

      processingId = startResponse.body.id;

      // Wait for completion
      await waitFor(async () => {
        const statusResponse = await request(BASE_URL)
          .get(`/process/${processingId}`);
        return statusResponse.body.status === 'completed';
      }, { timeout: 30000, interval: 1000 });
    }, 60000);

    test('retrieves complete processing results', async () => {
      const response = await request(BASE_URL)
        .get(`/results/${processingId}`)
        .expect(200);

      expect(response.body).toHaveProperty('pathways');
      expect(response.body).toHaveProperty('entities');
      expect(response.body).toHaveProperty('relationships');
      expect(response.body.pathways).toBeInstanceOf(Array);
      expect(response.body.entities).toBeInstanceOf(Array);
    });

    test('includes performance metrics in results', async () => {
      const response = await request(BASE_URL)
        .get(`/results/${processingId}`)
        .expect(200);

      expect(response.body).toHaveProperty('metrics');
      expect(response.body.metrics).toHaveProperty('processingTime');
      expect(response.body.metrics).toHaveProperty('pathwayCount');
      expect(response.body.metrics).toHaveProperty('entityCount');
    });

    test('returns 404 for non-existent results', async () => {
      await request(BASE_URL)
        .get('/results/non-existent-id')
        .expect(404);
    });
  });

  describe('GET /pathways - List Neural Pathways', () => {
    test('retrieves list of pathways', async () => {
      const response = await request(BASE_URL)
        .get('/pathways')
        .expect(200);

      expect(response.body).toHaveProperty('pathways');
      expect(response.body.pathways).toBeInstanceOf(Array);
    });

    test('supports pagination', async () => {
      const response = await request(BASE_URL)
        .get('/pathways')
        .query({ page: 1, pageSize: 10 })
        .expect(200);

      expect(response.body).toHaveProperty('pathways');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('page', 1);
      expect(response.body.pathways.length).toBeLessThanOrEqual(10);
    });

    test('filters pathways by type', async () => {
      const response = await request(BASE_URL)
        .get('/pathways')
        .query({ type: 'conceptual' })
        .expect(200);

      response.body.pathways.forEach(pathway => {
        expect(pathway.type).toBe('conceptual');
      });
    });
  });

  describe('POST /decay/simulate - Simulate Pathway Decay', () => {
    test('simulates temporal decay', async () => {
      const response = await request(BASE_URL)
        .post('/decay/simulate')
        .send({
          pathwayId: 'test-pathway',
          decayType: 'temporal',
          duration: 7 // days
        })
        .expect(200);

      expect(response.body).toHaveProperty('initialStrength');
      expect(response.body).toHaveProperty('finalStrength');
      expect(response.body.finalStrength).toBeLessThan(response.body.initialStrength);
    });

    test('simulates usage-based decay', async () => {
      const response = await request(BASE_URL)
        .post('/decay/simulate')
        .send({
          pathwayId: 'test-pathway',
          decayType: 'usage',
          accessPattern: 'declining'
        })
        .expect(200);

      expect(response.body).toHaveProperty('decayRate');
      expect(response.body.decayRate).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    test('handles service errors gracefully', async () => {
      // Send malformed request
      const response = await request(BASE_URL)
        .post('/process')
        .send({ invalid: 'data' })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBeTruthy();
    });

    test('returns appropriate status codes', async () => {
      const testCases = [
        { endpoint: '/process', method: 'get', expectedStatus: 405 }, // Method not allowed
        { endpoint: '/nonexistent', method: 'get', expectedStatus: 404 }, // Not found
      ];

      for (const testCase of testCases) {
        const response = await request(BASE_URL)[testCase.method](testCase.endpoint);
        expect(response.status).toBe(testCase.expectedStatus);
      }
    });
  });

  describe('Performance', () => {
    test('meets API response time requirements', async () => {
      const { duration } = await measureTime(async () => {
        return await request(BASE_URL).get('/pathways');
      });

      expect(duration).toBeLessThan(testData.benchmarks.api.maxResponseTime);
    });

    test('handles high load efficiently', async () => {
      const concurrentRequests = 50;
      const requests = Array(concurrentRequests).fill(null).map(() =>
        request(BASE_URL).get('/pathways')
      );

      const start = Date.now();
      const responses = await Promise.all(requests);
      const duration = Date.now() - start;

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      expect(duration).toBeLessThan(5000); // 50 requests in under 5 seconds
    });
  });
});