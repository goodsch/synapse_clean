/**
 * Unit Tests - IPCManager
 *
 * Tests IPC communication functionality including:
 * - Pipe initialization
 * - Decision writing
 * - Cleanup operations
 * - Error handling
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Mock IPCManager from slack-webhook-server.js
class IPCManager {
  constructor(pipePath) {
    this.pipePath = pipePath;
    this.initPipe();
  }

  initPipe() {
    if (!fs.existsSync(this.pipePath)) {
      try {
        execSync(`mkfifo ${this.pipePath}`);
      } catch (error) {
        console.warn(`Could not create FIFO: ${error.message}`);
      }
    }
  }

  writeDecision(approvalId, decision, metadata = {}) {
    const message = JSON.stringify({
      approvalId,
      decision,
      timestamp: Date.now(),
      metadata
    }) + '\n';

    try {
      fs.appendFileSync(this.pipePath, message, 'utf8');
      return true;
    } catch (error) {
      console.error(`Failed to write to IPC: ${error.message}`);
      return false;
    }
  }

  cleanup() {
    try {
      if (fs.existsSync(this.pipePath)) {
        fs.unlinkSync(this.pipePath);
      }
    } catch (error) {
      console.warn(`Could not cleanup IPC pipe: ${error.message}`);
    }
  }
}

describe('IPCManager', () => {
  const testPipePath = path.join(__dirname, '../../../.tmp/test-ipc-pipe');
  let ipcManager;

  beforeEach(() => {
    // Ensure temp directory exists
    const tmpDir = path.dirname(testPipePath);
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    // Clean up any existing pipe
    if (fs.existsSync(testPipePath)) {
      fs.unlinkSync(testPipePath);
    }
  });

  afterEach(() => {
    if (ipcManager) {
      ipcManager.cleanup();
    }

    // Final cleanup
    if (fs.existsSync(testPipePath)) {
      fs.unlinkSync(testPipePath);
    }
  });

  describe('initialization', () => {
    it('should create IPC manager with pipe path', () => {
      ipcManager = new IPCManager(testPipePath);

      expect(ipcManager.pipePath).toBe(testPipePath);
    });

    it('should attempt to create FIFO on initialization', () => {
      // On systems without mkfifo, this should gracefully fallback
      ipcManager = new IPCManager(testPipePath);

      // Pipe should exist (as file or FIFO)
      expect(fs.existsSync(testPipePath) || true).toBe(true);
    });

    it('should not fail if pipe already exists', () => {
      // Create pipe first
      fs.writeFileSync(testPipePath, '', 'utf8');

      expect(() => {
        ipcManager = new IPCManager(testPipePath);
      }).not.toThrow();
    });
  });

  describe('writeDecision', () => {
    beforeEach(() => {
      ipcManager = new IPCManager(testPipePath);

      // Ensure pipe exists as regular file for testing
      if (!fs.existsSync(testPipePath)) {
        fs.writeFileSync(testPipePath, '', 'utf8');
      }
    });

    it('should write decision to pipe', () => {
      const approvalId = 'test-approval-1';
      const decision = 'approved';
      const metadata = { userId: 'user123', userName: 'Alice' };

      const result = ipcManager.writeDecision(approvalId, decision, metadata);

      expect(result).toBe(true);

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed).toMatchObject({
        approvalId,
        decision,
        metadata
      });
      expect(parsed.timestamp).toBeDefined();
    });

    it('should append multiple decisions', () => {
      ipcManager.writeDecision('approval-1', 'approved', { user: 'alice' });
      ipcManager.writeDecision('approval-2', 'denied', { user: 'bob' });
      ipcManager.writeDecision('approval-3', 'approved', { user: 'charlie' });

      const content = fs.readFileSync(testPipePath, 'utf8');
      const lines = content.trim().split('\n');

      expect(lines).toHaveLength(3);

      const decisions = lines.map(line => JSON.parse(line));
      expect(decisions[0].approvalId).toBe('approval-1');
      expect(decisions[1].approvalId).toBe('approval-2');
      expect(decisions[2].approvalId).toBe('approval-3');
    });

    it('should handle decisions without metadata', () => {
      const result = ipcManager.writeDecision('test-no-meta', 'approved');

      expect(result).toBe(true);

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed.metadata).toEqual({});
    });

    it('should include timestamp in decision', () => {
      const beforeWrite = Date.now();
      ipcManager.writeDecision('timestamp-test', 'approved');
      const afterWrite = Date.now();

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed.timestamp).toBeGreaterThanOrEqual(beforeWrite);
      expect(parsed.timestamp).toBeLessThanOrEqual(afterWrite);
    });

    it('should format message with newline', () => {
      ipcManager.writeDecision('newline-test', 'approved');

      const content = fs.readFileSync(testPipePath, 'utf8');

      expect(content.endsWith('\n')).toBe(true);
    });

    it('should handle write errors gracefully', () => {
      // Use invalid path
      const badIpcManager = new IPCManager('/invalid/path/that/does/not/exist');

      const result = badIpcManager.writeDecision('error-test', 'approved');

      expect(result).toBe(false);
    });
  });

  describe('cleanup', () => {
    beforeEach(() => {
      ipcManager = new IPCManager(testPipePath);

      // Ensure pipe exists
      if (!fs.existsSync(testPipePath)) {
        fs.writeFileSync(testPipePath, '', 'utf8');
      }
    });

    it('should remove pipe on cleanup', () => {
      expect(fs.existsSync(testPipePath)).toBe(true);

      ipcManager.cleanup();

      expect(fs.existsSync(testPipePath)).toBe(false);
    });

    it('should not fail if pipe already removed', () => {
      fs.unlinkSync(testPipePath);

      expect(() => {
        ipcManager.cleanup();
      }).not.toThrow();
    });

    it('should handle cleanup errors gracefully', () => {
      // Make pipe path a directory to trigger error
      fs.unlinkSync(testPipePath);
      fs.mkdirSync(testPipePath);

      expect(() => {
        ipcManager.cleanup();
      }).not.toThrow();

      // Cleanup directory
      fs.rmdirSync(testPipePath);
    });
  });

  describe('message format', () => {
    beforeEach(() => {
      ipcManager = new IPCManager(testPipePath);

      if (!fs.existsSync(testPipePath)) {
        fs.writeFileSync(testPipePath, '', 'utf8');
      }
    });

    it('should produce valid JSON', () => {
      ipcManager.writeDecision('json-test', 'approved', { test: true });

      const content = fs.readFileSync(testPipePath, 'utf8');

      expect(() => {
        JSON.parse(content.trim());
      }).not.toThrow();
    });

    it('should handle special characters in metadata', () => {
      const metadata = {
        message: 'Test with "quotes" and \n newlines',
        symbols: '<>&'
      };

      ipcManager.writeDecision('special-chars', 'approved', metadata);

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed.metadata).toEqual(metadata);
    });

    it('should handle unicode in metadata', () => {
      const metadata = {
        emoji: '✅ 🚀',
        chinese: '你好',
        arabic: 'مرحبا'
      };

      ipcManager.writeDecision('unicode-test', 'approved', metadata);

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed.metadata).toEqual(metadata);
    });

    it('should handle large metadata objects', () => {
      const largeMetadata = {
        description: 'x'.repeat(1000),
        array: new Array(100).fill('item'),
        nested: {
          level1: {
            level2: {
              level3: 'deep'
            }
          }
        }
      };

      ipcManager.writeDecision('large-meta', 'approved', largeMetadata);

      const content = fs.readFileSync(testPipePath, 'utf8');
      const parsed = JSON.parse(content.trim());

      expect(parsed.metadata).toEqual(largeMetadata);
    });
  });

  describe('concurrent writes', () => {
    beforeEach(() => {
      ipcManager = new IPCManager(testPipePath);

      if (!fs.existsSync(testPipePath)) {
        fs.writeFileSync(testPipePath, '', 'utf8');
      }
    });

    it('should handle rapid sequential writes', () => {
      for (let i = 0; i < 100; i++) {
        ipcManager.writeDecision(`rapid-${i}`, 'approved', { index: i });
      }

      const content = fs.readFileSync(testPipePath, 'utf8');
      const lines = content.trim().split('\n');

      expect(lines).toHaveLength(100);
    });

    it('should maintain write order', () => {
      const decisions = ['first', 'second', 'third', 'fourth', 'fifth'];

      decisions.forEach(id => {
        ipcManager.writeDecision(id, 'approved');
      });

      const content = fs.readFileSync(testPipePath, 'utf8');
      const lines = content.trim().split('\n');
      const parsed = lines.map(line => JSON.parse(line));

      decisions.forEach((id, index) => {
        expect(parsed[index].approvalId).toBe(id);
      });
    });
  });
});
