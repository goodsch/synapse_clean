/**
 * Slack Notification Channel
 * Sends alerts to Slack using MCP integration
 */

class SlackChannel {
  constructor(options = {}) {
    this.defaultChannel = options.channel || '#synapse-alerts';
    this.mcpAvailable = false;

    // Severity to emoji mapping
    this.severityEmoji = {
      critical: '🚨',
      high: '⚠️',
      medium: '⚡',
      low: 'ℹ️'
    };

    // Severity to color mapping (Slack attachment colors)
    this.severityColors = {
      critical: 'danger',
      high: 'warning',
      medium: '#FFA500',
      low: 'good'
    };
  }

  /**
   * Send alert to Slack
   */
  async send(alert) {
    try {
      const emoji = this.severityEmoji[alert.severity] || '📊';
      const color = this.severityColors[alert.severity] || '#808080';

      // Build Slack blocks
      const blocks = this.buildBlocks(alert, emoji);

      // Determine channel based on severity
      const channel = alert.severity === 'critical'
        ? '#synapse-alerts'
        : this.defaultChannel;

      console.log(`[SlackChannel] Sending ${alert.severity} alert to ${channel}: ${alert.message}`);

      // Note: In production, this would use MCP Slack integration
      // For now, log the message
      this.logAlert(channel, blocks);

      return true;
    } catch (error) {
      console.error('[SlackChannel] Failed to send alert:', error);
      return false;
    }
  }

  /**
   * Build Slack block kit message
   */
  buildBlocks(alert, emoji) {
    const blocks = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${emoji} ${alert.name}`,
          emoji: true
        }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Severity:* ${alert.severity.toUpperCase()}\n*Message:* ${alert.message}`
        }
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `<!date^${Math.floor(alert.timestamp / 1000)}^{date_short_pretty} at {time}|${new Date(alert.timestamp).toISOString()}>`
          }
        ]
      }
    ];

    // Add metrics context if available
    if (alert.context?.metrics) {
      const metrics = alert.context.metrics;
      const fields = [];

      if (metrics.system?.cpu) {
        fields.push({
          type: 'mrkdwn',
          text: `*CPU:* ${metrics.system.cpu.usage}%`
        });
      }

      if (metrics.system?.memory) {
        fields.push({
          type: 'mrkdwn',
          text: `*Memory:* ${metrics.system.memory.usagePercent}%`
        });
      }

      if (metrics.application?.errors) {
        fields.push({
          type: 'mrkdwn',
          text: `*Error Rate:* ${metrics.application.errors.rate}%`
        });
      }

      if (fields.length > 0) {
        blocks.push({
          type: 'section',
          fields
        });
      }
    }

    // Add action buttons
    blocks.push({
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: '📊 View Dashboard'
          },
          url: 'http://localhost:8080/monitoring/dashboard',
          action_id: 'view_dashboard'
        },
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: '📝 View Logs'
          },
          url: 'http://localhost:8080/monitoring/logs',
          action_id: 'view_logs'
        }
      ]
    });

    return blocks;
  }

  /**
   * Log alert (fallback when MCP not available)
   */
  logAlert(channel, blocks) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Slack Alert to ${channel}`);
    console.log(`${'='.repeat(60)}`);
    console.log(JSON.stringify(blocks, null, 2));
    console.log(`${'='.repeat(60)}\n`);
  }
}

module.exports = SlackChannel;
