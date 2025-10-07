/**
 * Performance Tests - Load Testing
 *
 * Tests webhook server performance under load:
 * - High-volume approval processing
 * - Concurrent request handling
 * - Memory usage under load
 * - Response time benchmarks
 */

const ApprovalStateManager = require('../../../scripts/webhook-server/approval-state-manager');

describe('Webhook Server Performance', () => {
  let stateManager;

  beforeEach(() => {
    stateManager = new ApprovalStateManager(60000);
  });

  afterEach(() => {
    stateManager.clearPending();
  });

  describe('high-volume processing', () => {
    it('should handle 1000 approvals efficiently', () => {
      const startTime = performance.now();
      const count = 1000;

      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`approval-${i}`, {
          task: `Task ${i}`,
          index: i
        });
      }

      const registrationTime = performance.now() - startTime;

      expect(stateManager.getPendingApprovals()).toHaveLength(count);
      expect(registrationTime).toBeLessThan(500); // Should complete in < 500ms
    });

    it('should handle 1000 decisions efficiently', () => {
      const count = 1000;

      // Register approvals
      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`decision-${i}`);
      }

      const startTime = performance.now();

      // Record decisions
      for (let i = 0; i < count; i++) {
        stateManager.recordDecision(`decision-${i}`, 'approved', `user-${i}`);
      }

      const decisionTime = performance.now() - startTime;

      expect(stateManager.getPendingApprovals()).toHaveLength(0);
      expect(stateManager.getHistory().length).toBe(count);
      expect(decisionTime).toBeLessThan(500); // Should complete in < 500ms
    });

    it('should maintain performance with mixed operations', () => {
      const startTime = performance.now();
      const iterations = 500;

      for (let i = 0; i < iterations; i++) {
        // Register
        stateManager.registerApproval(`mixed-${i}`, { index: i });

        // Record decision for half
        if (i % 2 === 0) {
          stateManager.recordDecision(`mixed-${i}`, 'approved', `user-${i}`);
        }

        // Query stats occasionally
        if (i % 100 === 0) {
          stateManager.getStats();
        }

        // Get pending occasionally
        if (i % 50 === 0) {
          stateManager.getPendingApprovals();
        }
      }

      const totalTime = performance.now() - startTime;

      expect(totalTime).toBeLessThan(1000); // Should complete in < 1s
      expect(stateManager.getPendingApprovals().length).toBe(iterations / 2);
    });
  });

  describe('concurrent operations', () => {
    it('should handle concurrent registrations', async () => {
      const count = 100;
      const startTime = performance.now();

      const registrations = [];
      for (let i = 0; i < count; i++) {
        registrations.push(
          Promise.resolve(
            stateManager.registerApproval(`concurrent-reg-${i}`, { index: i })
          )
        );
      }

      await Promise.all(registrations);

      const totalTime = performance.now() - startTime;

      expect(stateManager.getPendingApprovals()).toHaveLength(count);
      expect(totalTime).toBeLessThan(200);
    });

    it('should handle concurrent decisions', async () => {
      const count = 100;

      // Register approvals
      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`concurrent-dec-${i}`);
      }

      const startTime = performance.now();

      const decisions = [];
      for (let i = 0; i < count; i++) {
        decisions.push(
          Promise.resolve(
            stateManager.recordDecision(`concurrent-dec-${i}`, 'approved', `user-${i}`)
          )
        );
      }

      await Promise.all(decisions);

      const totalTime = performance.now() - startTime;

      expect(stateManager.getPendingApprovals()).toHaveLength(0);
      expect(totalTime).toBeLessThan(200);
    });

    it('should handle read operations under load', () => {
      const count = 50;

      // Create test data
      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`read-load-${i}`);
        if (i % 2 === 0) {
          stateManager.recordDecision(`read-load-${i}`, 'approved', `user-${i}`);
        }
      }

      const startTime = performance.now();

      // Perform many reads
      for (let i = 0; i < 1000; i++) {
        stateManager.getPendingApprovals();
        stateManager.getHistory();
        stateManager.getStats();

        if (i % 10 === 0) {
          const randomId = Math.floor(Math.random() * count);
          stateManager.getApproval(`read-load-${randomId}`);
          stateManager.isPending(`read-load-${randomId}`);
        }
      }

      const totalTime = performance.now() - startTime;

      expect(totalTime).toBeLessThan(500); // Should handle 1000 reads in < 500ms
    });
  });

  describe('memory usage', () => {
    it('should not leak memory with many registrations', () => {
      const initialMemory = process.memoryUsage().heapUsed;
      const count = 5000;

      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`memory-${i}`, {
          task: `Task ${i}`,
          metadata: { large: 'x'.repeat(100) }
        });
      }

      const afterRegistration = process.memoryUsage().heapUsed;
      const memoryIncrease = afterRegistration - initialMemory;

      // Should not use excessive memory (allow ~10MB for 5000 approvals)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
    });

    it('should clean up memory after decisions', () => {
      const count = 1000;

      // Register and decide
      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`cleanup-${i}`);
        stateManager.recordDecision(`cleanup-${i}`, 'approved', `user-${i}`);
      }

      const beforeCleanup = process.memoryUsage().heapUsed;

      // Clear pending (should already be empty)
      stateManager.clearPending();

      // Clean old history
      stateManager.cleanupHistory(0); // Remove all history

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const afterCleanup = process.memoryUsage().heapUsed;

      // Memory should be freed (or at least not increased)
      expect(afterCleanup).toBeLessThanOrEqual(beforeCleanup * 1.1); // Allow 10% variance
    });

    it('should handle large metadata efficiently', () => {
      const count = 100;
      const largeMetadata = {
        description: 'x'.repeat(1000),
        array: new Array(100).fill('item'),
        nested: {
          level1: { level2: { level3: 'deep' } }
        }
      };

      const startTime = performance.now();
      const initialMemory = process.memoryUsage().heapUsed;

      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`large-meta-${i}`, { ...largeMetadata, id: i });
      }

      const totalTime = performance.now() - startTime;
      const memoryIncrease = process.memoryUsage().heapUsed - initialMemory;

      expect(totalTime).toBeLessThan(200);
      expect(memoryIncrease).toBeLessThan(5 * 1024 * 1024); // < 5MB
    });
  });

  describe('response time benchmarks', () => {
    it('should register approval in < 1ms', () => {
      const iterations = 1000;
      const times = [];

      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        stateManager.registerApproval(`benchmark-reg-${i}`);
        const duration = performance.now() - start;
        times.push(duration);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const maxTime = Math.max(...times);

      expect(avgTime).toBeLessThan(1);
      expect(maxTime).toBeLessThan(5);
    });

    it('should record decision in < 1ms', () => {
      const iterations = 1000;

      // Pre-register approvals
      for (let i = 0; i < iterations; i++) {
        stateManager.registerApproval(`benchmark-dec-${i}`);
      }

      const times = [];

      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        stateManager.recordDecision(`benchmark-dec-${i}`, 'approved', `user-${i}`);
        const duration = performance.now() - start;
        times.push(duration);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;

      expect(avgTime).toBeLessThan(1);
    });

    it('should query pending approvals in < 1ms', () => {
      // Create test data
      for (let i = 0; i < 100; i++) {
        stateManager.registerApproval(`benchmark-pending-${i}`);
      }

      const iterations = 1000;
      const times = [];

      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        stateManager.getPendingApprovals();
        const duration = performance.now() - start;
        times.push(duration);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;

      expect(avgTime).toBeLessThan(1);
    });

    it('should calculate stats in < 5ms', () => {
      // Create substantial history
      for (let i = 0; i < 500; i++) {
        stateManager.registerApproval(`benchmark-stats-${i}`);
        stateManager.recordDecision(
          `benchmark-stats-${i}`,
          i % 2 === 0 ? 'approved' : 'denied',
          `user-${i}`
        );
      }

      const iterations = 100;
      const times = [];

      for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        stateManager.getStats();
        const duration = performance.now() - start;
        times.push(duration);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;

      expect(avgTime).toBeLessThan(5);
    });
  });

  describe('timeout handling performance', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should handle many simultaneous timeouts efficiently', () => {
      const count = 100;

      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`timeout-${i}`, {}, 1000);
      }

      const startTime = performance.now();

      // Trigger all timeouts
      jest.advanceTimersByTime(1000);

      const totalTime = performance.now() - startTime;

      expect(stateManager.getPendingApprovals()).toHaveLength(0);
      expect(stateManager.getHistory()).toHaveLength(count);
      expect(totalTime).toBeLessThan(100); // Should handle 100 timeouts in < 100ms
    });

    it('should efficiently cancel timeouts on decisions', () => {
      const count = 500;

      for (let i = 0; i < count; i++) {
        stateManager.registerApproval(`cancel-timeout-${i}`, {}, 5000);
      }

      const startTime = performance.now();

      // Record decisions before timeout
      for (let i = 0; i < count; i++) {
        stateManager.recordDecision(`cancel-timeout-${i}`, 'approved', `user-${i}`);
      }

      const totalTime = performance.now() - startTime;

      // Fast-forward past timeout
      jest.advanceTimersByTime(5000);

      expect(totalTime).toBeLessThan(500);
      expect(stateManager.getHistory().every(a => a.status === 'approved')).toBe(true);
    });
  });

  describe('scalability', () => {
    it('should scale linearly with approval count', () => {
      const counts = [100, 500, 1000, 5000];
      const results = [];

      counts.forEach(count => {
        const manager = new ApprovalStateManager();
        const startTime = performance.now();

        for (let i = 0; i < count; i++) {
          manager.registerApproval(`scale-${i}`);
        }

        const duration = performance.now() - startTime;
        const timePerApproval = duration / count;

        results.push({ count, duration, timePerApproval });

        manager.clearPending();
      });

      // Time per approval should remain relatively constant
      const times = results.map(r => r.timePerApproval);
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const variance = times.map(t => Math.abs(t - avgTime));
      const maxVariance = Math.max(...variance);

      // Max variance should be < 50% of average (indicating linear scaling)
      expect(maxVariance).toBeLessThan(avgTime * 0.5);
    });

    it('should maintain performance with growing history', () => {
      const batches = [100, 200, 300, 400, 500];
      const times = [];

      batches.forEach(batch => {
        const start = performance.now();

        for (let i = 0; i < 100; i++) {
          stateManager.registerApproval(`history-${batch}-${i}`);
          stateManager.recordDecision(`history-${batch}-${i}`, 'approved', `user-${i}`);
        }

        const duration = performance.now() - start;
        times.push(duration);
      });

      // Later batches should not be significantly slower
      const firstBatch = times[0];
      const lastBatch = times[times.length - 1];

      // Last batch should be at most 2x slower than first
      expect(lastBatch).toBeLessThan(firstBatch * 2);
    });
  });

  describe('stress testing', () => {
    it('should survive rapid operations without errors', () => {
      expect(() => {
        for (let i = 0; i < 1000; i++) {
          const id = `stress-${i}`;

          stateManager.registerApproval(id);

          if (i % 2 === 0) {
            stateManager.recordDecision(id, 'approved', `user-${i}`);
          }

          if (i % 5 === 0) {
            stateManager.getStats();
          }

          if (i % 10 === 0) {
            stateManager.getPendingApprovals();
          }

          if (i % 7 === 0) {
            stateManager.getHistory(50);
          }
        }
      }).not.toThrow();
    });

    it('should handle edge case operations under load', () => {
      const operations = [
        () => stateManager.registerApproval(`edge-${Math.random()}`, {}),
        () => stateManager.recordDecision(`non-existent-${Math.random()}`, 'approved', 'user'),
        () => stateManager.getApproval(`missing-${Math.random()}`),
        () => stateManager.isPending(`random-${Math.random()}`),
        () => stateManager.getStats(),
        () => stateManager.getPendingApprovals(),
        () => stateManager.getHistory(10),
        () => stateManager.cleanupHistory()
      ];

      expect(() => {
        for (let i = 0; i < 500; i++) {
          const op = operations[Math.floor(Math.random() * operations.length)];
          op();
        }
      }).not.toThrow();
    });
  });
});
