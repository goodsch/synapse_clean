/**
 * Unit Tests - ApprovalStateManager
 *
 * Tests core state management functionality including:
 * - Registration and tracking
 * - Decision recording
 * - Timeout handling
 * - Statistics and history
 */

const ApprovalStateManager = require('../../../scripts/webhook-server/approval-state-manager');

describe('ApprovalStateManager', () => {
  let manager;

  beforeEach(() => {
    manager = new ApprovalStateManager(1000); // 1 second timeout for tests
    jest.clearAllTimers();
  });

  afterEach(() => {
    manager.clearPending();
  });

  describe('registerApproval', () => {
    it('should register a new approval request', () => {
      const approvalId = 'test-approval-1';
      const metadata = { task: 'Deploy to production', user: 'alice' };

      const approval = manager.registerApproval(approvalId, metadata);

      expect(approval).toMatchObject({
        id: approvalId,
        metadata,
        status: 'pending'
      });
      expect(approval.createdAt).toBeDefined();
      expect(approval.expiresAt).toBeDefined();
      expect(manager.isPending(approvalId)).toBe(true);
    });

    it('should use custom timeout when provided', () => {
      const approvalId = 'test-approval-2';
      const customTimeout = 5000;

      const approval = manager.registerApproval(approvalId, {}, customTimeout);

      expect(approval.timeout).toBe(customTimeout);
      expect(approval.expiresAt - approval.createdAt).toBe(customTimeout);
    });

    it('should use default timeout when not provided', () => {
      const approvalId = 'test-approval-3';

      const approval = manager.registerApproval(approvalId);

      expect(approval.timeout).toBe(1000);
    });

    it('should create timeout handler', () => {
      const approvalId = 'test-approval-4';
      manager.registerApproval(approvalId);

      expect(manager.timeoutHandlers.has(approvalId)).toBe(true);
    });
  });

  describe('recordDecision', () => {
    it('should record approval decision', () => {
      const approvalId = 'test-approval-5';
      manager.registerApproval(approvalId, { task: 'Test task' });

      const result = manager.recordDecision(approvalId, 'approved', 'user123');

      expect(result).toMatchObject({
        id: approvalId,
        status: 'approved',
        decidedBy: 'user123'
      });
      expect(result.decidedAt).toBeDefined();
      expect(result.duration).toBeDefined();
      expect(manager.isPending(approvalId)).toBe(false);
    });

    it('should record denial decision', () => {
      const approvalId = 'test-approval-6';
      manager.registerApproval(approvalId);

      const result = manager.recordDecision(approvalId, 'denied', 'user456');

      expect(result).toMatchObject({
        status: 'denied',
        decidedBy: 'user456'
      });
    });

    it('should clear timeout handler on decision', () => {
      const approvalId = 'test-approval-7';
      manager.registerApproval(approvalId);

      manager.recordDecision(approvalId, 'approved', 'user789');

      expect(manager.timeoutHandlers.has(approvalId)).toBe(false);
    });

    it('should move approval to history', () => {
      const approvalId = 'test-approval-8';
      manager.registerApproval(approvalId);

      manager.recordDecision(approvalId, 'approved', 'user111');

      const history = manager.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0].id).toBe(approvalId);
    });

    it('should return null for non-existent approval', () => {
      const result = manager.recordDecision('non-existent', 'approved', 'user222');

      expect(result).toBeNull();
    });

    it('should calculate decision duration correctly', () => {
      const approvalId = 'test-approval-9';
      const startTime = Date.now();

      manager.registerApproval(approvalId);

      // Simulate delay
      jest.advanceTimersByTime(500);

      const result = manager.recordDecision(approvalId, 'approved', 'user333');

      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.duration).toBeLessThan(1000);
    });
  });

  describe('handleTimeout', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should auto-deny on timeout', () => {
      const approvalId = 'test-approval-10';
      manager.registerApproval(approvalId, {}, 1000);

      // Fast-forward time
      jest.advanceTimersByTime(1000);

      expect(manager.isPending(approvalId)).toBe(false);

      const history = manager.getHistory();
      const timedOut = history.find(a => a.id === approvalId);

      expect(timedOut).toMatchObject({
        status: 'timeout',
        decidedBy: 'system'
      });
    });

    it('should not timeout if decision made before expiry', () => {
      const approvalId = 'test-approval-11';
      manager.registerApproval(approvalId, {}, 1000);

      // Make decision before timeout
      jest.advanceTimersByTime(500);
      manager.recordDecision(approvalId, 'approved', 'user444');

      // Advance past timeout
      jest.advanceTimersByTime(600);

      const history = manager.getHistory();
      const approval = history.find(a => a.id === approvalId);

      expect(approval.status).toBe('approved');
      expect(approval.decidedBy).toBe('user444');
    });

    it('should handle multiple timeouts correctly', () => {
      const ids = ['timeout-1', 'timeout-2', 'timeout-3'];

      ids.forEach(id => manager.registerApproval(id, {}, 1000));

      jest.advanceTimersByTime(1000);

      const history = manager.getHistory();
      expect(history).toHaveLength(3);
      expect(history.every(a => a.status === 'timeout')).toBe(true);
    });
  });

  describe('getApproval', () => {
    it('should return pending approval by ID', () => {
      const approvalId = 'test-approval-12';
      manager.registerApproval(approvalId, { task: 'Test' });

      const approval = manager.getApproval(approvalId);

      expect(approval).toBeDefined();
      expect(approval.id).toBe(approvalId);
    });

    it('should return null for non-existent approval', () => {
      const approval = manager.getApproval('non-existent');

      expect(approval).toBeNull();
    });

    it('should return null for completed approval', () => {
      const approvalId = 'test-approval-13';
      manager.registerApproval(approvalId);
      manager.recordDecision(approvalId, 'approved', 'user555');

      const approval = manager.getApproval(approvalId);

      expect(approval).toBeNull();
    });
  });

  describe('getPendingApprovals', () => {
    it('should return all pending approvals', () => {
      const ids = ['pending-1', 'pending-2', 'pending-3'];

      ids.forEach(id => manager.registerApproval(id));

      const pending = manager.getPendingApprovals();

      expect(pending).toHaveLength(3);
      expect(pending.map(a => a.id).sort()).toEqual(ids.sort());
    });

    it('should not include completed approvals', () => {
      manager.registerApproval('pending-1');
      manager.registerApproval('pending-2');
      manager.recordDecision('pending-2', 'approved', 'user666');

      const pending = manager.getPendingApprovals();

      expect(pending).toHaveLength(1);
      expect(pending[0].id).toBe('pending-1');
    });
  });

  describe('getHistory', () => {
    it('should return approval history', () => {
      const ids = ['history-1', 'history-2', 'history-3'];

      ids.forEach(id => {
        manager.registerApproval(id);
        manager.recordDecision(id, 'approved', 'user777');
      });

      const history = manager.getHistory();

      expect(history).toHaveLength(3);
    });

    it('should respect limit parameter', () => {
      for (let i = 0; i < 10; i++) {
        manager.registerApproval(`history-${i}`);
        manager.recordDecision(`history-${i}`, 'approved', 'user888');
      }

      const history = manager.getHistory(5);

      expect(history).toHaveLength(5);
    });

    it('should return most recent entries when limited', () => {
      for (let i = 0; i < 5; i++) {
        manager.registerApproval(`recent-${i}`);
        manager.recordDecision(`recent-${i}`, 'approved', 'user999');
      }

      const history = manager.getHistory(3);

      expect(history[0].id).toBe('recent-2');
      expect(history[1].id).toBe('recent-3');
      expect(history[2].id).toBe('recent-4');
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', () => {
      // Create mix of approvals, denials, and timeouts
      manager.registerApproval('stat-1');
      manager.recordDecision('stat-1', 'approved', 'user-a');

      manager.registerApproval('stat-2');
      manager.recordDecision('stat-2', 'denied', 'user-b');

      manager.registerApproval('stat-3');
      manager.recordDecision('stat-3', 'approved', 'user-c');

      const stats = manager.getStats();

      expect(stats).toMatchObject({
        total: 3,
        pending: 0,
        approved: 2,
        denied: 1,
        timedOut: 0
      });
      expect(parseFloat(stats.approvalRate)).toBeCloseTo(66.7, 1);
    });

    it('should handle zero approvals', () => {
      const stats = manager.getStats();

      expect(stats).toMatchObject({
        total: 0,
        pending: 0,
        approved: 0,
        denied: 0,
        timedOut: 0,
        approvalRate: 0
      });
    });

    it('should calculate average response time', () => {
      manager.registerApproval('avg-1');
      manager.recordDecision('avg-1', 'approved', 'user-d');

      const stats = manager.getStats();

      expect(stats.avgResponseTime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('clearPending', () => {
    it('should clear all pending approvals', () => {
      manager.registerApproval('clear-1');
      manager.registerApproval('clear-2');
      manager.registerApproval('clear-3');

      manager.clearPending();

      expect(manager.getPendingApprovals()).toHaveLength(0);
    });

    it('should clear all timeout handlers', () => {
      manager.registerApproval('clear-4');
      manager.registerApproval('clear-5');

      manager.clearPending();

      expect(manager.timeoutHandlers.size).toBe(0);
    });
  });

  describe('cleanupHistory', () => {
    it('should remove old entries', () => {
      // Create old approval
      manager.registerApproval('old-1');
      manager.recordDecision('old-1', 'approved', 'user-e');

      // Manually set old decidedAt timestamp
      const history = manager.getHistory();
      const oldApproval = history.find(a => a.id === 'old-1');
      oldApproval.decidedAt = Date.now() - (25 * 60 * 60 * 1000); // 25 hours ago

      // Create recent approval
      manager.registerApproval('recent-1');
      manager.recordDecision('recent-1', 'approved', 'user-f');

      manager.cleanupHistory(24 * 60 * 60 * 1000); // 24 hours

      const updatedHistory = manager.getHistory();
      expect(updatedHistory).toHaveLength(1);
      expect(updatedHistory[0].id).toBe('recent-1');
    });

    it('should keep recent entries', () => {
      manager.registerApproval('keep-1');
      manager.recordDecision('keep-1', 'approved', 'user-g');

      manager.cleanupHistory(24 * 60 * 60 * 1000);

      const history = manager.getHistory();
      expect(history).toHaveLength(1);
    });
  });

  describe('edge cases', () => {
    it('should handle duplicate approval IDs gracefully', () => {
      const approvalId = 'duplicate-1';

      manager.registerApproval(approvalId);
      manager.registerApproval(approvalId); // Overwrites first

      expect(manager.getPendingApprovals()).toHaveLength(1);
    });

    it('should handle rapid decisions', () => {
      const approvalId = 'rapid-1';
      manager.registerApproval(approvalId);

      const result1 = manager.recordDecision(approvalId, 'approved', 'user-h');
      const result2 = manager.recordDecision(approvalId, 'denied', 'user-i');

      expect(result1).toBeDefined();
      expect(result2).toBeNull(); // Already decided
    });

    it('should handle empty metadata', () => {
      const approvalId = 'empty-meta';

      const approval = manager.registerApproval(approvalId);

      expect(approval.metadata).toEqual({});
    });

    it('should handle missing user ID in decision', () => {
      const approvalId = 'no-user';
      manager.registerApproval(approvalId);

      const result = manager.recordDecision(approvalId, 'approved');

      expect(result.decidedBy).toBeNull();
    });
  });
});
