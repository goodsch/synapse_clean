/**
 * Approval Workflow Tests
 * Tests for Slack approval hook system including button click workflows
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

describe('Approval Workflow', () => {
  const HOOKS_DIR = path.join(__dirname, '../../.claude/hooks');
  const APPROVAL_SCRIPT = path.join(HOOKS_DIR, 'slack-approval.sh');
  const INTERACTIVE_SCRIPT = path.join(HOOKS_DIR, 'interactive-slack.sh');

  beforeAll(() => {
    // Ensure scripts exist and are executable
    expect(fs.existsSync(APPROVAL_SCRIPT)).toBe(true);
    expect(fs.existsSync(INTERACTIVE_SCRIPT)).toBe(true);
  });

  describe('Risk Level Detection', () => {
    test('should identify high-risk operations (rm, delete, drop)', () => {
      const input = JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'rm -rf /important/data' }
      });

      const result = execSync(`echo '${input}' | ${APPROVAL_SCRIPT}`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.decision).toBe('ask');
      expect(response.systemMessage).toContain('High-risk');
    });

    test('should identify medium-risk operations (git push, deploy)', () => {
      const input = JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'git push origin main' }
      });

      const result = execSync(`echo '${input}' | ${APPROVAL_SCRIPT}`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.decision).toBe('allow');
      expect(response.systemMessage).toContain('auto-approved');
    });

    test('should auto-approve low-risk operations', () => {
      const input = JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'npm test' }
      });

      const result = execSync(`echo '${input}' | ${APPROVAL_SCRIPT}`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.decision).toBe('allow');
    });
  });

  describe('Interactive Approval - Button Click Workflow', () => {
    let pipePath;
    let approvalId;

    beforeEach(() => {
      approvalId = `approval-${Date.now()}-${process.pid}`;
      pipePath = `/tmp/slack-approval-${approvalId}.pipe`;
    });

    afterEach(() => {
      // Clean up named pipe if it exists
      if (fs.existsSync(pipePath)) {
        fs.unlinkSync(pipePath);
      }
    });

    test('should create named pipe for IPC communication', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Test Approval',
        message: 'Test operation',
        timeout: 5
      });

      child.stdin.write(input);
      child.stdin.end();

      // Give time for pipe creation
      setTimeout(() => {
        // Check that a pipe was created in /tmp
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));
        expect(approvalPipes.length).toBeGreaterThan(0);

        child.kill();
        done();
      }, 1000);
    });

    test('should approve when user clicks approve button', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Test Approval',
        message: 'Test operation',
        timeout: 10
      });

      child.stdin.write(input);
      child.stdin.end();

      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Simulate user approval after pipe is created
      setTimeout(() => {
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

        if (approvalPipes.length > 0) {
          const pipePath = path.join('/tmp', approvalPipes[0]);
          // Simulate webhook server writing approval to pipe
          fs.writeFileSync(pipePath, 'approve\n');
        }
      }, 1000);

      child.on('close', () => {
        const response = JSON.parse(output);
        expect(response.decision).toBe('allow');
        expect(response.systemMessage).toContain('Approved');
        done();
      });
    }, 15000);

    test('should deny when user clicks deny button', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Test Approval',
        message: 'Test operation',
        timeout: 10
      });

      child.stdin.write(input);
      child.stdin.end();

      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Simulate user denial
      setTimeout(() => {
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

        if (approvalPipes.length > 0) {
          const pipePath = path.join('/tmp', approvalPipes[0]);
          fs.writeFileSync(pipePath, 'deny\n');
        }
      }, 1000);

      child.on('close', () => {
        const response = JSON.parse(output);
        expect(response.decision).toBe('deny');
        expect(response.systemMessage).toContain('Denied');
        done();
      });
    }, 15000);

    test('should timeout and deny if no response within timeout', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Test Approval',
        message: 'Test operation',
        timeout: 2  // Short timeout
      });

      child.stdin.write(input);
      child.stdin.end();

      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
      });

      child.on('close', () => {
        const response = JSON.parse(output);
        expect(response.decision).toBe('deny');
        expect(response.systemMessage).toContain('timeout');
        done();
      });
    }, 10000);

    test('should handle invalid response from webhook', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Test Approval',
        message: 'Test operation',
        timeout: 10
      });

      child.stdin.write(input);
      child.stdin.end();

      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
      });

      // Simulate invalid response
      setTimeout(() => {
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

        if (approvalPipes.length > 0) {
          const pipePath = path.join('/tmp', approvalPipes[0]);
          fs.writeFileSync(pipePath, 'invalid_response\n');
        }
      }, 1000);

      child.on('close', () => {
        const response = JSON.parse(output);
        expect(response.decision).toBe('deny');
        expect(response.systemMessage).toContain('Invalid');
        done();
      });
    }, 15000);
  });

  describe('Multiple Concurrent Approvals', () => {
    test('should handle multiple approval requests simultaneously', async () => {
      const approvals = [];

      for (let i = 0; i < 3; i++) {
        const promise = new Promise((resolve) => {
          const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
            stdio: ['pipe', 'pipe', 'pipe']
          });

          const input = JSON.stringify({
            title: `Approval ${i}`,
            message: `Test operation ${i}`,
            timeout: 10
          });

          child.stdin.write(input);
          child.stdin.end();

          let output = '';
          child.stdout.on('data', (data) => {
            output += data.toString();
          });

          // Auto-respond after delay
          setTimeout(() => {
            const tmpFiles = fs.readdirSync('/tmp');
            const approvalPipes = tmpFiles.filter(f =>
              f.startsWith('slack-approval-') &&
              !approvals.some(a => a.pipe === f)
            );

            if (approvalPipes.length > 0) {
              const pipePath = path.join('/tmp', approvalPipes[0]);
              const response = i % 2 === 0 ? 'approve' : 'deny';
              fs.writeFileSync(pipePath, `${response}\n`);
              approvals.push({ pipe: approvalPipes[0] });
            }
          }, 1000 + (i * 200));

          child.on('close', () => {
            resolve(JSON.parse(output));
          });
        });

        approvals.push(promise);
      }

      const results = await Promise.all(approvals);

      // Verify all got responses
      expect(results).toHaveLength(3);
      results.forEach(result => {
        expect(result.decision).toMatch(/allow|deny/);
      });
    }, 30000);
  });

  describe('IPC Pipe Cleanup', () => {
    test('should clean up pipe after successful approval', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Cleanup Test',
        message: 'Test operation',
        timeout: 10
      });

      child.stdin.write(input);
      child.stdin.end();

      let pipePath;

      setTimeout(() => {
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

        if (approvalPipes.length > 0) {
          pipePath = path.join('/tmp', approvalPipes[0]);
          fs.writeFileSync(pipePath, 'approve\n');
        }
      }, 1000);

      child.on('close', () => {
        // Verify pipe was cleaned up
        setTimeout(() => {
          if (pipePath && fs.existsSync(pipePath)) {
            expect(false).toBe(true); // Pipe should be deleted
          }
          done();
        }, 500);
      });
    }, 15000);

    test('should clean up pipe after timeout', (done) => {
      const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });

      const input = JSON.stringify({
        title: 'Timeout Cleanup Test',
        message: 'Test operation',
        timeout: 2
      });

      child.stdin.write(input);
      child.stdin.end();

      let pipePath;

      setTimeout(() => {
        const tmpFiles = fs.readdirSync('/tmp');
        const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

        if (approvalPipes.length > 0) {
          pipePath = path.join('/tmp', approvalPipes[0]);
        }
      }, 500);

      child.on('close', () => {
        // Verify pipe was cleaned up after timeout
        setTimeout(() => {
          if (pipePath && fs.existsSync(pipePath)) {
            expect(false).toBe(true); // Pipe should be deleted
          }
          done();
        }, 500);
      });
    }, 10000);
  });

  describe('Notification Workflow', () => {
    test('should send normal notification successfully', () => {
      const input = JSON.stringify({
        title: 'Test Notification',
        message: 'This is a test notification',
        urgency: 'normal'
      });

      const result = execSync(`echo '${input}' | ${INTERACTIVE_SCRIPT} notification`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.continue).toBe(true);
      expect(response.suppressOutput).toBe(true);
    });

    test('should send urgent notification with proper formatting', () => {
      const input = JSON.stringify({
        title: 'Critical Alert',
        message: 'System failure detected',
        urgency: 'urgent'
      });

      const result = execSync(`echo '${input}' | ${INTERACTIVE_SCRIPT} notification`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.continue).toBe(true);
    });

    test('should send warning notification', () => {
      const input = JSON.stringify({
        title: 'Warning',
        message: 'High memory usage detected',
        urgency: 'warning'
      });

      const result = execSync(`echo '${input}' | ${INTERACTIVE_SCRIPT} notification`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.continue).toBe(true);
    });
  });

  describe('User Input Workflow', () => {
    test('should request user input via Slack', () => {
      const input = JSON.stringify({
        prompt: 'Please enter your API key',
        field_label: 'API Key'
      });

      const result = execSync(`echo '${input}' | ${INTERACTIVE_SCRIPT} input`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.continue).toBe(true);
      expect(response.userResponse).toBeDefined();
    });
  });
});
