/**
 * Integration Tests - Event Routing
 *
 * Tests end-to-end event flow including:
 * - Button action handling
 * - State management integration
 * - IPC communication
 * - Message updates
 */

const fs = require('fs');
const path = require('path');
const ApprovalStateManager = require('../../../scripts/webhook-server/approval-state-manager');

// Mock Slack client
class MockSlackClient {
  constructor() {
    this.messages = [];
    this.updates = [];
  }

  async chat.postMessage(params) {
    this.messages.push(params);
    return { ok: true, ts: `${Date.now()}` };
  }

  async chat.update(params) {
    this.updates.push(params);
    return { ok: true };
  }

  getLastUpdate() {
    return this.updates[this.updates.length - 1];
  }

  clearHistory() {
    this.messages = [];
    this.updates = [];
  }
}

// Mock IPC Manager
class MockIPCManager {
  constructor() {
    this.decisions = [];
  }

  writeDecision(approvalId, decision, metadata = {}) {
    this.decisions.push({ approvalId, decision, metadata, timestamp: Date.now() });
    return true;
  }

  getLastDecision() {
    return this.decisions[this.decisions.length - 1];
  }

  clearDecisions() {
    this.decisions = [];
  }
}

// Simulate webhook event handlers
class WebhookEventRouter {
  constructor(stateManager, ipcManager, slackClient) {
    this.stateManager = stateManager;
    this.ipcManager = ipcManager;
    this.slackClient = slackClient;
  }

  async handleApprove(approvalId, userId, userName, messageContext) {
    // Check if still pending
    if (!this.stateManager.isPending(approvalId)) {
      await this.updateMessage(messageContext, approvalId, 'expired', userName);
      return { success: false, reason: 'expired' };
    }

    // Record decision
    const approval = this.stateManager.recordDecision(approvalId, 'approved', userId);

    // Write to IPC
    this.ipcManager.writeDecision(approvalId, 'approved', {
      userId,
      userName,
      duration: approval.duration
    });

    // Update message
    await this.updateMessage(messageContext, approvalId, 'approved', userName);

    return { success: true, approval };
  }

  async handleDeny(approvalId, userId, userName, messageContext) {
    if (!this.stateManager.isPending(approvalId)) {
      await this.updateMessage(messageContext, approvalId, 'expired', userName);
      return { success: false, reason: 'expired' };
    }

    const approval = this.stateManager.recordDecision(approvalId, 'denied', userId);

    this.ipcManager.writeDecision(approvalId, 'denied', {
      userId,
      userName,
      duration: approval.duration
    });

    await this.updateMessage(messageContext, approvalId, 'denied', userName);

    return { success: true, approval };
  }

  async updateMessage(context, approvalId, decision, userName) {
    const emoji = decision === 'approved' ? '✅' : decision === 'denied' ? '❌' : '⏰';
    const text = decision === 'approved'
      ? `Approved by ${userName}`
      : decision === 'denied'
      ? `Denied by ${userName}`
      : 'Request expired';

    await this.slackClient.chat.update({
      channel: context.channel,
      ts: context.ts,
      text: `${emoji} ${text}`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${emoji} *${text}*\n\n${context.originalText}`
          }
        }
      ]
    });
  }
}

describe('Event Routing Integration', () => {
  let stateManager;
  let ipcManager;
  let slackClient;
  let router;

  beforeEach(() => {
    stateManager = new ApprovalStateManager(5000);
    ipcManager = new MockIPCManager();
    slackClient = new MockSlackClient();
    router = new WebhookEventRouter(stateManager, ipcManager, slackClient);
  });

  afterEach(() => {
    stateManager.clearPending();
  });

  describe('approval flow', () => {
    it('should handle complete approval flow', async () => {
      const approvalId = 'flow-approval-1';
      const userId = 'U12345';
      const userName = 'alice';
      const messageContext = {
        channel: 'C12345',
        ts: '1234567890.123456',
        originalText: 'Deploy to production?'
      };

      // Register approval
      stateManager.registerApproval(approvalId, {
        task: 'Deploy to production',
        requester: 'bob'
      });

      // Handle approval
      const result = await router.handleApprove(approvalId, userId, userName, messageContext);

      // Verify success
      expect(result.success).toBe(true);
      expect(result.approval).toBeDefined();
      expect(result.approval.status).toBe('approved');

      // Verify state updated
      expect(stateManager.isPending(approvalId)).toBe(false);

      // Verify IPC written
      const ipcDecision = ipcManager.getLastDecision();
      expect(ipcDecision).toMatchObject({
        approvalId,
        decision: 'approved',
        metadata: { userId, userName }
      });

      // Verify message updated
      const messageUpdate = slackClient.getLastUpdate();
      expect(messageUpdate).toBeDefined();
      expect(messageUpdate.text).toContain('Approved by alice');
    });

    it('should handle complete denial flow', async () => {
      const approvalId = 'flow-denial-1';
      const userId = 'U67890';
      const userName = 'bob';
      const messageContext = {
        channel: 'C67890',
        ts: '1234567890.654321',
        originalText: 'Delete database?'
      };

      stateManager.registerApproval(approvalId, {
        task: 'Delete database',
        requester: 'alice'
      });

      const result = await router.handleDeny(approvalId, userId, userName, messageContext);

      expect(result.success).toBe(true);
      expect(result.approval.status).toBe('denied');

      const ipcDecision = ipcManager.getLastDecision();
      expect(ipcDecision.decision).toBe('denied');

      const messageUpdate = slackClient.getLastUpdate();
      expect(messageUpdate.text).toContain('Denied by bob');
    });

    it('should reject approval after decision made', async () => {
      const approvalId = 'duplicate-decision-1';
      const messageContext = {
        channel: 'C11111',
        ts: '1111111111.111111',
        originalText: 'Test action?'
      };

      stateManager.registerApproval(approvalId);

      // First approval
      await router.handleApprove(approvalId, 'U1', 'user1', messageContext);

      // Attempt second approval
      const result = await router.handleDeny(approvalId, 'U2', 'user2', messageContext);

      expect(result.success).toBe(false);
      expect(result.reason).toBe('expired');
    });

    it('should handle timeout during approval flow', async () => {
      jest.useFakeTimers();

      const approvalId = 'timeout-flow-1';
      const messageContext = {
        channel: 'C22222',
        ts: '2222222222.222222',
        originalText: 'Timeout test?'
      };

      stateManager.registerApproval(approvalId, {}, 1000);

      // Fast-forward past timeout
      jest.advanceTimersByTime(1000);

      // Attempt to approve after timeout
      const result = await router.handleApprove(approvalId, 'U3', 'user3', messageContext);

      expect(result.success).toBe(false);
      expect(result.reason).toBe('expired');

      jest.useRealTimers();
    });
  });

  describe('message updates', () => {
    it('should update message with approval emoji and text', async () => {
      const approvalId = 'msg-update-1';
      const messageContext = {
        channel: 'C33333',
        ts: '3333333333.333333',
        originalText: 'Original request text'
      };

      stateManager.registerApproval(approvalId);

      await router.handleApprove(approvalId, 'U4', 'alice', messageContext);

      const update = slackClient.getLastUpdate();

      expect(update.channel).toBe('C33333');
      expect(update.ts).toBe('3333333333.333333');
      expect(update.text).toContain('✅');
      expect(update.text).toContain('Approved by alice');
      expect(update.blocks[0].text.text).toContain('Original request text');
    });

    it('should update message with denial emoji and text', async () => {
      const approvalId = 'msg-update-2';
      const messageContext = {
        channel: 'C44444',
        ts: '4444444444.444444',
        originalText: 'Another request'
      };

      stateManager.registerApproval(approvalId);

      await router.handleDeny(approvalId, 'U5', 'bob', messageContext);

      const update = slackClient.getLastUpdate();

      expect(update.text).toContain('❌');
      expect(update.text).toContain('Denied by bob');
    });

    it('should update message for expired request', async () => {
      const approvalId = 'msg-expired-1';
      const messageContext = {
        channel: 'C55555',
        ts: '5555555555.555555',
        originalText: 'Expired request'
      };

      // Don't register approval - simulate expired state

      await router.handleApprove(approvalId, 'U6', 'charlie', messageContext);

      const update = slackClient.getLastUpdate();

      expect(update.text).toContain('⏰');
      expect(update.text).toContain('Request expired');
    });
  });

  describe('IPC integration', () => {
    it('should write decision metadata to IPC', async () => {
      const approvalId = 'ipc-integration-1';
      const userId = 'U7';
      const userName = 'diana';
      const messageContext = {
        channel: 'C66666',
        ts: '6666666666.666666',
        originalText: 'IPC test'
      };

      stateManager.registerApproval(approvalId, { task: 'Test task' });

      await router.handleApprove(approvalId, userId, userName, messageContext);

      const decision = ipcManager.getLastDecision();

      expect(decision).toMatchObject({
        approvalId,
        decision: 'approved',
        metadata: {
          userId,
          userName
        }
      });
      expect(decision.metadata.duration).toBeDefined();
    });

    it('should write multiple decisions in order', async () => {
      const approvals = [
        { id: 'multi-1', user: 'U8', name: 'user8' },
        { id: 'multi-2', user: 'U9', name: 'user9' },
        { id: 'multi-3', user: 'U10', name: 'user10' }
      ];

      const messageContext = {
        channel: 'C77777',
        ts: '7777777777.777777',
        originalText: 'Multi-decision test'
      };

      for (const approval of approvals) {
        stateManager.registerApproval(approval.id);
        await router.handleApprove(approval.id, approval.user, approval.name, messageContext);
      }

      expect(ipcManager.decisions).toHaveLength(3);

      approvals.forEach((approval, index) => {
        expect(ipcManager.decisions[index].approvalId).toBe(approval.id);
      });
    });
  });

  describe('state management integration', () => {
    it('should transition from pending to completed', async () => {
      const approvalId = 'state-transition-1';
      const messageContext = {
        channel: 'C88888',
        ts: '8888888888.888888',
        originalText: 'State test'
      };

      stateManager.registerApproval(approvalId);

      expect(stateManager.isPending(approvalId)).toBe(true);

      await router.handleApprove(approvalId, 'U11', 'user11', messageContext);

      expect(stateManager.isPending(approvalId)).toBe(false);

      const history = stateManager.getHistory();
      const completed = history.find(a => a.id === approvalId);

      expect(completed).toBeDefined();
      expect(completed.status).toBe('approved');
    });

    it('should update statistics after decisions', async () => {
      const messageContext = {
        channel: 'C99999',
        ts: '9999999999.999999',
        originalText: 'Stats test'
      };

      stateManager.registerApproval('stats-1');
      await router.handleApprove('stats-1', 'U12', 'user12', messageContext);

      stateManager.registerApproval('stats-2');
      await router.handleDeny('stats-2', 'U13', 'user13', messageContext);

      stateManager.registerApproval('stats-3');
      await router.handleApprove('stats-3', 'U14', 'user14', messageContext);

      const stats = stateManager.getStats();

      expect(stats.total).toBe(3);
      expect(stats.approved).toBe(2);
      expect(stats.denied).toBe(1);
      expect(parseFloat(stats.approvalRate)).toBeCloseTo(66.7, 1);
    });
  });

  describe('error scenarios', () => {
    it('should handle Slack API errors gracefully', async () => {
      // Mock Slack error
      slackClient.chat.update = jest.fn().mockRejectedValue(new Error('Slack API error'));

      const approvalId = 'error-slack-1';
      const messageContext = {
        channel: 'C00000',
        ts: '0000000000.000000',
        originalText: 'Error test'
      };

      stateManager.registerApproval(approvalId);

      // Should not throw
      await expect(
        router.handleApprove(approvalId, 'U15', 'user15', messageContext)
      ).resolves.toBeDefined();

      // Decision should still be recorded
      expect(stateManager.isPending(approvalId)).toBe(false);
    });

    it('should handle IPC write failures gracefully', async () => {
      // Mock IPC failure
      ipcManager.writeDecision = jest.fn().mockReturnValue(false);

      const approvalId = 'error-ipc-1';
      const messageContext = {
        channel: 'C11111',
        ts: '1111111111.111111',
        originalText: 'IPC error test'
      };

      stateManager.registerApproval(approvalId);

      const result = await router.handleApprove(approvalId, 'U16', 'user16', messageContext);

      // Should still succeed
      expect(result.success).toBe(true);
      expect(stateManager.isPending(approvalId)).toBe(false);
    });

    it('should handle missing message context', async () => {
      const approvalId = 'error-context-1';
      const invalidContext = null;

      stateManager.registerApproval(approvalId);

      // Should not throw
      await expect(
        router.handleApprove(approvalId, 'U17', 'user17', invalidContext)
      ).resolves.toBeDefined();
    });
  });
});
