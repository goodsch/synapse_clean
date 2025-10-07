/**
 * System Integration Tests
 * Tests the complete Synapse neural coordination system
 */

const request = require('supertest');
const { spawn } = require('child_process');
const path = require('path');

describe('Synapse System Integration', () => {
  let orchestratorProcess;
  let baseURL;

  beforeAll(async () => {
    // Start the system for testing
    const projectRoot = path.join(__dirname, '..', '..');
    
    orchestratorProcess = spawn('node', ['src/index.js'], {
      cwd: projectRoot,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        SYNAPSE_PORT: 3010, // Use different port for testing
        CORTEX_PORT: 3011,
        NEUROGARDEN_PORT: 3012
      },
      detached: false
    });

    baseURL = 'http://localhost:3010';
    
    // Wait for system to be ready
    await waitForSystem(baseURL, 30000);
  }, 45000);

  afterAll(async () => {
    if (orchestratorProcess) {
      orchestratorProcess.kill('SIGTERM');
      
      // Wait for graceful shutdown
      await new Promise((resolve) => {
        orchestratorProcess.on('exit', resolve);
        setTimeout(() => {
          orchestratorProcess.kill('SIGKILL');
          resolve();
        }, 5000);
      });
    }
  });

  describe('Orchestrator Health', () => {
    test('should respond to health check', async () => {
      const response = await request(baseURL)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('sessionId');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('modules');
    });

    test('should respond to status endpoint', async () => {
      const response = await request(baseURL)
        .get('/status')
        .expect(200);

      expect(response.body).toHaveProperty('orchestrator');
      expect(response.body).toHaveProperty('modules');
    });

    test('should provide system information', async () => {
      const response = await request(baseURL)
        .get('/')
        .expect(200);

      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('modules');
      expect(response.body.modules).toHaveProperty('cortex');
      expect(response.body.modules).toHaveProperty('neurogarden');
    });
  });

  describe('Module Communication', () => {
    test('should proxy requests to Cortex module', async () => {
      const response = await request(baseURL)
        .get('/cortex/')
        .expect(200);

      expect(response.body).toHaveProperty('module', 'cortex');
      expect(response.body).toHaveProperty('capabilities');
    });

    test('should proxy requests to NeuroGarden module', async () => {
      const response = await request(baseURL)
        .get('/neurogarden/')
        .expect(200);

      expect(response.body).toHaveProperty('module', 'neurogarden');
      expect(response.body).toHaveProperty('capabilities');
    });

    test('should handle module health checks through proxy', async () => {
      const cortexResponse = await request(baseURL)
        .get('/cortex/health')
        .expect(200);

      expect(cortexResponse.body).toHaveProperty('module', 'cortex');
      expect(cortexResponse.body).toHaveProperty('status');

      const neurogardenResponse = await request(baseURL)
        .get('/neurogarden/health')
        .expect(200);

      expect(neurogardenResponse.body).toHaveProperty('module', 'neurogarden');
      expect(neurogardenResponse.body).toHaveProperty('status');
    });
  });

  describe('Cortex Module', () => {
    test('should manage neural networks', async () => {
      // Create a neural network
      const createResponse = await request(baseURL)
        .post('/cortex/networks')
        .send({
          type: 'coordination',
          name: 'test-network'
        })
        .expect(200);

      expect(createResponse.body).toHaveProperty('success', true);
      expect(createResponse.body).toHaveProperty('network');

      // List neural networks
      const listResponse = await request(baseURL)
        .get('/cortex/networks')
        .expect(200);

      expect(listResponse.body).toHaveProperty('count');
      expect(listResponse.body).toHaveProperty('networks');
      expect(Array.isArray(listResponse.body.networks)).toBe(true);
    });

    test('should manage agents', async () => {
      // Register an agent
      const registerResponse = await request(baseURL)
        .post('/cortex/agents')
        .send({
          type: 'coordinator',
          capabilities: ['coordination', 'messaging']
        })
        .expect(200);

      expect(registerResponse.body).toHaveProperty('success', true);
      expect(registerResponse.body).toHaveProperty('agent');

      // List agents
      const listResponse = await request(baseURL)
        .get('/cortex/agents')
        .expect(200);

      expect(listResponse.body).toHaveProperty('count');
      expect(listResponse.body).toHaveProperty('agents');
      expect(Array.isArray(listResponse.body.agents)).toBe(true);
    });

    test('should manage memory', async () => {
      // Store memory
      const storeResponse = await request(baseURL)
        .post('/cortex/memory')
        .send({
          key: 'test/data',
          value: { message: 'test data' },
          ttl: 300
        })
        .expect(200);

      expect(storeResponse.body).toHaveProperty('success', true);

      // Retrieve memory
      const retrieveResponse = await request(baseURL)
        .get('/cortex/memory')
        .query({ key: 'test/data' })
        .expect(200);

      expect(retrieveResponse.body).toHaveProperty('exists', true);
      expect(retrieveResponse.body).toHaveProperty('value');
    });
  });

  describe('NeuroGarden Module', () => {
    test('should create neural models', async () => {
      // Create a neural model
      const createResponse = await request(baseURL)
        .post('/neurogarden/models')
        .send({
          type: 'feedforward',
          architecture: {
            layers: [
              { type: 'input', nodes: 5 },
              { type: 'hidden', nodes: 10, activation: 'relu' },
              { type: 'output', nodes: 3, activation: 'softmax' }
            ]
          }
        })
        .expect(200);

      expect(createResponse.body).toHaveProperty('success', true);
      expect(createResponse.body).toHaveProperty('model');

      const modelId = createResponse.body.model.id;

      // Get model details
      const getResponse = await request(baseURL)
        .get(`/neurogarden/models/${modelId}`)
        .expect(200);

      expect(getResponse.body).toHaveProperty('id', modelId);
      expect(getResponse.body).toHaveProperty('type', 'feedforward');
    });

    test('should handle training jobs', async () => {
      // First create a model
      const modelResponse = await request(baseURL)
        .post('/neurogarden/models')
        .send({ type: 'test-model' })
        .expect(200);

      const modelId = modelResponse.body.model.id;

      // Start training
      const trainingResponse = await request(baseURL)
        .post('/neurogarden/training')
        .send({
          modelId,
          parameters: {
            epochs: 10,
            learningRate: 0.01
          }
        })
        .expect(200);

      expect(trainingResponse.body).toHaveProperty('success', true);
      expect(trainingResponse.body).toHaveProperty('job');

      const jobId = trainingResponse.body.job.id;

      // Check job status
      const statusResponse = await request(baseURL)
        .get(`/neurogarden/training/${jobId}`)
        .expect(200);

      expect(statusResponse.body).toHaveProperty('id', jobId);
      expect(statusResponse.body).toHaveProperty('modelId', modelId);
    });

    test('should analyze patterns', async () => {
      const response = await request(baseURL)
        .post('/neurogarden/patterns/analyze')
        .send({
          data: [1, 2, 3, 4, 5],
          type: 'sequence'
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('analysis');
      expect(response.body.analysis).toHaveProperty('pattern');
    });
  });

  describe('System Performance', () => {
    test('should handle concurrent requests', async () => {
      const promises = [];
      const concurrentRequests = 10;

      for (let i = 0; i < concurrentRequests; i++) {
        promises.push(
          request(baseURL)
            .get('/health')
            .expect(200)
        );
      }

      const responses = await Promise.all(promises);
      expect(responses).toHaveLength(concurrentRequests);
      
      responses.forEach(response => {
        expect(response.body).toHaveProperty('status');
      });
    });

    test('should maintain performance under load', async () => {
      const startTime = Date.now();
      
      const promises = [];
      for (let i = 0; i < 20; i++) {
        promises.push(
          request(baseURL)
            .get('/status')
            .expect(200)
        );
      }

      await Promise.all(promises);
      
      const endTime = Date.now();
      const totalTime = endTime - startTime;
      
      // Should handle 20 requests in under 5 seconds
      expect(totalTime).toBeLessThan(5000);
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid endpoints gracefully', async () => {
      await request(baseURL)
        .get('/invalid/endpoint')
        .expect(404);
    });

    test('should handle invalid JSON payloads', async () => {
      await request(baseURL)
        .post('/cortex/agents')
        .send('invalid json')
        .expect(400);
    });

    test('should handle service unavailable scenarios', async () => {
      // This test assumes modules might be temporarily unavailable
      // In a real scenario, we might simulate service downtime
      const response = await request(baseURL)
        .get('/cortex/health')
        .timeout(1000);

      // Should either succeed or fail gracefully
      expect([200, 502, 503]).toContain(response.status);
    });
  });
});

// Helper function to wait for system to be ready
async function waitForSystem(baseURL, timeout = 30000) {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeout) {
    try {
      const response = await request(baseURL)
        .get('/health')
        .timeout(2000);
        
      if (response.status === 200) {
        // Wait a bit more for modules to be fully ready
        await new Promise(resolve => setTimeout(resolve, 2000));
        return;
      }
    } catch (error) {
      // Continue waiting
    }
    
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  throw new Error(`System failed to start within ${timeout}ms`);
}