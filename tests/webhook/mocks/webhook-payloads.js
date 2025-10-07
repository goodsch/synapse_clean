/**
 * Mock Webhook Payloads
 *
 * Realistic Slack webhook payloads for testing
 */

/**
 * Generate approval button click payload
 */
function generateApprovalPayload(options = {}) {
  const {
    approvalId = 'test-approval-123',
    userId = 'U12345ABCDE',
    userName = 'testuser',
    channelId = 'C12345ABCDE',
    timestamp = '1234567890.123456',
    teamId = 'T12345ABCDE',
    originalText = 'Approve deployment to production?'
  } = options;

  return {
    type: 'block_actions',
    team: {
      id: teamId,
      domain: 'test-workspace'
    },
    user: {
      id: userId,
      username: userName,
      name: userName,
      team_id: teamId
    },
    api_app_id: 'A12345ABCDE',
    token: 'verification-token',
    container: {
      type: 'message',
      message_ts: timestamp,
      channel_id: channelId,
      is_ephemeral: false
    },
    trigger_id: '1234567890.12345.abcdef1234567890abcdef1234567890',
    channel: {
      id: channelId,
      name: 'test-channel'
    },
    message: {
      type: 'message',
      subtype: 'bot_message',
      text: originalText,
      ts: timestamp,
      username: 'Approval Bot',
      bot_id: 'B12345ABCDE',
      blocks: [
        {
          type: 'section',
          block_id: 'section-id',
          text: {
            type: 'mrkdwn',
            text: originalText,
            verbatim: false
          }
        },
        {
          type: 'actions',
          block_id: 'actions-id',
          elements: [
            {
              type: 'button',
              action_id: 'approve_button',
              text: {
                type: 'plain_text',
                text: 'Approve',
                emoji: true
              },
              value: approvalId,
              style: 'primary'
            },
            {
              type: 'button',
              action_id: 'deny_button',
              text: {
                type: 'plain_text',
                text: 'Deny',
                emoji: true
              },
              value: approvalId,
              style: 'danger'
            }
          ]
        }
      ]
    },
    response_url: 'https://hooks.slack.com/actions/T12345/12345/abcdef',
    actions: [
      {
        action_id: 'approve_button',
        block_id: 'actions-id',
        text: {
          type: 'plain_text',
          text: 'Approve',
          emoji: true
        },
        value: approvalId,
        style: 'primary',
        type: 'button',
        action_ts: '1234567890.123456'
      }
    ]
  };
}

/**
 * Generate denial button click payload
 */
function generateDenialPayload(options = {}) {
  const payload = generateApprovalPayload(options);

  payload.actions = [
    {
      action_id: 'deny_button',
      block_id: 'actions-id',
      text: {
        type: 'plain_text',
        text: 'Deny',
        emoji: true
      },
      value: options.approvalId || 'test-approval-123',
      style: 'danger',
      type: 'button',
      action_ts: '1234567890.123456'
    }
  ];

  return payload;
}

/**
 * Generate app mention event
 */
function generateAppMentionEvent(options = {}) {
  const {
    userId = 'U12345ABCDE',
    channelId = 'C12345ABCDE',
    text = '<@U12345BOT> status',
    timestamp = '1234567890.123456',
    teamId = 'T12345ABCDE'
  } = options;

  return {
    type: 'app_mention',
    user: userId,
    text,
    ts: timestamp,
    channel: channelId,
    event_ts: timestamp,
    team: teamId,
    blocks: [
      {
        type: 'rich_text',
        block_id: 'block-id',
        elements: [
          {
            type: 'rich_text_section',
            elements: [
              {
                type: 'user',
                user_id: 'U12345BOT'
              },
              {
                type: 'text',
                text: ' status'
              }
            ]
          }
        ]
      }
    ]
  };
}

/**
 * Generate Slack signature headers
 */
function generateSignatureHeaders(body, signingSecret, timestamp = null) {
  const crypto = require('crypto');

  const ts = timestamp || Math.floor(Date.now() / 1000).toString();
  const signatureBaseString = `v0:${ts}:${body}`;
  const signature = 'v0=' + crypto
    .createHmac('sha256', signingSecret)
    .update(signatureBaseString)
    .digest('hex');

  return {
    'X-Slack-Request-Timestamp': ts,
    'X-Slack-Signature': signature,
    'Content-Type': 'application/json'
  };
}

/**
 * Generate webhook request with signature
 */
function generateWebhookRequest(payload, signingSecret) {
  const body = JSON.stringify(payload);
  const headers = generateSignatureHeaders(body, signingSecret);

  return {
    headers,
    body,
    payload
  };
}

/**
 * Generate multiple approval requests
 */
function generateBulkApprovals(count, baseOptions = {}) {
  const approvals = [];

  for (let i = 0; i < count; i++) {
    approvals.push(
      generateApprovalPayload({
        ...baseOptions,
        approvalId: `bulk-approval-${i}`,
        userId: `U${String(i).padStart(10, '0')}`,
        userName: `user-${i}`,
        timestamp: `${1234567890 + i}.${String(i).padStart(6, '0')}`
      })
    );
  }

  return approvals;
}

/**
 * Generate approval with custom metadata
 */
function generateApprovalWithMetadata(metadata) {
  const payload = generateApprovalPayload();

  payload.message.blocks[0].text.text += `\n\n*Metadata:*\n${Object.entries(metadata)
    .map(([key, value]) => `• ${key}: ${value}`)
    .join('\n')}`;

  return payload;
}

/**
 * Generate expired approval payload
 */
function generateExpiredApprovalPayload(options = {}) {
  const payload = generateApprovalPayload(options);

  // Set old timestamp (6 minutes ago)
  const oldTimestamp = Math.floor(Date.now() / 1000) - 360;
  payload.container.message_ts = `${oldTimestamp}.123456`;
  payload.message.ts = `${oldTimestamp}.123456`;

  return payload;
}

/**
 * Generate malicious payload (for security testing)
 */
function generateMaliciousPayload(type = 'sql_injection') {
  const payloads = {
    sql_injection: {
      approvalId: "'; DROP TABLE approvals; --",
      userName: "admin'--"
    },
    xss: {
      approvalId: '<script>alert("XSS")</script>',
      userName: '<img src=x onerror=alert(1)>'
    },
    path_traversal: {
      approvalId: '../../../etc/passwd',
      userName: '../../sensitive-data'
    },
    command_injection: {
      approvalId: '; rm -rf /',
      userName: '`whoami`'
    },
    large_payload: {
      approvalId: 'x'.repeat(10000),
      userName: 'y'.repeat(10000)
    }
  };

  return generateApprovalPayload(payloads[type] || payloads.sql_injection);
}

/**
 * Generate invalid payload (missing required fields)
 */
function generateInvalidPayload(missingField) {
  const payload = generateApprovalPayload();

  switch (missingField) {
    case 'user':
      delete payload.user;
      break;
    case 'channel':
      delete payload.channel;
      break;
    case 'actions':
      delete payload.actions;
      break;
    case 'message':
      delete payload.message;
      break;
    case 'approvalId':
      delete payload.actions[0].value;
      break;
    default:
      delete payload[missingField];
  }

  return payload;
}

/**
 * Generate concurrent approval payloads
 */
function generateConcurrentApprovals(approvalId, userCount) {
  const payloads = [];

  for (let i = 0; i < userCount; i++) {
    const isApproval = i % 2 === 0;
    const generator = isApproval ? generateApprovalPayload : generateDenialPayload;

    payloads.push(
      generator({
        approvalId,
        userId: `U${String(i).padStart(10, '0')}`,
        userName: `user-${i}`,
        timestamp: `${1234567890}.${String(i).padStart(6, '0')}`
      })
    );
  }

  return payloads;
}

module.exports = {
  generateApprovalPayload,
  generateDenialPayload,
  generateAppMentionEvent,
  generateSignatureHeaders,
  generateWebhookRequest,
  generateBulkApprovals,
  generateApprovalWithMetadata,
  generateExpiredApprovalPayload,
  generateMaliciousPayload,
  generateInvalidPayload,
  generateConcurrentApprovals
};
