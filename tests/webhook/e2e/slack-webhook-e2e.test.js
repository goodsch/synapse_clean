/**
 * End-to-End Tests - Slack Webhook Flow
 *
 * Tests complete webhook flows from Slack interaction to response:
 * - Button click → approval/denial
 * - Message posting and updates
 * - Timeout scenarios
 * - Multi-user interactions
 */

const ApprovalStateManager = require('../../../scripts/webhook-server/approval-state-manager');

// Mock Slack Bolt App
class MockBoltApp {
  constructor() {
    this.actions = new Map();
    this.events = new Map();
    this.started = false;
  }

  action(actionId, handler) {
    this.actions.set(actionId, handler);
  }

  event(eventName, handler) {
    this.events.set(eventName, handler);
  }

  async start() {
    this.started = true;
  }

  // Simulate action trigger
  async triggerAction(actionId, payload) {
    const handler = this.actions.get(actionId);
    if (!handler) {
      throw new Error(`No handler for action: ${actionId}`);
    }

    const context = {
      ack: jest.fn().mockResolvedValue(undefined),
      body: payload,
      client: payload.client
    };

    await handler(context);
    return context;
  }

  // Simulate event trigger
  async triggerEvent(eventName, payload) {
    const handler = this.events.get(eventName);
    if (!handler) {
      throw new Error(`No handler for event: ${eventName}`);
    }

    const context = {
      event: payload.event,
      client: payload.client
    };

    await handler(context);
    return context;
  }
}

// Mock Slack Web Client
class MockWebClient {
  constructor() {
    this.messages = [];
    this.updates = [];
  }

  chat = {
    postMessage: async (params) => {
      this.messages.push(params);
      return {
        ok: true,
        ts: `${Date.now()}`,
        channel: params.channel
      };
    },

    update: async (params) => {
      this.updates.push(params);
      return {
        ok: true,
        ts: params.ts,
        channel: params.channel
      };
    }
  };

  getMessagesSent() {
    return this.messages;
  }

  getUpdates() {
    return this.updates;
  }

  clearHistory() {
    this.messages = [];
    this.updates = [];
  }
}

describe('Slack Webhook E2E', () => {
  let app;
  let client;
  let stateManager;

  beforeEach(() => {
    app = new MockBoltApp();
    client = new MockWebClient();
    stateManager = new ApprovalStateManager(5000);

    // Set up handlers (simulating server.js)
    app.action('approve_button', async ({ ack, body, client }) => {
      await ack();

      const approvalId = body.actions[0].value;
      const userId = body.user.id;
      const userName = body.user.name;

      if (!stateManager.isPending(approvalId)) {
        await client.chat.update({
          channel: body.channel.id,
          ts: body.message.ts,
          text: '⏰ Request expired',
          blocks: [{ type: 'section', text: { type: 'mrkdwn', text: '⏰ Request expired' } }]
        });
        return;
      }

      const approval = stateManager.recordDecision(approvalId, 'approved', userId);

      await client.chat.update({
        channel: body.channel.id,
        ts: body.message.ts,
        text: `✅ Approved by ${userName}`,
        blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `✅ Approved by ${userName}` } }]
      });
    });

    app.action('deny_button', async ({ ack, body, client }) => {
      await ack();

      const approvalId = body.actions[0].value;
      const userId = body.user.id;
      const userName = body.user.name;

      if (!stateManager.isPending(approvalId)) {
        await client.chat.update({
          channel: body.channel.id,
          ts: body.message.ts,
          text: '⏰ Request expired',
          blocks: [{ type: 'section', text: { type: 'mrkdwn', text: '⏰ Request expired' } }]
        });
        return;
      }

      const approval = stateManager.recordDecision(approvalId, 'denied', userId);

      await client.chat.update({
        channel: body.channel.id,
        ts: body.message.ts,
        text: `❌ Denied by ${userName}`,
        blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `❌ Denied by ${userName}` } }]
      });
    });

    app.event('app_mention', async ({ event, client }) => {
      const stats = stateManager.getStats();
      await client.chat.postMessage({
        channel: event.channel,
        text: `Webhook server is running! Stats: ${JSON.stringify(stats)}`
      });
    });
  });

  afterEach(() => {
    stateManager.clearPending();
  });

  describe('approval flow', () => {
    it('should complete full approval flow', async () => {
      const approvalId = 'e2e-approval-1';

      // Register approval
      stateManager.registerApproval(approvalId, {
        task: 'Deploy to production',
        requester: 'alice'
      });

      // Simulate button click
      const payload = {
        channel: { id: 'C12345' },
        user: { id: 'U12345', name: 'bob' },
        message: { ts: '1234567890.123456' },
        actions: [{ value: approvalId }],
        client
      };

      await app.triggerAction('approve_button', payload);

      // Verify acknowledgment
      expect(client.getUpdates()).toHaveLength(1);

      // Verify message update
      const update = client.getUpdates()[0];
      expect(update.text).toBe('✅ Approved by bob');
      expect(update.channel).toBe('C12345');
      expect(update.ts).toBe('1234567890.123456');

      // Verify state
      expect(stateManager.isPending(approvalId)).toBe(false);

      const history = stateManager.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        id: approvalId,
        status: 'approved',
        decidedBy: 'U12345'
      });
    });

    it('should complete full denial flow', async () => {
      const approvalId = 'e2e-denial-1';

      stateManager.registerApproval(approvalId, {
        task: 'Delete database',
        requester: 'charlie'
      });

      const payload = {
        channel: { id: 'C67890' },
        user: { id: 'U67890', name: 'diana' },
        message: { ts: '1234567890.654321' },
        actions: [{ value: approvalId }],
        client
      };

      await app.triggerAction('deny_button', payload);

      const update = client.getUpdates()[0];
      expect(update.text).toBe('❌ Denied by diana');

      const history = stateManager.getHistory();
      expect(history[0].status).toBe('denied');
    });
  });

  describe('timeout scenarios', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should handle timeout before approval', async () => {
      const approvalId = 'e2e-timeout-1';

      stateManager.registerApproval(approvalId, {}, 1000);

      // Fast-forward past timeout
      jest.advanceTimersByTime(1000);

      // Attempt approval after timeout
      const payload = {
        channel: { id: 'C11111' },
        user: { id: 'U11111', name: 'eve' },
        message: { ts: '1111111111.111111' },
        actions: [{ value: approvalId }],
        client
      };

      await app.triggerAction('approve_button', payload);

      const update = client.getUpdates()[0];
      expect(update.text).toBe('⏰ Request expired');
    });

    it('should allow approval before timeout', async () => {
      const approvalId = 'e2e-before-timeout-1';

      stateManager.registerApproval(approvalId, {}, 2000);

      // Approve before timeout
      jest.advanceTimersByTime(500);

      const payload = {
        channel: { id: 'C22222' },
        user: { id: 'U22222', name: 'frank' },
        message: { ts: '2222222222.222222' },
        actions: [{ value: approvalId }],
        client
      };

      await app.triggerAction('approve_button', payload);

      const update = client.getUpdates()[0];
      expect(update.text).toBe('✅ Approved by frank');

      // Verify no timeout triggers after decision
      jest.advanceTimersByTime(2000);

      const history = stateManager.getHistory();
      expect(history[0].status).toBe('approved'); // Still approved, not timed out
    });
  });

  describe('multi-user interactions', () => {
    it('should handle first responder wins', async () => {
      const approvalId = 'e2e-race-1';

      stateManager.registerApproval(approvalId);

      // First user approves
      await app.triggerAction('approve_button', {
        channel: { id: 'C33333' },
        user: { id: 'U33333', name: 'user1' },
        message: { ts: '3333333333.333333' },
        actions: [{ value: approvalId }],
        client
      });

      // Second user tries to deny
      await app.triggerAction('deny_button', {
        channel: { id: 'C33333' },
        user: { id: 'U44444', name: 'user2' },
        message: { ts: '3333333333.333333' },
        actions: [{ value: approvalId }],
        client
      });

      const updates = client.getUpdates();
      expect(updates).toHaveLength(2);

      // First update should be approval
      expect(updates[0].text).toBe('✅ Approved by user1');

      // Second update should be expired
      expect(updates[1].text).toBe('⏰ Request expired');

      // History should only have one entry
      const history = stateManager.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0].status).toBe('approved');
    });

    it('should track multiple concurrent approvals', async () => {
      const approvals = [
        { id: 'concurrent-1', user: 'alice', userId: 'U1' },
        { id: 'concurrent-2', user: 'bob', userId: 'U2' },
        { id: 'concurrent-3', user: 'charlie', userId: 'U3' }
      ];

      // Register all approvals
      approvals.forEach(a => stateManager.registerApproval(a.id));

      // Process all approvals
      for (const approval of approvals) {
        await app.triggerAction('approve_button', {
          channel: { id: 'C44444' },
          user: { id: approval.userId, name: approval.user },
          message: { ts: `${Date.now()}.444444` },
          actions: [{ value: approval.id }],
          client
        });
      }

      const updates = client.getUpdates();
      expect(updates).toHaveLength(3);

      approvals.forEach((approval, index) => {
        expect(updates[index].text).toBe(`✅ Approved by ${approval.user}`);
      });

      const history = stateManager.getHistory();
      expect(history).toHaveLength(3);
    });
  });

  describe('health check', () => {
    it('should respond to app mention with stats', async () => {
      // Create some history
      stateManager.registerApproval('stat-1');
      stateManager.recordDecision('stat-1', 'approved', 'U55555');

      stateManager.registerApproval('stat-2');
      stateManager.recordDecision('stat-2', 'denied', 'U66666');

      // Trigger app mention
      await app.triggerEvent('app_mention', {
        event: { channel: 'C55555' },
        client
      });

      const messages = client.getMessagesSent();
      expect(messages).toHaveLength(1);

      const message = messages[0];
      expect(message.channel).toBe('C55555');
      expect(message.text).toContain('Webhook server is running');
      expect(message.text).toContain('total');
      expect(message.text).toContain('approved');
      expect(message.text).toContain('denied');
    });
  });

  describe('message formatting', () => {
    it('should include emoji in approval message', async () => {
      const approvalId = 'format-1';
      stateManager.registerApproval(approvalId);

      await app.triggerAction('approve_button', {
        channel: { id: 'C66666' },
        user: { id: 'U77777', name: 'user' },
        message: { ts: '6666666666.666666' },
        actions: [{ value: approvalId }],
        client
      });

      const update = client.getUpdates()[0];
      expect(update.text).toMatch(/^✅/);
    });

    it('should include emoji in denial message', async () => {
      const approvalId = 'format-2';
      stateManager.registerApproval(approvalId);

      await app.triggerAction('deny_button', {
        channel: { id: 'C77777' },
        user: { id: 'U88888', name: 'user' },
        message: { ts: '7777777777.777777' },
        actions: [{ value: approvalId }],
        client
      });

      const update = client.getUpdates()[0];
      expect(update.text).toMatch(/^❌/);
    });

    it('should include user name in message', async () => {
      const approvalId = 'format-3';
      stateManager.registerApproval(approvalId);

      await app.triggerAction('approve_button', {
        channel: { id: 'C88888' },
        user: { id: 'U99999', name: 'specific-user-name' },
        message: { ts: '8888888888.888888' },
        actions: [{ value: approvalId }],
        client
      });

      const update = client.getUpdates()[0];
      expect(update.text).toContain('specific-user-name');
    });

    it('should include blocks in message update', async () => {
      const approvalId = 'format-4';
      stateManager.registerApproval(approvalId);

      await app.triggerAction('approve_button', {
        channel: { id: 'C99999' },
        user: { id: 'U00000', name: 'user' },
        message: { ts: '9999999999.999999' },
        actions: [{ value: approvalId }],
        client
      });

      const update = client.getUpdates()[0];
      expect(update.blocks).toBeDefined();
      expect(update.blocks[0].type).toBe('section');
      expect(update.blocks[0].text.type).toBe('mrkdwn');
    });
  });

  describe('error resilience', () => {
    it('should handle missing approval ID', async () => {
      const payload = {
        channel: { id: 'C00001' },
        user: { id: 'U00001', name: 'user' },
        message: { ts: '0000000001.000001' },
        actions: [{ value: 'non-existent-approval' }],
        client
      };

      await app.triggerAction('approve_button', payload);

      const update = client.getUpdates()[0];
      expect(update.text).toBe('⏰ Request expired');
    });

    it('should handle Slack API errors gracefully', async () => {
      const approvalId = 'error-1';
      stateManager.registerApproval(approvalId);

      // Mock client error
      const errorClient = new MockWebClient();
      errorClient.chat.update = jest.fn().mockRejectedValue(new Error('Slack API error'));

      const payload = {
        channel: { id: 'C00002' },
        user: { id: 'U00002', name: 'user' },
        message: { ts: '0000000002.000002' },
        actions: [{ value: approvalId }],
        client: errorClient
      };

      // The action will fail to update the message but decision should be recorded
      // We expect the promise to reject because the mock Slack client throws
      await expect(
        app.triggerAction('approve_button', payload)
      ).rejects.toThrow('Slack API error');

      // Decision should still be recorded despite the error
      expect(stateManager.isPending(approvalId)).toBe(false);
    });
  });

  describe('statistics tracking', () => {
    it('should track approval statistics', async () => {
      const approvals = [
        { id: 'stat-1', decision: 'approve_button' },
        { id: 'stat-2', decision: 'approve_button' },
        { id: 'stat-3', decision: 'deny_button' }
      ];

      for (const approval of approvals) {
        stateManager.registerApproval(approval.id);

        await app.triggerAction(approval.decision, {
          channel: { id: 'C-stats' },
          user: { id: 'U-stats', name: 'user' },
          message: { ts: `${Date.now()}.stats` },
          actions: [{ value: approval.id }],
          client
        });
      }

      const stats = stateManager.getStats();

      expect(stats.total).toBe(3);
      expect(stats.approved).toBe(2);
      expect(stats.denied).toBe(1);
      expect(parseFloat(stats.approvalRate)).toBeCloseTo(66.7, 1);
    });
  });
});
