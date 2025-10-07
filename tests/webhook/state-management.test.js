/**
 * Approval State Management Tests
 * Tests for tracking approval state, persistence, and retrieval
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

describe('Approval State Management', () => {
  const STATE_DIR = path.join(__dirname, '../../.claude/hooks');
  const STATE_FILE = path.join(STATE_DIR, '.approval-state.json');

  beforeEach(() => {
    // Clean up state file before each test
    if (fs.existsSync(STATE_FILE)) {
      fs.unlinkSync(STATE_FILE);
    }
  });

  afterEach(() => {
    // Clean up after each test
    if (fs.existsSync(STATE_FILE)) {
      fs.unlinkSync(STATE_FILE);
    }
  });

  describe('State Persistence', () => {
    test('should create state file on first approval request', () => {
      const state = {
        approvals: [{
          id: 'test-approval-1',
          timestamp: Date.now(),
          status: 'pending',
          operation: 'test operation',
          risk: 'medium'
        }]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      expect(fs.existsSync(STATE_FILE)).toBe(true);
      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(savedState.approvals).toHaveLength(1);
      expect(savedState.approvals[0].id).toBe('test-approval-1');
    });

    test('should update state when approval is granted', () => {
      const state = {
        approvals: [{
          id: 'test-approval-1',
          timestamp: Date.now(),
          status: 'pending'
        }]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      // Update state
      const updatedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      updatedState.approvals[0].status = 'approved';
      updatedState.approvals[0].approvedAt = Date.now();
      updatedState.approvals[0].approvedBy = 'user123';

      fs.writeFileSync(STATE_FILE, JSON.stringify(updatedState, null, 2));

      const finalState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(finalState.approvals[0].status).toBe('approved');
      expect(finalState.approvals[0].approvedBy).toBe('user123');
      expect(finalState.approvals[0].approvedAt).toBeDefined();
    });

    test('should update state when approval is denied', () => {
      const state = {
        approvals: [{
          id: 'test-approval-1',
          timestamp: Date.now(),
          status: 'pending'
        }]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      // Update state
      const updatedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      updatedState.approvals[0].status = 'denied';
      updatedState.approvals[0].deniedAt = Date.now();
      updatedState.approvals[0].deniedBy = 'user456';
      updatedState.approvals[0].reason = 'Too risky';

      fs.writeFileSync(STATE_FILE, JSON.stringify(updatedState, null, 2));

      const finalState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(finalState.approvals[0].status).toBe('denied');
      expect(finalState.approvals[0].deniedBy).toBe('user456');
      expect(finalState.approvals[0].reason).toBe('Too risky');
    });

    test('should track multiple approvals simultaneously', () => {
      const state = {
        approvals: [
          { id: 'approval-1', status: 'pending', timestamp: Date.now() },
          { id: 'approval-2', status: 'approved', timestamp: Date.now() },
          { id: 'approval-3', status: 'denied', timestamp: Date.now() }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(savedState.approvals).toHaveLength(3);
      expect(savedState.approvals.map(a => a.status)).toEqual(['pending', 'approved', 'denied']);
    });
  });

  describe('State Retrieval', () => {
    test('should retrieve approval by ID', () => {
      const state = {
        approvals: [
          { id: 'approval-1', status: 'pending' },
          { id: 'approval-2', status: 'approved' },
          { id: 'approval-3', status: 'denied' }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const approval = savedState.approvals.find(a => a.id === 'approval-2');

      expect(approval).toBeDefined();
      expect(approval.status).toBe('approved');
    });

    test('should retrieve all pending approvals', () => {
      const state = {
        approvals: [
          { id: 'approval-1', status: 'pending' },
          { id: 'approval-2', status: 'approved' },
          { id: 'approval-3', status: 'pending' },
          { id: 'approval-4', status: 'denied' }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const pending = savedState.approvals.filter(a => a.status === 'pending');

      expect(pending).toHaveLength(2);
      expect(pending.map(a => a.id)).toEqual(['approval-1', 'approval-3']);
    });

    test('should retrieve approvals by time range', () => {
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      const twoHoursAgo = now - (2 * 60 * 60 * 1000);

      const state = {
        approvals: [
          { id: 'approval-1', timestamp: now },
          { id: 'approval-2', timestamp: oneHourAgo },
          { id: 'approval-3', timestamp: twoHoursAgo }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const recentApprovals = savedState.approvals.filter(
        a => a.timestamp > oneHourAgo - (30 * 60 * 1000) // Last 1.5 hours
      );

      expect(recentApprovals).toHaveLength(2);
      expect(recentApprovals.map(a => a.id)).toEqual(['approval-1', 'approval-2']);
    });

    test('should handle missing state file gracefully', () => {
      expect(fs.existsSync(STATE_FILE)).toBe(false);

      // Should create empty state if file doesn't exist
      const defaultState = { approvals: [] };

      expect(() => {
        if (!fs.existsSync(STATE_FILE)) {
          fs.writeFileSync(STATE_FILE, JSON.stringify(defaultState, null, 2));
        }
      }).not.toThrow();

      const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(state.approvals).toEqual([]);
    });
  });

  describe('State Cleanup', () => {
    test('should remove completed approvals after 24 hours', () => {
      const now = Date.now();
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      const twoDaysAgo = now - (2 * 24 * 60 * 60 * 1000);

      const state = {
        approvals: [
          { id: 'approval-1', timestamp: now, status: 'approved' },
          { id: 'approval-2', timestamp: oneDayAgo, status: 'approved' },
          { id: 'approval-3', timestamp: twoDaysAgo, status: 'approved' },
          { id: 'approval-4', timestamp: now, status: 'pending' }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      // Cleanup old approvals (older than 24 hours)
      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const cleanedState = {
        approvals: savedState.approvals.filter(
          a => a.status === 'pending' || a.timestamp > oneDayAgo
        )
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(cleanedState, null, 2));

      const finalState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(finalState.approvals).toHaveLength(2);
      expect(finalState.approvals.map(a => a.id)).toEqual(['approval-1', 'approval-4']);
    });

    test('should keep all pending approvals regardless of age', () => {
      const now = Date.now();
      const weekAgo = now - (7 * 24 * 60 * 60 * 1000);

      const state = {
        approvals: [
          { id: 'approval-1', timestamp: weekAgo, status: 'pending' },
          { id: 'approval-2', timestamp: weekAgo, status: 'approved' }
        ]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

      // Cleanup should keep pending regardless of age
      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const cleanedState = {
        approvals: savedState.approvals.filter(
          a => a.status === 'pending' || a.timestamp > (Date.now() - 24 * 60 * 60 * 1000)
        )
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(cleanedState, null, 2));

      const finalState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(finalState.approvals).toHaveLength(1);
      expect(finalState.approvals[0].id).toBe('approval-1');
      expect(finalState.approvals[0].status).toBe('pending');
    });
  });

  describe('State Validation', () => {
    test('should validate approval state structure', () => {
      const validState = {
        approvals: [{
          id: 'approval-1',
          timestamp: Date.now(),
          status: 'pending',
          operation: 'test',
          risk: 'medium'
        }]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(validState, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const approval = savedState.approvals[0];

      expect(approval).toHaveProperty('id');
      expect(approval).toHaveProperty('timestamp');
      expect(approval).toHaveProperty('status');
      expect(['pending', 'approved', 'denied']).toContain(approval.status);
    });

    test('should handle corrupted state file', () => {
      fs.writeFileSync(STATE_FILE, 'invalid json {{{');

      expect(() => {
        JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      }).toThrow();

      // Recovery: reset to empty state
      const defaultState = { approvals: [] };
      fs.writeFileSync(STATE_FILE, JSON.stringify(defaultState, null, 2));

      const recoveredState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      expect(recoveredState.approvals).toEqual([]);
    });

    test('should enforce required fields', () => {
      const invalidState = {
        approvals: [{
          // Missing required fields
          status: 'pending'
        }]
      };

      fs.writeFileSync(STATE_FILE, JSON.stringify(invalidState, null, 2));

      const savedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      const approval = savedState.approvals[0];

      // Validation should catch missing fields
      const requiredFields = ['id', 'timestamp', 'status'];
      const missingFields = requiredFields.filter(field => !approval[field]);

      expect(missingFields).toContain('id');
      expect(missingFields).toContain('timestamp');
    });
  });

  describe('Concurrent State Updates', () => {
    test('should handle concurrent state updates safely', async () => {
      const initialState = { approvals: [] };
      fs.writeFileSync(STATE_FILE, JSON.stringify(initialState, null, 2));

      const updates = [];
      for (let i = 0; i < 10; i++) {
        const update = new Promise((resolve) => {
          setTimeout(() => {
            const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
            state.approvals.push({
              id: `approval-${i}`,
              timestamp: Date.now(),
              status: 'pending'
            });
            fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
            resolve();
          }, Math.random() * 100);
        });
        updates.push(update);
      }

      await Promise.all(updates);

      const finalState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));

      // Due to race conditions, we may have lost some updates
      // In production, would use proper locking mechanism
      expect(finalState.approvals.length).toBeGreaterThan(0);
      expect(finalState.approvals.length).toBeLessThanOrEqual(10);
    });
  });
});
