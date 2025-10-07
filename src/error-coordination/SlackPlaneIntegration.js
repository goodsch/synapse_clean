/**
 * SlackPlaneIntegration - Real-time error alerting and project tracking
 * Integrates error coordination with Slack notifications and Plane issue tracking
 */

const axios = require('axios');

class SlackPlaneIntegration {
    constructor(config = {}) {
        this.config = {
            slackWebhookUrl: process.env.SLACK_WEBHOOK_URL || config.slackWebhookUrl,
            planeApiUrl: process.env.PLANE_API_URL || 'http://192.168.86.60:8887/api',
            planeApiToken: process.env.PLANE_API_TOKEN || config.planeApiToken,
            planeProjectId: '67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13',
            planeWorkspace: 'synapse',
            alertChannels: {
                critical: '#synapse-alerts',
                errors: '#synapse-dev',
                recovery: '#synapse-status',
                wins: '#synapse-wins'
            },
            ...config
        };

        this.errorHistory = new Map();
        this.issueCache = new Map();
    }

    /**
     * Handle error notification to Slack and Plane
     */
    async notifyError(errorEntry) {
        try {
            // Determine severity and routing
            const severity = this.mapSeverity(errorEntry);
            const channel = this.selectChannel(severity);

            // Create Slack notification
            await this.sendSlackNotification(channel, {
                type: 'error',
                errorEntry,
                severity
            });

            // Create Plane issue for high-severity errors
            if (severity === 'critical' || severity === 'high') {
                const issue = await this.createPlaneIssue(errorEntry, severity);
                errorEntry.planeIssueId = issue?.id;
                errorEntry.planeIssueUrl = issue?.url;

                // Update Slack with Plane link
                if (issue) {
                    await this.sendSlackNotification(channel, {
                        type: 'issue-created',
                        errorEntry,
                        issue
                    });
                }
            }

            // Store in history
            this.errorHistory.set(errorEntry.id, {
                ...errorEntry,
                notifiedAt: Date.now(),
                slackChannel: channel
            });

            return {
                success: true,
                channel,
                planeIssue: errorEntry.planeIssueId
            };

        } catch (error) {
            console.error('Failed to notify error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Notify successful error recovery
     */
    async notifyRecovery(errorEntry, recoveryDetails) {
        try {
            // Send to wins channel
            await this.sendSlackNotification(this.config.alertChannels.wins, {
                type: 'recovery',
                errorEntry,
                recoveryDetails
            });

            // Update Plane issue if exists
            if (errorEntry.planeIssueId) {
                await this.updatePlaneIssue(errorEntry.planeIssueId, {
                    state: 'done',
                    comment: `✅ Automatically recovered: ${recoveryDetails.strategy}`
                });
            }

            return { success: true };

        } catch (error) {
            console.error('Failed to notify recovery:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Notify cascade prevention
     */
    async notifyCascadePrevention(errorEntry, preventionDetails) {
        try {
            await this.sendSlackNotification(this.config.alertChannels.alerts, {
                type: 'cascade-prevented',
                errorEntry,
                preventionDetails
            });

            return { success: true };

        } catch (error) {
            console.error('Failed to notify cascade prevention:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Send Slack notification with Block Kit formatting
     */
    async sendSlackNotification(channel, payload) {
        if (!this.config.slackWebhookUrl) {
            console.warn('Slack webhook URL not configured, skipping notification');
            return null;
        }

        try {
            const blocks = this.buildSlackBlocks(payload);

            const response = await axios.post(this.config.slackWebhookUrl, {
                channel,
                blocks,
                text: this.buildFallbackText(payload) // Fallback for notifications
            });

            return response.data;

        } catch (error) {
            console.error('Failed to send Slack notification:', error.message);
            throw error;
        }
    }

    /**
     * Build Slack Block Kit blocks based on notification type
     */
    buildSlackBlocks(payload) {
        const { type, errorEntry, severity, recoveryDetails, preventionDetails, issue } = payload;

        switch (type) {
            case 'error':
                return this.buildErrorBlocks(errorEntry, severity);

            case 'recovery':
                return this.buildRecoveryBlocks(errorEntry, recoveryDetails);

            case 'cascade-prevented':
                return this.buildCascadeBlocks(errorEntry, preventionDetails);

            case 'issue-created':
                return this.buildIssueCreatedBlocks(errorEntry, issue);

            default:
                return this.buildGenericBlocks(payload);
        }
    }

    /**
     * Build error notification blocks
     */
    buildErrorBlocks(errorEntry, severity) {
        const emoji = this.getSeverityEmoji(severity);
        const color = this.getSeverityColor(severity);

        return [
            {
                type: 'header',
                text: {
                    type: 'plain_text',
                    text: `${emoji} ${severity.toUpperCase()} Error Detected`
                }
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*Error ID:*\n${errorEntry.id}`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Type:*\n${errorEntry.type}`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Severity:*\n${severity}/5`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Status:*\n${errorEntry.status}`
                    }
                ]
            },
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `*Error Message:*\n\`\`\`${errorEntry.error.message}\`\`\``
                }
            },
            {
                type: 'context',
                elements: [
                    {
                        type: 'mrkdwn',
                        text: `Timestamp: ${new Date(errorEntry.timestamp).toISOString()}`
                    }
                ]
            }
        ];
    }

    /**
     * Build recovery notification blocks
     */
    buildRecoveryBlocks(errorEntry, recoveryDetails) {
        return [
            {
                type: 'header',
                text: {
                    type: 'plain_text',
                    text: '🎉 Error Recovered Successfully'
                }
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*Error ID:*\n${errorEntry.id}`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Strategy:*\n${recoveryDetails.strategy}`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Duration:*\n${(recoveryDetails.duration / 1000).toFixed(2)}s`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Success Rate:*\n${(recoveryDetails.successRate * 100).toFixed(1)}%`
                    }
                ]
            },
            errorEntry.planeIssueUrl ? {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `<${errorEntry.planeIssueUrl}|View in Plane>`
                }
            } : null
        ].filter(Boolean);
    }

    /**
     * Build cascade prevention blocks
     */
    buildCascadeBlocks(errorEntry, preventionDetails) {
        return [
            {
                type: 'header',
                text: {
                    type: 'plain_text',
                    text: '🛡️ Cascade Failure Prevented'
                }
            },
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `Successfully prevented cascading failure for error *${errorEntry.id}*`
                }
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*Correlated Errors:*\n${errorEntry.correlations?.length || 0}`
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Actions Taken:*\n${preventionDetails.actions?.join(', ') || 'Circuit breaker activated'}`
                    }
                ]
            }
        ];
    }

    /**
     * Build issue created blocks
     */
    buildIssueCreatedBlocks(errorEntry, issue) {
        return [
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `📝 *Plane Issue Created*\n<${issue.url}|SYNAP-${issue.sequence_id}: ${issue.name}>`
                }
            }
        ];
    }

    /**
     * Build generic notification blocks
     */
    buildGenericBlocks(payload) {
        return [
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: JSON.stringify(payload, null, 2)
                }
            }
        ];
    }

    /**
     * Create Plane issue for error
     */
    async createPlaneIssue(errorEntry, severity) {
        if (!this.config.planeApiToken) {
            console.warn('Plane API token not configured, skipping issue creation');
            return null;
        }

        try {
            const issueName = `[${severity.toUpperCase()}] ${errorEntry.type}: ${errorEntry.error.message}`;
            const description = this.buildIssueDescription(errorEntry);

            const response = await axios.post(
                `${this.config.planeApiUrl}/workspaces/${this.config.planeWorkspace}/projects/${this.config.planeProjectId}/issues/`,
                {
                    name: issueName.substring(0, 255), // Plane has length limit
                    description_html: description,
                    priority: this.mapSeverityToPlanePriority(severity),
                    labels: ['error-coordination', severity, errorEntry.type],
                    state: this.getPlaneStateId('in-progress') // Start in progress
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.config.planeApiToken}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const issue = response.data;
            const issueUrl = `http://192.168.86.60:8887/${this.config.planeWorkspace}/projects/${this.config.planeProjectId}/issues/${issue.id}`;

            // Cache issue
            this.issueCache.set(errorEntry.id, {
                ...issue,
                url: issueUrl
            });

            return {
                ...issue,
                url: issueUrl
            };

        } catch (error) {
            console.error('Failed to create Plane issue:', error.message);
            return null;
        }
    }

    /**
     * Update Plane issue
     */
    async updatePlaneIssue(issueId, updates) {
        if (!this.config.planeApiToken) {
            return null;
        }

        try {
            const payload = {};

            if (updates.state) {
                payload.state = this.getPlaneStateId(updates.state);
            }

            if (updates.priority) {
                payload.priority = updates.priority;
            }

            // Add comment if provided
            if (updates.comment) {
                await axios.post(
                    `${this.config.planeApiUrl}/workspaces/${this.config.planeWorkspace}/projects/${this.config.planeProjectId}/issues/${issueId}/comments/`,
                    {
                        comment_html: `<p>${updates.comment}</p>`
                    },
                    {
                        headers: {
                            'Authorization': `Bearer ${this.config.planeApiToken}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );
            }

            // Update issue if there are changes
            if (Object.keys(payload).length > 0) {
                const response = await axios.patch(
                    `${this.config.planeApiUrl}/workspaces/${this.config.planeWorkspace}/projects/${this.config.planeProjectId}/issues/${issueId}/`,
                    payload,
                    {
                        headers: {
                            'Authorization': `Bearer ${this.config.planeApiToken}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );

                return response.data;
            }

            return null;

        } catch (error) {
            console.error('Failed to update Plane issue:', error.message);
            return null;
        }
    }

    /**
     * Build issue description
     */
    buildIssueDescription(errorEntry) {
        return `
<h3>Error Details</h3>
<ul>
  <li><strong>Error ID:</strong> ${errorEntry.id}</li>
  <li><strong>Type:</strong> ${errorEntry.type}</li>
  <li><strong>Severity:</strong> ${errorEntry.severity}/5</li>
  <li><strong>Timestamp:</strong> ${new Date(errorEntry.timestamp).toISOString()}</li>
</ul>

<h3>Error Message</h3>
<pre>${errorEntry.error.message}</pre>

<h3>Stack Trace</h3>
<pre>${errorEntry.error.stack || 'Not available'}</pre>

<h3>Context</h3>
<pre>${JSON.stringify(errorEntry.context, null, 2)}</pre>

<h3>Recovery Status</h3>
<p>Status: ${errorEntry.status}</p>
<p>Recovery Attempts: ${errorEntry.recoveryAttempts || 0}</p>

${errorEntry.correlations?.length > 0 ? `
<h3>Correlated Errors</h3>
<p>This error is correlated with ${errorEntry.correlations.length} other error(s)</p>
` : ''}
`;
    }

    /**
     * Build fallback text for notifications
     */
    buildFallbackText(payload) {
        const { type, errorEntry, severity } = payload;

        switch (type) {
            case 'error':
                return `${severity.toUpperCase()} Error: ${errorEntry.type} - ${errorEntry.error.message}`;
            case 'recovery':
                return `Error ${errorEntry.id} recovered successfully`;
            case 'cascade-prevented':
                return `Cascade failure prevented for error ${errorEntry.id}`;
            default:
                return 'Error coordination notification';
        }
    }

    /**
     * Map error severity to display level
     */
    mapSeverity(errorEntry) {
        const severity = errorEntry.severity || 2;
        if (severity >= 5) return 'critical';
        if (severity >= 4) return 'high';
        if (severity >= 3) return 'medium';
        return 'low';
    }

    /**
     * Select appropriate Slack channel based on severity
     */
    selectChannel(severity) {
        switch (severity) {
            case 'critical':
                return this.config.alertChannels.critical;
            case 'high':
            case 'medium':
                return this.config.alertChannels.errors;
            default:
                return this.config.alertChannels.recovery;
        }
    }

    /**
     * Get severity emoji
     */
    getSeverityEmoji(severity) {
        const emojis = {
            critical: '🚨',
            high: '⚠️',
            medium: '⚡',
            low: 'ℹ️'
        };
        return emojis[severity] || 'ℹ️';
    }

    /**
     * Get severity color for Slack
     */
    getSeverityColor(severity) {
        const colors = {
            critical: '#FF0000',
            high: '#FF6B00',
            medium: '#FFD700',
            low: '#36A64F'
        };
        return colors[severity] || '#808080';
    }

    /**
     * Map severity to Plane priority
     */
    mapSeverityToPlanePriority(severity) {
        const priorityMap = {
            critical: 'urgent',
            high: 'high',
            medium: 'medium',
            low: 'low'
        };
        return priorityMap[severity] || 'medium';
    }

    /**
     * Get Plane state ID by name
     */
    getPlaneStateId(stateName) {
        const states = {
            'backlog': '2f308bb8-fc43-4168-bff9-d38219daf32d',
            'todo': 'dd91e085-8213-4161-a92d-66bb034d40ac',
            'in-progress': '92c30329-b6d5-4007-ae06-4d34b83a51fb',
            'done': '718f1edf-a65f-4125-a7fe-322a7b38ec54',
            'cancelled': '2d3b0598-30fc-4e52-aac7-d35c7585894a'
        };
        return states[stateName] || states['in-progress'];
    }

    /**
     * Get error notification history
     */
    getNotificationHistory() {
        return Array.from(this.errorHistory.values());
    }

    /**
     * Get cached Plane issues
     */
    getCachedIssues() {
        return Array.from(this.issueCache.values());
    }
}

module.exports = SlackPlaneIntegration;