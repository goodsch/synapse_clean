#!/usr/bin/env node

/**
 * Shared Memory Integration for Claude-Flow
 * Enables memory sharing between parallel Claude Code sessions
 */

const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

// Configuration
const MAIN_REPO = process.env.SYNAPSE_MAIN_REPO || '/home/chris/dev/projects/claude/synapse';
const SHARED_MEMORY = path.join(MAIN_REPO, '.shared-memory');

class SharedMemoryManager {
  constructor() {
    this.namespace = 'synapse/shared';
    this.sessionId = process.env.CLAUDE_SESSION_ID || 'default';
    this.branch = process.env.GIT_BRANCH || 'main';
  }

  /**
   * Store data in Claude-Flow memory (shared across sessions)
   */
  async storeMemory(key, value, ttl = null) {
    try {
      const fullKey = `${this.namespace}/${key}`;
      const command = ttl 
        ? `npx claude-flow@alpha memory store "${fullKey}" '${JSON.stringify(value)}' --ttl ${ttl}`
        : `npx claude-flow@alpha memory store "${fullKey}" '${JSON.stringify(value)}'`;
      
      await execAsync(command);
      console.log(`✅ Stored in shared memory: ${fullKey}`);
    } catch (error) {
      console.error(`❌ Failed to store memory: ${error.message}`);
    }
  }

  /**
   * Retrieve data from Claude-Flow memory
   */
  async retrieveMemory(key) {
    try {
      const fullKey = `${this.namespace}/${key}`;
      const { stdout } = await execAsync(`npx claude-flow@alpha memory retrieve "${fullKey}"`);
      return JSON.parse(stdout.trim());
    } catch (error) {
      console.error(`❌ Failed to retrieve memory: ${error.message}`);
      return null;
    }
  }

  /**
   * List all keys in shared namespace
   */
  async listMemory() {
    try {
      const { stdout } = await execAsync(`npx claude-flow@alpha memory list "${this.namespace}"`);
      return stdout.trim().split('\n').filter(Boolean);
    } catch (error) {
      console.error(`❌ Failed to list memory: ${error.message}`);
      return [];
    }
  }

  /**
   * Store session context
   */
  async storeSessionContext(context) {
    const sessionKey = `sessions/${this.sessionId}/context`;
    await this.storeMemory(sessionKey, {
      ...context,
      branch: this.branch,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Get all session contexts
   */
  async getAllSessions() {
    const keys = await this.listMemory();
    const sessionKeys = keys.filter(k => k.startsWith('synapse/shared/sessions/'));
    const sessions = {};
    
    for (const key of sessionKeys) {
      const sessionId = key.split('/')[3];
      const context = await this.retrieveMemory(`sessions/${sessionId}/context`);
      if (context) {
        sessions[sessionId] = context;
      }
    }
    
    return sessions;
  }

  /**
   * Share decision across all sessions
   */
  async shareDecision(decision) {
    const decisions = await this.retrieveMemory('decisions') || [];
    decisions.push({
      ...decision,
      sessionId: this.sessionId,
      branch: this.branch,
      timestamp: new Date().toISOString()
    });
    await this.storeMemory('decisions', decisions);
  }

  /**
   * Get shared decisions
   */
  async getDecisions() {
    return await this.retrieveMemory('decisions') || [];
  }

  /**
   * Add task to shared todo list
   */
  async addTodo(todo) {
    const todos = await this.retrieveMemory('todos') || [];
    todos.push({
      id: `todo-${Date.now()}`,
      ...todo,
      createdBy: this.sessionId,
      branch: this.branch,
      timestamp: new Date().toISOString()
    });
    await this.storeMemory('todos', todos);
  }

  /**
   * Update todo status
   */
  async updateTodo(todoId, updates) {
    const todos = await this.retrieveMemory('todos') || [];
    const index = todos.findIndex(t => t.id === todoId);
    if (index !== -1) {
      todos[index] = { ...todos[index], ...updates, updatedAt: new Date().toISOString() };
      await this.storeMemory('todos', todos);
    }
  }

  /**
   * Send message to other sessions
   */
  async sendMessage(to, subject, content) {
    const messages = await this.retrieveMemory('messages') || [];
    messages.push({
      id: `msg-${Date.now()}`,
      from: this.sessionId,
      fromBranch: this.branch,
      to,
      subject,
      content,
      timestamp: new Date().toISOString(),
      read: []
    });
    await this.storeMemory('messages', messages);
  }

  /**
   * Get unread messages for current session
   */
  async getUnreadMessages() {
    const messages = await this.retrieveMemory('messages') || [];
    return messages.filter(msg => 
      (msg.to === 'all' || msg.to === this.sessionId) &&
      !msg.read.includes(this.sessionId)
    );
  }

  /**
   * Mark message as read
   */
  async markMessageRead(messageId) {
    const messages = await this.retrieveMemory('messages') || [];
    const msg = messages.find(m => m.id === messageId);
    if (msg) {
      msg.read.push(this.sessionId);
      await this.storeMemory('messages', messages);
    }
  }

  /**
   * Sync with filesystem-based shared memory
   */
  async syncWithFilesystem() {
    try {
      // Read from filesystem
      const fsContext = JSON.parse(
        await fs.readFile(path.join(SHARED_MEMORY, 'context/current.json'), 'utf8')
      );
      
      // Store in Claude-Flow memory
      await this.storeMemory('context/current', fsContext);
      
      // Read todos from filesystem
      const fsTodos = JSON.parse(
        await fs.readFile(path.join(SHARED_MEMORY, 'todos/global.json'), 'utf8')
      );
      await this.storeMemory('todos', fsTodos.todos);
      
      console.log('✅ Synced with filesystem shared memory');
    } catch (error) {
      console.error('❌ Sync failed:', error.message);
    }
  }

  /**
   * Initialize session
   */
  async init() {
    console.log('🚀 Initializing shared memory for session:', this.sessionId);
    console.log('📍 Branch:', this.branch);
    
    // Store session start
    await this.storeSessionContext({
      status: 'active',
      startTime: new Date().toISOString()
    });
    
    // Check for messages
    const unread = await this.getUnreadMessages();
    if (unread.length > 0) {
      console.log(`📬 You have ${unread.length} unread messages:`);
      unread.forEach(msg => {
        console.log(`  - [${msg.from}] ${msg.subject}`);
      });
    }
    
    // Sync with filesystem
    await this.syncWithFilesystem();
  }
}

// CLI Interface
async function main() {
  const manager = new SharedMemoryManager();
  const command = process.argv[2];
  const args = process.argv.slice(3);

  switch (command) {
    case 'init':
      await manager.init();
      break;
      
    case 'store':
      if (args.length < 2) {
        console.error('Usage: shared-memory store <key> <value>');
        process.exit(1);
      }
      await manager.storeMemory(args[0], JSON.parse(args[1]));
      break;
      
    case 'retrieve':
      if (args.length < 1) {
        console.error('Usage: shared-memory retrieve <key>');
        process.exit(1);
      }
      const value = await manager.retrieveMemory(args[0]);
      console.log(JSON.stringify(value, null, 2));
      break;
      
    case 'list':
      const keys = await manager.listMemory();
      keys.forEach(key => console.log(key));
      break;
      
    case 'message':
      if (args.length < 3) {
        console.error('Usage: shared-memory message <to> <subject> <content>');
        process.exit(1);
      }
      await manager.sendMessage(args[0], args[1], args[2]);
      console.log('✅ Message sent');
      break;
      
    case 'messages':
      const messages = await manager.getUnreadMessages();
      console.log(JSON.stringify(messages, null, 2));
      break;
      
    case 'sync':
      await manager.syncWithFilesystem();
      break;
      
    case 'sessions':
      const sessions = await manager.getAllSessions();
      console.log('Active sessions:');
      Object.entries(sessions).forEach(([id, context]) => {
        console.log(`  - ${id} [${context.branch}] Started: ${context.timestamp}`);
      });
      break;
      
    default:
      console.log(`
Shared Memory Manager for Parallel Claude Code Sessions

Usage:
  shared-memory init              Initialize session
  shared-memory store <key> <value>   Store in shared memory
  shared-memory retrieve <key>        Get from shared memory
  shared-memory list                  List all keys
  shared-memory message <to> <subject> <content>  Send message
  shared-memory messages              Get unread messages
  shared-memory sync                  Sync with filesystem
  shared-memory sessions              List active sessions

Environment Variables:
  CLAUDE_SESSION_ID   Session identifier
  GIT_BRANCH         Current git branch
  SYNAPSE_MAIN_REPO  Main repository path
      `);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = SharedMemoryManager;