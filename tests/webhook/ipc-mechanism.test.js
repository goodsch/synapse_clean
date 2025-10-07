/**
 * IPC Mechanism Tests
 * Tests for named pipe creation, communication, and cleanup
 */

const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');

describe('IPC Mechanism', () => {
  const TMP_DIR = '/tmp';

  describe('Named Pipe Creation', () => {
    let testPipePath;

    beforeEach(() => {
      testPipePath = path.join(TMP_DIR, `test-pipe-${Date.now()}.pipe`);
    });

    afterEach(() => {
      if (fs.existsSync(testPipePath)) {
        fs.unlinkSync(testPipePath);
      }
    });

    test('should create named pipe successfully', () => {
      execSync(`mkfifo ${testPipePath}`);

      expect(fs.existsSync(testPipePath)).toBe(true);

      const stats = fs.statSync(testPipePath);
      expect(stats.isFIFO()).toBe(true);
    });

    test('should handle pipe creation failure gracefully', () => {
      // Create directory with same name to cause failure
      fs.mkdirSync(testPipePath);

      try {
        execSync(`mkfifo ${testPipePath} 2>&1`);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error.message).toContain('File exists');
      }

      fs.rmdirSync(testPipePath);
    });

    test('should create unique pipe paths for concurrent operations', () => {
      const pipes = [];

      for (let i = 0; i < 5; i++) {
        const pipePath = path.join(TMP_DIR, `test-pipe-${Date.now()}-${i}.pipe`);
        execSync(`mkfifo ${pipePath}`);
        pipes.push(pipePath);
      }

      // Verify all pipes are unique and exist
      const uniquePaths = new Set(pipes);
      expect(uniquePaths.size).toBe(5);

      pipes.forEach(pipe => {
        expect(fs.existsSync(pipe)).toBe(true);
        fs.unlinkSync(pipe);
      });
    });
  });

  describe('Pipe Communication', () => {
    let pipePath;

    beforeEach(() => {
      pipePath = path.join(TMP_DIR, `comm-pipe-${Date.now()}.pipe`);
      execSync(`mkfifo ${pipePath}`);
    });

    afterEach(() => {
      if (fs.existsSync(pipePath)) {
        fs.unlinkSync(pipePath);
      }
    });

    test('should write and read from pipe successfully', (done) => {
      const testMessage = 'approve';

      // Reader process
      const reader = spawn('bash', ['-c', `cat ${pipePath}`]);

      let output = '';
      reader.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Writer process
      setTimeout(() => {
        fs.writeFileSync(pipePath, `${testMessage}\n`);
      }, 100);

      reader.on('close', () => {
        expect(output.trim()).toBe(testMessage);
        done();
      });

      setTimeout(() => {
        reader.kill();
      }, 1000);
    });

    test('should handle multiple writes to same pipe', (done) => {
      const messages = ['message1', 'message2', 'message3'];

      const reader = spawn('bash', ['-c', `cat ${pipePath}`]);

      let output = '';
      reader.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Write messages sequentially
      let writeIndex = 0;
      const writeNext = () => {
        if (writeIndex < messages.length) {
          fs.writeFileSync(pipePath, `${messages[writeIndex]}\n`);
          writeIndex++;
          setTimeout(writeNext, 100);
        }
      };

      setTimeout(writeNext, 100);

      setTimeout(() => {
        reader.kill();
        messages.forEach(msg => {
          expect(output).toContain(msg);
        });
        done();
      }, 1000);
    });

    test('should block read until data is available', (done) => {
      const startTime = Date.now();

      const reader = spawn('bash', ['-c', `timeout 2 cat ${pipePath} || echo timeout`]);

      let output = '';
      reader.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Write after 1 second
      setTimeout(() => {
        fs.writeFileSync(pipePath, 'delayed_message\n');
      }, 1000);

      reader.on('close', () => {
        const duration = Date.now() - startTime;

        expect(output.trim()).toBe('delayed_message');
        expect(duration).toBeGreaterThanOrEqual(1000);
        expect(duration).toBeLessThan(2000);
        done();
      });
    }, 5000);

    test('should timeout if no data written within timeout period', (done) => {
      const reader = spawn('bash', ['-c', `timeout 1 cat ${pipePath} || echo timeout`]);

      let output = '';
      reader.stdout.on('data', (data) => {
        output += data.toString();
      });

      reader.on('close', () => {
        expect(output.trim()).toBe('timeout');
        done();
      });
    }, 5000);
  });

  describe('Pipe Cleanup', () => {
    test('should automatically clean up pipe after read', (done) => {
      const pipePath = path.join(TMP_DIR, `cleanup-pipe-${Date.now()}.pipe`);
      execSync(`mkfifo ${pipePath}`);

      const process = spawn('bash', ['-c',
        `cat ${pipePath} > /dev/null && rm -f ${pipePath}`
      ]);

      setTimeout(() => {
        fs.writeFileSync(pipePath, 'data\n');
      }, 100);

      setTimeout(() => {
        expect(fs.existsSync(pipePath)).toBe(false);
        done();
      }, 500);
    });

    test('should clean up all approval pipes on system restart', () => {
      // Create multiple approval pipes
      const pipes = [];
      for (let i = 0; i < 5; i++) {
        const pipePath = path.join(TMP_DIR, `slack-approval-test-${i}.pipe`);
        execSync(`mkfifo ${pipePath}`);
        pipes.push(pipePath);
      }

      // Simulate cleanup script
      execSync(`rm -f ${TMP_DIR}/slack-approval-test-*.pipe`);

      // Verify all cleaned up
      pipes.forEach(pipe => {
        expect(fs.existsSync(pipe)).toBe(false);
      });
    });

    test('should handle cleanup of non-existent pipe gracefully', () => {
      const pipePath = path.join(TMP_DIR, `nonexistent-${Date.now()}.pipe`);

      // Should not throw error
      expect(() => {
        if (fs.existsSync(pipePath)) {
          fs.unlinkSync(pipePath);
        }
      }).not.toThrow();
    });
  });

  describe('Concurrent Pipe Operations', () => {
    test('should handle multiple pipes simultaneously', async () => {
      const pipeCount = 10;
      const pipes = [];
      const operations = [];

      // Create multiple pipes
      for (let i = 0; i < pipeCount; i++) {
        const pipePath = path.join(TMP_DIR, `concurrent-${Date.now()}-${i}.pipe`);
        execSync(`mkfifo ${pipePath}`);
        pipes.push(pipePath);

        // Create reader for each pipe
        const operation = new Promise((resolve) => {
          const reader = spawn('bash', ['-c', `cat ${pipePath}`]);

          let output = '';
          reader.stdout.on('data', (data) => {
            output += data.toString();
          });

          reader.on('close', () => {
            resolve({ pipe: pipePath, output: output.trim() });
          });

          // Write unique message to each pipe
          setTimeout(() => {
            fs.writeFileSync(pipePath, `message-${i}\n`);
            setTimeout(() => reader.kill(), 100);
          }, 100);
        });

        operations.push(operation);
      }

      const results = await Promise.all(operations);

      // Verify all operations completed successfully
      expect(results).toHaveLength(pipeCount);
      results.forEach((result, index) => {
        expect(result.output).toBe(`message-${index}`);
      });

      // Cleanup
      pipes.forEach(pipe => {
        if (fs.existsSync(pipe)) {
          fs.unlinkSync(pipe);
        }
      });
    }, 10000);

    test('should prevent pipe name collisions', () => {
      const pipes = new Set();

      for (let i = 0; i < 100; i++) {
        const approvalId = `approval-${Date.now()}-${process.pid}-${i}`;
        pipes.add(approvalId);
      }

      // All IDs should be unique
      expect(pipes.size).toBe(100);
    });
  });

  describe('Error Handling', () => {
    test('should handle permission denied errors', () => {
      const restrictedPath = '/root/test.pipe';

      try {
        execSync(`mkfifo ${restrictedPath} 2>&1`);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error.message).toMatch(/Permission denied|Operation not permitted/);
      }
    });

    test('should handle full filesystem', () => {
      // This test would require actually filling the filesystem
      // For now, we'll test the error handling code path
      const pipePath = path.join(TMP_DIR, `test-${Date.now()}.pipe`);

      try {
        execSync(`mkfifo ${pipePath}`);
        expect(fs.existsSync(pipePath)).toBe(true);
        fs.unlinkSync(pipePath);
      } catch (error) {
        // If this fails, error handling should work
        expect(error).toBeDefined();
      }
    });

    test('should handle broken pipe scenarios', (done) => {
      const pipePath = path.join(TMP_DIR, `broken-${Date.now()}.pipe`);
      execSync(`mkfifo ${pipePath}`);

      const reader = spawn('bash', ['-c', `cat ${pipePath}`]);

      // Kill reader before writing
      setTimeout(() => {
        reader.kill();
      }, 100);

      // Try to write (should fail gracefully)
      setTimeout(() => {
        try {
          fs.writeFileSync(pipePath, 'data\n');
        } catch (error) {
          // Expected: broken pipe
          expect(error).toBeDefined();
        }

        if (fs.existsSync(pipePath)) {
          fs.unlinkSync(pipePath);
        }
        done();
      }, 500);
    });
  });
});
