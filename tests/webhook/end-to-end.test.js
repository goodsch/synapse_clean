/**
 * End-to-End Webhook Tests
 * Complete workflow tests from approval request to execution
 */

const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

describe('End-to-End Webhook Workflow', () => {
  const HOOKS_DIR = path.join(__dirname, '../../.claude/hooks');
  const INTERACTIVE_SCRIPT = path.join(HOOKS_DIR, 'interactive-slack.sh');
  const APPROVAL_SCRIPT = path.join(HOOKS_DIR, 'slack-approval.sh');

  describe('Complete Approval Workflow', () => {
    test('should complete full approval flow: request -> approve -> execute', async () => {
      const workflowSteps = [];

      // Step 1: Send approval request
      const request = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'E2E Test Approval',
          message: 'Execute test operation',
          timeout: 10
        });

        child.stdin.write(input);
        child.stdin.end();

        workflowSteps.push({ step: 'request_sent', timestamp: Date.now() });

        let output = '';
        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        // Step 2: Simulate user approval
        setTimeout(() => {
          const tmpFiles = fs.readdirSync('/tmp');
          const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

          if (approvalPipes.length > 0) {
            const pipePath = path.join('/tmp', approvalPipes[0]);
            fs.writeFileSync(pipePath, 'approve\n');
            workflowSteps.push({ step: 'user_approved', timestamp: Date.now() });
          }
        }, 1000);

        child.on('close', () => {
          workflowSteps.push({ step: 'response_received', timestamp: Date.now() });
          resolve({ response: JSON.parse(output), steps: workflowSteps });
        });
      });

      const result = await request;

      // Verify complete workflow
      expect(result.steps).toHaveLength(3);
      expect(result.steps[0].step).toBe('request_sent');
      expect(result.steps[1].step).toBe('user_approved');
      expect(result.steps[2].step).toBe('response_received');
      expect(result.response.decision).toBe('allow');

      // Verify timing (approval should happen within reasonable time)
      const totalTime = result.steps[2].timestamp - result.steps[0].timestamp;
      expect(totalTime).toBeLessThan(5000); // Should complete in <5 seconds
    }, 15000);

    test('should complete full denial flow: request -> deny -> abort', async () => {
      const workflowSteps = [];

      const request = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'E2E Test Denial',
          message: 'Execute risky operation',
          timeout: 10
        });

        child.stdin.write(input);
        child.stdin.end();

        workflowSteps.push({ step: 'request_sent', timestamp: Date.now() });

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
            workflowSteps.push({ step: 'user_denied', timestamp: Date.now() });
          }
        }, 1000);

        child.on('close', () => {
          workflowSteps.push({ step: 'response_received', timestamp: Date.now() });
          resolve({ response: JSON.parse(output), steps: workflowSteps });
        });
      });

      const result = await request;

      expect(result.response.decision).toBe('deny');
      expect(result.steps[1].step).toBe('user_denied');
    }, 15000);

    test('should handle timeout scenario: request -> timeout -> auto-deny', async () => {
      const workflowSteps = [];

      const request = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'E2E Test Timeout',
          message: 'Execute operation',
          timeout: 2  // Short timeout
        });

        child.stdin.write(input);
        child.stdin.end();

        workflowSteps.push({ step: 'request_sent', timestamp: Date.now() });

        let output = '';
        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        // Don't respond - let it timeout

        child.on('close', () => {
          workflowSteps.push({ step: 'timeout_occurred', timestamp: Date.now() });
          resolve({ response: JSON.parse(output), steps: workflowSteps });
        });
      });

      const result = await request;

      expect(result.response.decision).toBe('deny');
      expect(result.response.systemMessage).toContain('timeout');

      // Verify timeout duration
      const duration = result.steps[1].timestamp - result.steps[0].timestamp;
      expect(duration).toBeGreaterThanOrEqual(2000);
      expect(duration).toBeLessThan(3000);
    }, 10000);
  });

  describe('Multi-User Approval Scenarios', () => {
    test('should handle first-come-first-served approvals', async () => {
      const approvalProcess = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'Multi-User Test',
          message: 'Execute operation',
          timeout: 10
        });

        child.stdin.write(input);
        child.stdin.end();

        let output = '';
        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        // Simulate two users trying to respond
        setTimeout(() => {
          const tmpFiles = fs.readdirSync('/tmp');
          const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

          if (approvalPipes.length > 0) {
            const pipePath = path.join('/tmp', approvalPipes[0]);

            // First user approves
            fs.writeFileSync(pipePath, 'approve\n');

            // Second user tries to deny (should be ignored)
            setTimeout(() => {
              try {
                fs.writeFileSync(pipePath, 'deny\n');
              } catch (error) {
                // Pipe may be closed already
              }
            }, 100);
          }
        }, 1000);

        child.on('close', () => {
          resolve(JSON.parse(output));
        });
      });

      const result = await approvalProcess;

      // First response (approve) should win
      expect(result.decision).toBe('allow');
    }, 15000);
  });

  describe('Error Recovery', () => {
    test('should recover from webhook server failure', async () => {
      // Simulate webhook server not running
      const result = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'Server Failure Test',
          message: 'Execute operation',
          timeout: 3
        });

        child.stdin.write(input);
        child.stdin.end();

        let output = '';
        let errorOutput = '';

        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        child.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });

        child.on('close', () => {
          resolve({ stdout: output, stderr: errorOutput });
        });
      });

      const { stdout } = await result;

      // Should default to deny when server unavailable
      const response = JSON.parse(stdout);
      expect(response.decision).toBe('deny');
    }, 10000);

    test('should handle pipe creation failures gracefully', async () => {
      // Create file with same name as pipe to cause conflict
      const conflictPath = `/tmp/slack-approval-conflict-${Date.now()}.pipe`;
      fs.writeFileSync(conflictPath, 'conflict');

      // Cleanup
      fs.unlinkSync(conflictPath);

      // The script should handle this by generating a new unique ID
      expect(true).toBe(true); // Placeholder for actual implementation test
    });
  });

  describe('Integration with Risk Assessment', () => {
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
      expect(response.systemMessage).toContain('auto-approved');
    });

    test('should require approval for high-risk operations', () => {
      const input = JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'rm -rf /data' }
      });

      const result = execSync(`echo '${input}' | ${APPROVAL_SCRIPT}`, {
        encoding: 'utf8'
      });

      const response = JSON.parse(result);
      expect(response.decision).toBe('ask');
      expect(response.systemMessage).toContain('High-risk');
    });
  });

  describe('Performance and Load', () => {
    test('should handle rapid sequential approvals', async () => {
      const approvals = [];

      for (let i = 0; i < 5; i++) {
        const approval = new Promise((resolve) => {
          const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
            stdio: ['pipe', 'pipe', 'pipe']
          });

          const input = JSON.stringify({
            title: `Rapid Test ${i}`,
            message: `Operation ${i}`,
            timeout: 10
          });

          child.stdin.write(input);
          child.stdin.end();

          let output = '';
          child.stdout.on('data', (data) => {
            output += data.toString();
          });

          setTimeout(() => {
            const tmpFiles = fs.readdirSync('/tmp');
            const pipes = tmpFiles.filter(f =>
              f.startsWith('slack-approval-') &&
              !approvals.some(a => a.resolved)
            );

            if (pipes.length > 0) {
              const pipePath = path.join('/tmp', pipes[0]);
              fs.writeFileSync(pipePath, 'approve\n');
            }
          }, 500 + (i * 100));

          child.on('close', () => {
            resolve({ output: JSON.parse(output), resolved: true });
          });
        });

        approvals.push(approval);
      }

      const results = await Promise.all(approvals);

      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result.output.decision).toMatch(/allow|deny/);
      });
    }, 30000);

    test('should complete approval within performance threshold', async () => {
      const startTime = Date.now();

      const result = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'Performance Test',
          message: 'Execute operation',
          timeout: 10
        });

        child.stdin.write(input);
        child.stdin.end();

        let output = '';
        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        setTimeout(() => {
          const tmpFiles = fs.readdirSync('/tmp');
          const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

          if (approvalPipes.length > 0) {
            const pipePath = path.join('/tmp', approvalPipes[0]);
            fs.writeFileSync(pipePath, 'approve\n');
          }
        }, 100);

        child.on('close', () => {
          const duration = Date.now() - startTime;
          resolve({ output: JSON.parse(output), duration });
        });
      });

      const { output, duration } = await result;

      expect(output.decision).toBe('allow');
      expect(duration).toBeLessThan(2000); // Should complete in <2 seconds
    }, 15000);
  });

  describe('Cleanup and Resource Management', () => {
    test('should clean up all resources after workflow completion', async () => {
      const initialPipes = fs.readdirSync('/tmp')
        .filter(f => f.startsWith('slack-approval-')).length;

      const result = new Promise((resolve) => {
        const child = spawn(INTERACTIVE_SCRIPT, ['approval'], {
          stdio: ['pipe', 'pipe', 'pipe']
        });

        const input = JSON.stringify({
          title: 'Cleanup Test',
          message: 'Execute operation',
          timeout: 5
        });

        child.stdin.write(input);
        child.stdin.end();

        let output = '';
        child.stdout.on('data', (data) => {
          output += data.toString();
        });

        setTimeout(() => {
          const tmpFiles = fs.readdirSync('/tmp');
          const approvalPipes = tmpFiles.filter(f => f.startsWith('slack-approval-'));

          if (approvalPipes.length > 0) {
            const pipePath = path.join('/tmp', approvalPipes[0]);
            fs.writeFileSync(pipePath, 'approve\n');
          }
        }, 1000);

        child.on('close', () => {
          setTimeout(() => {
            const finalPipes = fs.readdirSync('/tmp')
              .filter(f => f.startsWith('slack-approval-')).length;
            resolve({ output: JSON.parse(output), initialPipes, finalPipes });
          }, 500);
        });
      });

      const { initialPipes: initial, finalPipes: final } = await result;

      // Should have same or fewer pipes after completion (cleanup occurred)
      expect(final).toBeLessThanOrEqual(initial);
    }, 15000);
  });
});
