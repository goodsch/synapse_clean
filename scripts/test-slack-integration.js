#!/usr/bin/env node

/**
 * Test script for Slack MCP Integration with Synapse
 * This script tests the Slack MCP server functionality
 */

const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

// Colors for output
const colors = {
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  reset: '\x1b[0m'
};

class SlackIntegrationTester {
  constructor() {
    this.token = process.env.SLACK_MCP_XOXP_TOKEN;
    this.testResults = [];
  }

  log(message, type = 'info') {
    const color = {
      success: colors.green,
      info: colors.blue,
      warning: colors.yellow,
      error: colors.red
    }[type] || colors.reset;
    
    console.log(`${color}${message}${colors.reset}`);
  }

  /**
   * Test Slack API authentication
   */
  async testAuthentication() {
    this.log('\n🔐 Testing Slack Authentication...', 'info');
    
    try {
      const response = await fetch('https://slack.com/api/auth.test', {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.ok) {
        this.log(`✅ Authentication successful!`, 'success');
        this.log(`   Workspace: ${data.team}`, 'info');
        this.log(`   User: ${data.user}`, 'info');
        this.testResults.push({ test: 'Authentication', status: 'PASS', details: data });
        return true;
      } else {
        this.log(`❌ Authentication failed: ${data.error}`, 'error');
        this.testResults.push({ test: 'Authentication', status: 'FAIL', error: data.error });
        return false;
      }
    } catch (error) {
      this.log(`❌ Authentication error: ${error.message}`, 'error');
      this.testResults.push({ test: 'Authentication', status: 'ERROR', error: error.message });
      return false;
    }
  }

  /**
   * Test listing channels
   */
  async testListChannels() {
    this.log('\n📋 Testing Channel Listing...', 'info');
    
    try {
      const response = await fetch('https://slack.com/api/conversations.list?limit=5', {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.ok && data.channels) {
        this.log(`✅ Retrieved ${data.channels.length} channels:`, 'success');
        data.channels.forEach(channel => {
          this.log(`   #${channel.name} (${channel.id})`, 'info');
        });
        this.testResults.push({ test: 'List Channels', status: 'PASS', count: data.channels.length });
        return data.channels;
      } else {
        this.log(`❌ Failed to list channels: ${data.error}`, 'error');
        this.testResults.push({ test: 'List Channels', status: 'FAIL', error: data.error });
        return [];
      }
    } catch (error) {
      this.log(`❌ Channel listing error: ${error.message}`, 'error');
      this.testResults.push({ test: 'List Channels', status: 'ERROR', error: error.message });
      return [];
    }
  }

  /**
   * Test sending a message
   */
  async testSendMessage(channelName = 'general') {
    this.log(`\n💬 Testing Message Sending to #${channelName}...`, 'info');
    
    try {
      const timestamp = new Date().toISOString();
      const message = {
        channel: channelName.startsWith('#') ? channelName : `#${channelName}`,
        text: `🧠 Synapse Test Message\nTimestamp: ${timestamp}\nStatus: Neural processing systems operational ✅`
      };
      
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(message)
      });
      
      const data = await response.json();
      
      if (data.ok) {
        this.log(`✅ Message sent successfully!`, 'success');
        this.log(`   Channel: ${data.channel}`, 'info');
        this.log(`   Timestamp: ${data.ts}`, 'info');
        this.testResults.push({ test: 'Send Message', status: 'PASS', channel: data.channel });
        return data;
      } else {
        this.log(`❌ Failed to send message: ${data.error}`, 'error');
        this.testResults.push({ test: 'Send Message', status: 'FAIL', error: data.error });
        return null;
      }
    } catch (error) {
      this.log(`❌ Message sending error: ${error.message}`, 'error');
      this.testResults.push({ test: 'Send Message', status: 'ERROR', error: error.message });
      return null;
    }
  }

  /**
   * Test searching messages
   */
  async testSearchMessages(query = 'neural') {
    this.log(`\n🔍 Testing Message Search for "${query}"...`, 'info');
    
    try {
      const response = await fetch(`https://slack.com/api/search.messages?query=${encodeURIComponent(query)}&count=5`, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.ok && data.messages) {
        this.log(`✅ Found ${data.messages.total} messages containing "${query}"`, 'success');
        if (data.messages.matches && data.messages.matches.length > 0) {
          this.log(`   Showing first ${Math.min(3, data.messages.matches.length)} results:`, 'info');
          data.messages.matches.slice(0, 3).forEach(match => {
            const preview = match.text.substring(0, 80).replace(/\n/g, ' ');
            this.log(`   - ${preview}...`, 'info');
          });
        }
        this.testResults.push({ test: 'Search Messages', status: 'PASS', found: data.messages.total });
        return data.messages;
      } else {
        this.log(`❌ Search failed: ${data.error}`, 'error');
        this.testResults.push({ test: 'Search Messages', status: 'FAIL', error: data.error });
        return null;
      }
    } catch (error) {
      this.log(`❌ Search error: ${error.message}`, 'error');
      this.testResults.push({ test: 'Search Messages', status: 'ERROR', error: error.message });
      return null;
    }
  }

  /**
   * Test integration with Synapse
   */
  async testSynapseIntegration() {
    this.log('\n🧠 Testing Synapse-Slack Integration...', 'info');
    
    try {
      // Simulate neural processing completion notification
      const notification = {
        channel: '#general',
        text: '🧠 *Synapse Processing Complete*',
        attachments: [{
          color: 'good',
          fields: [
            { title: 'Document', value: 'test-document.pdf', short: true },
            { title: 'Entities Found', value: '42', short: true },
            { title: 'Relationships', value: '17', short: true },
            { title: 'Confidence', value: '94.3%', short: true },
            { title: 'Processing Time', value: '2.3s', short: true },
            { title: 'Status', value: '✅ Success', short: true }
          ],
          footer: 'Synapse Neural Processing',
          ts: Math.floor(Date.now() / 1000)
        }]
      };
      
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(notification)
      });
      
      const data = await response.json();
      
      if (data.ok) {
        this.log(`✅ Synapse notification sent successfully!`, 'success');
        this.testResults.push({ test: 'Synapse Integration', status: 'PASS' });
        return data;
      } else {
        this.log(`❌ Failed to send Synapse notification: ${data.error}`, 'error');
        this.testResults.push({ test: 'Synapse Integration', status: 'FAIL', error: data.error });
        return null;
      }
    } catch (error) {
      this.log(`❌ Synapse integration error: ${error.message}`, 'error');
      this.testResults.push({ test: 'Synapse Integration', status: 'ERROR', error: error.message });
      return null;
    }
  }

  /**
   * Generate test report
   */
  generateReport() {
    this.log('\n📊 Test Summary', 'info');
    this.log('=' .repeat(50), 'info');
    
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const errors = this.testResults.filter(r => r.status === 'ERROR').length;
    const total = this.testResults.length;
    
    this.testResults.forEach(result => {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⚠️';
      const color = result.status === 'PASS' ? 'success' : result.status === 'FAIL' ? 'error' : 'warning';
      this.log(`${icon} ${result.test}: ${result.status}`, color);
      if (result.error) {
        this.log(`   Error: ${result.error}`, 'error');
      }
    });
    
    this.log('=' .repeat(50), 'info');
    this.log(`Total: ${total} | Passed: ${passed} | Failed: ${failed} | Errors: ${errors}`, 'info');
    
    if (passed === total) {
      this.log('🎉 All tests passed!', 'success');
    } else {
      this.log(`⚠️ ${failed + errors} tests need attention`, 'warning');
    }
  }

  /**
   * Run all tests
   */
  async runAllTests() {
    this.log('🚀 Starting Slack Integration Tests for Synapse', 'info');
    this.log('=' .repeat(50), 'info');
    
    if (!this.token) {
      this.log('❌ Error: SLACK_MCP_XOXP_TOKEN environment variable not set', 'error');
      this.log('Please set: export SLACK_MCP_XOXP_TOKEN="your-token-here"', 'warning');
      return;
    }
    
    // Run tests in sequence
    const authSuccess = await this.testAuthentication();
    
    if (authSuccess) {
      await this.testListChannels();
      await this.testSendMessage('general');
      await this.testSearchMessages('test');
      await this.testSynapseIntegration();
    }
    
    // Generate report
    this.generateReport();
  }
}

// Command line interface
async function main() {
  const command = process.argv[2];
  const tester = new SlackIntegrationTester();
  
  switch (command) {
    case 'auth':
      await tester.testAuthentication();
      break;
    case 'channels':
      await tester.testListChannels();
      break;
    case 'send':
      const channel = process.argv[3] || 'general';
      await tester.testSendMessage(channel);
      break;
    case 'search':
      const query = process.argv[3] || 'neural';
      await tester.testSearchMessages(query);
      break;
    case 'synapse':
      await tester.testSynapseIntegration();
      break;
    case 'all':
      await tester.runAllTests();
      break;
    default:
      console.log(`
Slack Integration Tester for Synapse

Usage:
  test-slack-integration auth       Test authentication
  test-slack-integration channels   List channels
  test-slack-integration send [channel]  Send test message
  test-slack-integration search [query]  Search messages
  test-slack-integration synapse    Test Synapse integration
  test-slack-integration all        Run all tests

Environment:
  SLACK_MCP_XOXP_TOKEN   Your Slack user token (required)

Examples:
  export SLACK_MCP_XOXP_TOKEN="xoxp-..."
  node scripts/test-slack-integration.js all
  node scripts/test-slack-integration.js send general
  node scripts/test-slack-integration.js search "neural processing"
      `);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = SlackIntegrationTester;