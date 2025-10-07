/**
 * Performance Benchmark Tests
 * Tests system performance against defined benchmarks
 */

const request = require('supertest');
const testData = require('../fixtures/testData');
const {
  measureTime,
  monitorMemory,
  batchPromises
} = require('../utils/testHelpers');

describe('Performance Benchmark Tests', () => {
  const NEURAL_API_URL = process.env.NEURAL_API_URL || 'http://localhost:8001';
  const MAIN_API_URL = process.env.MAIN_API_URL || 'http://localhost:8080';

  describe('Neural Processing Performance', () => {
    test('processes simple document under 5 seconds', async () => {
      const { duration } = await measureTime(async () => {
        const response = await request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.simple.content });

        const processingId = response.body.id;

        // Wait for completion
        let status = 'processing';
        while (status === 'processing') {
          const statusResponse = await request(NEURAL_API_URL)
            .get(`/process/${processingId}`);
          status = statusResponse.body.status;
          if (status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      });

      expect(duration).toBeLessThan(testData.benchmarks.processing.simple.maxTime);
    }, 10000);

    test('processes complex document under 30 seconds', async () => {
      const { duration } = await measureTime(async () => {
        const response = await request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.complex.content });

        const processingId = response.body.id;

        let status = 'processing';
        while (status === 'processing') {
          const statusResponse = await request(NEURAL_API_URL)
            .get(`/process/${processingId}`);
          status = statusResponse.body.status;
          if (status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      });

      expect(duration).toBeLessThan(testData.benchmarks.processing.complex.maxTime);
    }, 60000);

    test('processes large document efficiently', async () => {
      const { duration } = await measureTime(async () => {
        const response = await request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.large.content });

        const processingId = response.body.id;

        let status = 'processing';
        while (status === 'processing') {
          const statusResponse = await request(NEURAL_API_URL)
            .get(`/process/${processingId}`);
          status = statusResponse.body.status;
          if (status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      });

      expect(duration).toBeLessThan(testData.benchmarks.processing.large.maxTime);
      console.log(`Large document processed in ${duration}ms`);
    }, 90000);
  });

  describe('API Response Time', () => {
    test('health endpoint responds under 500ms', async () => {
      const { duration } = await measureTime(async () => {
        await request(MAIN_API_URL).get('/health');
      });

      expect(duration).toBeLessThan(testData.benchmarks.api.maxResponseTime);
    });

    test('pathway list endpoint responds under 500ms', async () => {
      const { duration } = await measureTime(async () => {
        await request(NEURAL_API_URL).get('/pathways');
      });

      expect(duration).toBeLessThan(testData.benchmarks.api.maxResponseTime);
    });

    test('knowledge graph endpoint responds under 500ms', async () => {
      const { duration } = await measureTime(async () => {
        await request(MAIN_API_URL).get('/api/knowledge/graph');
      });

      expect(duration).toBeLessThan(testData.benchmarks.api.maxResponseTime);
    });

    test('status check endpoint responds under 100ms', async () => {
      // Start a processing task first
      const startResponse = await request(NEURAL_API_URL)
        .post('/process')
        .send({ text: 'Quick test' });

      const processingId = startResponse.body.id;

      const { duration } = await measureTime(async () => {
        await request(NEURAL_API_URL).get(`/process/${processingId}`);
      });

      expect(duration).toBeLessThan(100); // Very fast status checks
    });
  });

  describe('Memory Usage', () => {
    test('memory increase stays under 50MB during processing', async () => {
      const { memoryDelta } = await monitorMemory(async () => {
        const response = await request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.complex.content });

        const processingId = response.body.id;

        // Wait for completion
        let status = 'processing';
        while (status === 'processing') {
          const statusResponse = await request(NEURAL_API_URL)
            .get(`/process/${processingId}`);
          status = statusResponse.body.status;
          if (status === 'processing') {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      });

      if (memoryDelta) {
        expect(memoryDelta.heapUsed).toBeLessThan(testData.benchmarks.memory.maxIncrease);
        console.log(`Memory increase: ${(memoryDelta.heapUsed / 1024 / 1024).toFixed(2)}MB`);
      }
    }, 60000);

    test('no memory leaks after multiple operations', async () => {
      const iterations = 10;
      const memoryReadings = [];

      for (let i = 0; i < iterations; i++) {
        const { memoryDelta } = await monitorMemory(async () => {
          await request(NEURAL_API_URL)
            .post('/process')
            .send({ text: testData.documents.simple.content });
        });

        if (memoryDelta) {
          memoryReadings.push(memoryDelta.heapUsed);
        }

        // Allow garbage collection
        if (global.gc) {
          global.gc();
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Check that memory doesn't continuously increase
      const firstHalf = memoryReadings.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
      const secondHalf = memoryReadings.slice(5, 10).reduce((a, b) => a + b, 0) / 5;

      // Second half should not be significantly higher than first half
      expect(secondHalf).toBeLessThan(firstHalf * 1.5); // Allow 50% increase max
    }, 120000);
  });

  describe('Concurrent Load', () => {
    test('handles 10 concurrent requests efficiently', async () => {
      const concurrentRequests = 10;
      const requests = Array(concurrentRequests).fill(null).map(() =>
        request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.simple.content })
      );

      const { duration } = await measureTime(async () => {
        const responses = await Promise.all(requests);
        expect(responses.every(r => r.status === 202)).toBe(true);
      });

      // All requests should complete in reasonable time
      expect(duration).toBeLessThan(5000);
      console.log(`10 concurrent requests completed in ${duration}ms`);
    }, 10000);

    test('handles 50 concurrent API reads', async () => {
      const concurrentRequests = 50;
      const requests = Array(concurrentRequests).fill(null).map(() =>
        request(NEURAL_API_URL).get('/pathways')
      );

      const { duration } = await measureTime(async () => {
        const responses = await Promise.all(requests);
        expect(responses.every(r => r.status === 200)).toBe(true);
      });

      expect(duration).toBeLessThan(5000);
      console.log(`50 concurrent reads completed in ${duration}ms`);
    }, 10000);

    test('maintains performance under sustained load', async () => {
      const iterations = 5;
      const batchSize = 10;
      const durations = [];

      for (let i = 0; i < iterations; i++) {
        const requests = Array(batchSize).fill(null).map(() =>
          request(MAIN_API_URL).get('/health')
        );

        const { duration } = await measureTime(async () => {
          await Promise.all(requests);
        });

        durations.push(duration);
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Check that performance doesn't degrade over iterations
      const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
      const maxDuration = Math.max(...durations);

      expect(maxDuration).toBeLessThan(avgDuration * 2); // No single iteration should be 2x average
    }, 30000);
  });

  describe('Database Query Performance', () => {
    test('graph queries complete under 1 second', async () => {
      const { duration } = await measureTime(async () => {
        await request(MAIN_API_URL).get('/api/knowledge/graph');
      });

      expect(duration).toBeLessThan(1000);
    });

    test('pathway queries scale efficiently', async () => {
      const pageSizes = [10, 50, 100];
      const durations = [];

      for (const pageSize of pageSizes) {
        const { duration } = await measureTime(async () => {
          await request(NEURAL_API_URL)
            .get('/pathways')
            .query({ pageSize });
        });

        durations.push(duration);
      }

      // Query time should scale sub-linearly
      expect(durations[2]).toBeLessThan(durations[0] * 10); // 10x data should not take 10x time
    });
  });

  describe('Throughput Benchmarks', () => {
    test('achieves target throughput for simple documents', async () => {
      const targetThroughput = 20; // documents per minute
      const testDuration = 60000; // 1 minute
      let completed = 0;

      const startTime = Date.now();

      while (Date.now() - startTime < testDuration) {
        const response = await request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.simple.content });

        if (response.status === 202) {
          completed++;
        }
      }

      const actualThroughput = completed;
      console.log(`Achieved throughput: ${actualThroughput} documents/minute`);

      expect(actualThroughput).toBeGreaterThanOrEqual(targetThroughput);
    }, 70000);
  });

  describe('Resource Utilization', () => {
    test('CPU usage stays reasonable under load', async () => {
      // Make multiple concurrent requests
      const requests = Array(20).fill(null).map(() =>
        request(NEURAL_API_URL)
          .post('/process')
          .send({ text: testData.documents.simple.content })
      );

      await Promise.all(requests);

      // Check system metrics
      const metricsResponse = await request(MAIN_API_URL).get('/api/system/metrics');
      const cpuUsage = metricsResponse.body.cpu.usage;

      expect(cpuUsage).toBeLessThan(0.95); // Should not max out CPU
      console.log(`CPU usage under load: ${(cpuUsage * 100).toFixed(2)}%`);
    }, 30000);
  });
});