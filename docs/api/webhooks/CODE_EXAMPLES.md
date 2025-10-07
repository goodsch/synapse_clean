# Webhook Integration Code Examples

Production-ready code examples for integrating Slack webhook approvals in multiple languages.

---

## Table of Contents

1. [Bash/Shell](#bash-shell)
2. [Python](#python)
3. [JavaScript/TypeScript](#javascript-typescript)
4. [Go](#go)
5. [Ruby](#ruby)
6. [PHP](#php)

---

## Bash/Shell

### Basic Usage

```bash
#!/bin/bash
# request-approval.sh

set -euo pipefail

COMMAND="${1:-}"
REASON="${2:-Manual approval required}"

# Request approval
RESULT=$(bash .claude/hooks/slack-approval.sh "$COMMAND" "$REASON")

# Parse result
APPROVED=$(echo "$RESULT" | jq -r '.approved')

if [ "$APPROVED" == "true" ]; then
  echo "✅ Approved! Executing command..."
  eval "$COMMAND"
else
  REASON=$(echo "$RESULT" | jq -r '.reason')
  echo "❌ Denied: $REASON"
  exit 1
fi
```

### Advanced: Retry on Timeout

```bash
#!/bin/bash
# request-approval-with-retry.sh

set -euo pipefail

COMMAND="${1:-}"
REASON="${2:-Manual approval required}"
MAX_RETRIES=2
RETRY_COUNT=0

while [ $RETRY_COUNT -le $MAX_RETRIES ]; do
  echo "Requesting approval (attempt $((RETRY_COUNT + 1))/$((MAX_RETRIES + 1)))..."

  RESULT=$(bash .claude/hooks/slack-approval.sh "$COMMAND" "$REASON" 2>&1) || true
  APPROVED=$(echo "$RESULT" | jq -r '.approved // false')
  RESULT_REASON=$(echo "$RESULT" | jq -r '.reason // "unknown"')

  if [ "$APPROVED" == "true" ]; then
    echo "✅ Approved! Executing command..."
    eval "$COMMAND"
    exit 0
  elif [ "$RESULT_REASON" == "timeout" ] && [ $RETRY_COUNT -lt $MAX_RETRIES ]; then
    echo "⏱️ Timeout. Retrying in 5 seconds..."
    sleep 5
    RETRY_COUNT=$((RETRY_COUNT + 1))
  else
    echo "❌ Denied: $RESULT_REASON"
    exit 1
  fi
done

echo "❌ Max retries exceeded"
exit 1
```

### Wrapper for Dangerous Commands

```bash
#!/bin/bash
# safe-rm.sh - Safe wrapper for rm command

set -euo pipefail

TARGET="${1:-}"

if [ -z "$TARGET" ]; then
  echo "Usage: safe-rm.sh <target>" >&2
  exit 1
fi

# Check if target is sensitive
SENSITIVE_PATHS=(
  "/etc"
  "/usr"
  "/var"
  "/home"
  "/"
)

IS_SENSITIVE=false
for path in "${SENSITIVE_PATHS[@]}"; do
  if [[ "$TARGET" == "$path"* ]]; then
    IS_SENSITIVE=true
    break
  fi
done

if [ "$IS_SENSITIVE" == "true" ]; then
  # Request approval for sensitive paths
  COMMAND="rm -rf $TARGET"
  REASON="Delete sensitive path: $TARGET"

  RESULT=$(bash .claude/hooks/slack-approval.sh "$COMMAND" "$REASON")
  APPROVED=$(echo "$RESULT" | jq -r '.approved')

  if [ "$APPROVED" == "true" ]; then
    echo "✅ Approved. Deleting $TARGET..."
    rm -rf "$TARGET"
  else
    echo "❌ Deletion denied"
    exit 1
  fi
else
  # Non-sensitive, execute directly
  echo "Deleting $TARGET..."
  rm -rf "$TARGET"
fi
```

---

## Python

### Basic Usage

```python
#!/usr/bin/env python3
"""Request approval via Slack webhook."""

import json
import subprocess
import sys
from typing import Optional, Dict, Any

def request_approval(
    command: str,
    reason: str = "Manual approval required",
    timeout: int = 60
) -> Dict[str, Any]:
    """
    Request approval via Slack webhook.

    Args:
        command: Command requiring approval
        reason: Human-readable reason
        timeout: Timeout in seconds

    Returns:
        Dict with approval result

    Raises:
        RuntimeError: If approval fails
    """
    try:
        result = subprocess.run(
            ['.claude/hooks/slack-approval.sh', command, reason],
            capture_output=True,
            text=True,
            timeout=timeout
        )

        # Parse JSON response
        response = json.loads(result.stdout.strip())
        return response

    except subprocess.TimeoutExpired:
        raise RuntimeError(f"Timeout after {timeout} seconds")
    except json.JSONDecodeError as e:
        raise RuntimeError(f"Invalid JSON response: {e}")
    except Exception as e:
        raise RuntimeError(f"Approval request failed: {e}")

def execute_with_approval(
    command: str,
    reason: str = "Manual approval required",
    timeout: int = 60
) -> subprocess.CompletedProcess:
    """
    Execute command with approval.

    Args:
        command: Command to execute
        reason: Human-readable reason
        timeout: Approval timeout in seconds

    Returns:
        CompletedProcess from command execution

    Raises:
        RuntimeError: If approval denied or fails
    """
    result = request_approval(command, reason, timeout)

    if not result.get('approved'):
        reason = result.get('reason', 'unknown')
        raise RuntimeError(f"Command denied: {reason}")

    print(f"✅ Approved by {result.get('user_name', 'unknown')}")

    # Execute approved command
    return subprocess.run(
        command,
        shell=True,
        check=True,
        capture_output=True,
        text=True
    )

# Example usage
if __name__ == '__main__':
    import argparse

    parser = argparse.ArgumentParser(description='Request approval for command')
    parser.add_argument('command', help='Command to execute')
    parser.add_argument('--reason', default='Manual approval required', help='Approval reason')
    parser.add_argument('--timeout', type=int, default=60, help='Timeout in seconds')

    args = parser.parse_args()

    try:
        result = execute_with_approval(args.command, args.reason, args.timeout)
        print(result.stdout)
        sys.exit(0)
    except RuntimeError as e:
        print(f"❌ Error: {e}", file=sys.stderr)
        sys.exit(1)
```

### Async Python (asyncio)

```python
#!/usr/bin/env python3
"""Async approval requests."""

import asyncio
import json
from typing import Dict, Any

async def request_approval_async(
    command: str,
    reason: str = "Manual approval required",
    timeout: int = 60
) -> Dict[str, Any]:
    """
    Request approval asynchronously.

    Args:
        command: Command requiring approval
        reason: Human-readable reason
        timeout: Timeout in seconds

    Returns:
        Dict with approval result
    """
    process = await asyncio.create_subprocess_exec(
        '.claude/hooks/slack-approval.sh',
        command,
        reason,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )

    try:
        stdout, stderr = await asyncio.wait_for(
            process.communicate(),
            timeout=timeout
        )

        response = json.loads(stdout.decode().strip())
        return response

    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise RuntimeError(f"Timeout after {timeout} seconds")

async def main():
    """Example async usage."""
    try:
        result = await request_approval_async(
            'rm -rf /tmp/cache',
            'Cleanup temporary files',
            timeout=60
        )

        if result.get('approved'):
            print(f"✅ Approved by {result.get('user_name')}")
            # Execute command
        else:
            print(f"❌ Denied: {result.get('reason')}")

    except RuntimeError as e:
        print(f"❌ Error: {e}")

if __name__ == '__main__':
    asyncio.run(main())
```

---

## JavaScript/TypeScript

### Node.js (CommonJS)

```javascript
// request-approval.js
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

/**
 * Request approval via Slack webhook.
 *
 * @param {string} command - Command requiring approval
 * @param {string} reason - Human-readable reason
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<Object>} Approval result
 */
async function requestApproval(
  command,
  reason = 'Manual approval required',
  timeout = 60000
) {
  try {
    const { stdout } = await execAsync(
      `.claude/hooks/slack-approval.sh "${command}" "${reason}"`,
      { timeout }
    );

    return JSON.parse(stdout.trim());

  } catch (error) {
    // Script exited with non-zero code (denied or timeout)
    if (error.stdout) {
      return JSON.parse(error.stdout.trim());
    }

    throw new Error(`Approval request failed: ${error.message}`);
  }
}

/**
 * Execute command with approval.
 *
 * @param {string} command - Command to execute
 * @param {string} reason - Human-readable reason
 * @returns {Promise<Object>} Execution result
 */
async function executeWithApproval(command, reason) {
  const result = await requestApproval(command, reason);

  if (!result.approved) {
    throw new Error(`Command denied: ${result.reason}`);
  }

  console.log(`✅ Approved by ${result.user_name}`);

  // Execute approved command
  const { stdout, stderr } = await execAsync(command);
  return { stdout, stderr };
}

// Example usage
async function main() {
  try {
    await executeWithApproval(
      'rm -rf /tmp/cache',
      'Cleanup temporary files'
    );
    console.log('✅ Command executed successfully');
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { requestApproval, executeWithApproval };
```

### TypeScript (ESM)

```typescript
// request-approval.ts
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface ApprovalResult {
  approved: boolean;
  approval_id?: string;
  approved_by?: string;
  user_name?: string;
  denied_by?: string;
  reason?: string;
  timeout_seconds?: number;
  elapsed_seconds?: number;
  timestamp?: string;
}

interface ExecutionResult {
  stdout: string;
  stderr: string;
}

/**
 * Request approval via Slack webhook.
 */
export async function requestApproval(
  command: string,
  reason: string = 'Manual approval required',
  timeoutMs: number = 60000
): Promise<ApprovalResult> {
  try {
    const { stdout } = await execAsync(
      `.claude/hooks/slack-approval.sh "${command}" "${reason}"`,
      { timeout: timeoutMs }
    );

    return JSON.parse(stdout.trim()) as ApprovalResult;

  } catch (error: any) {
    if (error.stdout) {
      return JSON.parse(error.stdout.trim()) as ApprovalResult;
    }

    throw new Error(`Approval request failed: ${error.message}`);
  }
}

/**
 * Execute command with approval.
 */
export async function executeWithApproval(
  command: string,
  reason: string = 'Manual approval required'
): Promise<ExecutionResult> {
  const result = await requestApproval(command, reason);

  if (!result.approved) {
    throw new Error(`Command denied: ${result.reason || 'unknown'}`);
  }

  console.log(`✅ Approved by ${result.user_name || 'unknown'}`);

  const { stdout, stderr } = await execAsync(command);
  return { stdout, stderr };
}

// Example usage
async function main(): Promise<void> {
  try {
    await executeWithApproval(
      'rm -rf /tmp/cache',
      'Cleanup temporary files'
    );
    console.log('✅ Command executed successfully');
  } catch (error) {
    console.error(`❌ Error: ${error instanceof Error ? error.message : 'unknown'}`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
```

---

## Go

```go
// request_approval.go
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"time"
)

// ApprovalResult represents the approval response
type ApprovalResult struct {
	Approved       bool    `json:"approved"`
	ApprovalID     string  `json:"approval_id,omitempty"`
	ApprovedBy     string  `json:"approved_by,omitempty"`
	UserName       string  `json:"user_name,omitempty"`
	DeniedBy       string  `json:"denied_by,omitempty"`
	Reason         string  `json:"reason,omitempty"`
	TimeoutSeconds int     `json:"timeout_seconds,omitempty"`
	ElapsedSeconds float64 `json:"elapsed_seconds,omitempty"`
	Timestamp      string  `json:"timestamp,omitempty"`
}

// RequestApproval requests approval via Slack webhook
func RequestApproval(command, reason string, timeout time.Duration) (*ApprovalResult, error) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, ".claude/hooks/slack-approval.sh", command, reason)
	output, err := cmd.Output()

	// Parse output even on error (might be denied/timeout)
	var result ApprovalResult
	if jsonErr := json.Unmarshal(output, &result); jsonErr != nil {
		return nil, fmt.Errorf("failed to parse approval response: %w", jsonErr)
	}

	if err != nil {
		// Check if timeout
		if ctx.Err() == context.DeadlineExceeded {
			return &result, fmt.Errorf("approval timeout after %v", timeout)
		}
		// Check if denied
		if !result.Approved {
			return &result, fmt.Errorf("approval denied: %s", result.Reason)
		}
		return &result, err
	}

	return &result, nil
}

// ExecuteWithApproval executes a command with approval
func ExecuteWithApproval(command, reason string) error {
	result, err := RequestApproval(command, reason, 60*time.Second)
	if err != nil {
		return err
	}

	if !result.Approved {
		return fmt.Errorf("command denied: %s", result.Reason)
	}

	fmt.Printf("✅ Approved by %s\n", result.UserName)

	// Execute approved command
	cmd := exec.Command("bash", "-c", command)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr

	return cmd.Run()
}

func main() {
	if len(os.Args) < 2 {
		fmt.Println("Usage: request_approval <command> [reason]")
		os.Exit(1)
	}

	command := os.Args[1]
	reason := "Manual approval required"
	if len(os.Args) >= 3 {
		reason = os.Args[2]
	}

	if err := ExecuteWithApproval(command, reason); err != nil {
		fmt.Fprintf(os.Stderr, "❌ Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Println("✅ Command executed successfully")
}
```

---

## Ruby

```ruby
#!/usr/bin/env ruby
# request_approval.rb

require 'json'
require 'open3'
require 'timeout'

# ApprovalResult represents the approval response
class ApprovalResult
  attr_reader :approved, :approval_id, :approved_by, :user_name,
              :denied_by, :reason, :timeout_seconds, :elapsed_seconds

  def initialize(data)
    @approved = data['approved']
    @approval_id = data['approval_id']
    @approved_by = data['approved_by']
    @user_name = data['user_name']
    @denied_by = data['denied_by']
    @reason = data['reason']
    @timeout_seconds = data['timeout_seconds']
    @elapsed_seconds = data['elapsed_seconds']
  end
end

# Request approval via Slack webhook
def request_approval(command, reason = 'Manual approval required', timeout_sec = 60)
  Timeout.timeout(timeout_sec) do
    stdout, stderr, status = Open3.capture3(
      '.claude/hooks/slack-approval.sh',
      command,
      reason
    )

    data = JSON.parse(stdout.strip)
    result = ApprovalResult.new(data)

    raise "Command denied: #{result.reason}" unless result.approved

    result
  end
rescue Timeout::Error
  raise "Approval timeout after #{timeout_sec} seconds"
rescue JSON::ParserError => e
  raise "Invalid JSON response: #{e.message}"
end

# Execute command with approval
def execute_with_approval(command, reason = 'Manual approval required')
  result = request_approval(command, reason)

  puts "✅ Approved by #{result.user_name}"

  # Execute approved command
  system(command)
  raise "Command failed with exit code #{$?.exitstatus}" unless $?.success?

  puts "✅ Command executed successfully"
end

# Example usage
if __FILE__ == $PROGRAM_NAME
  if ARGV.empty?
    puts "Usage: #{$PROGRAM_NAME} <command> [reason]"
    exit 1
  end

  command = ARGV[0]
  reason = ARGV[1] || 'Manual approval required'

  begin
    execute_with_approval(command, reason)
  rescue StandardError => e
    warn "❌ Error: #{e.message}"
    exit 1
  end
end
```

---

## PHP

```php
<?php
// request_approval.php

class ApprovalResult {
    public bool $approved;
    public ?string $approval_id;
    public ?string $approved_by;
    public ?string $user_name;
    public ?string $denied_by;
    public ?string $reason;
    public ?int $timeout_seconds;
    public ?float $elapsed_seconds;

    public function __construct(array $data) {
        $this->approved = $data['approved'] ?? false;
        $this->approval_id = $data['approval_id'] ?? null;
        $this->approved_by = $data['approved_by'] ?? null;
        $this->user_name = $data['user_name'] ?? null;
        $this->denied_by = $data['denied_by'] ?? null;
        $this->reason = $data['reason'] ?? null;
        $this->timeout_seconds = $data['timeout_seconds'] ?? null;
        $this->elapsed_seconds = $data['elapsed_seconds'] ?? null;
    }
}

/**
 * Request approval via Slack webhook.
 */
function requestApproval(
    string $command,
    string $reason = 'Manual approval required',
    int $timeout = 60
): ApprovalResult {
    $cmd = sprintf(
        '.claude/hooks/slack-approval.sh %s %s',
        escapeshellarg($command),
        escapeshellarg($reason)
    );

    $descriptorspec = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w']
    ];

    $process = proc_open($cmd, $descriptorspec, $pipes);

    if (!is_resource($process)) {
        throw new RuntimeException('Failed to start approval process');
    }

    fclose($pipes[0]);

    // Set timeout
    stream_set_timeout($pipes[1], $timeout);

    $stdout = stream_get_contents($pipes[1]);
    $stderr = stream_get_contents($pipes[2]);

    fclose($pipes[1]);
    fclose($pipes[2]);

    $exitCode = proc_close($process);

    $data = json_decode(trim($stdout), true);

    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new RuntimeException('Invalid JSON response: ' . json_last_error_msg());
    }

    return new ApprovalResult($data);
}

/**
 * Execute command with approval.
 */
function executeWithApproval(
    string $command,
    string $reason = 'Manual approval required'
): void {
    $result = requestApproval($command, $reason);

    if (!$result->approved) {
        throw new RuntimeException("Command denied: {$result->reason}");
    }

    echo "✅ Approved by {$result->user_name}\n";

    // Execute approved command
    $output = [];
    $exitCode = 0;
    exec($command, $output, $exitCode);

    if ($exitCode !== 0) {
        throw new RuntimeException("Command failed with exit code {$exitCode}");
    }

    echo "✅ Command executed successfully\n";
    echo implode("\n", $output) . "\n";
}

// Example usage
if (php_sapi_name() === 'cli' && isset($argv[0]) && realpath($argv[0]) === __FILE__) {
    if ($argc < 2) {
        echo "Usage: php {$argv[0]} <command> [reason]\n";
        exit(1);
    }

    $command = $argv[1];
    $reason = $argv[2] ?? 'Manual approval required';

    try {
        executeWithApproval($command, $reason);
    } catch (Exception $e) {
        fwrite(STDERR, "❌ Error: {$e->getMessage()}\n");
        exit(1);
    }
}
```

---

## Testing Examples

### Test All Languages

```bash
#!/bin/bash
# test-all-languages.sh

echo "Testing Bash..."
bash examples/bash/request-approval.sh "echo 'Bash test'" "Test Bash integration"

echo -e "\nTesting Python..."
python3 examples/python/request_approval.py "echo 'Python test'" --reason "Test Python integration"

echo -e "\nTesting Node.js..."
node examples/javascript/request-approval.js "echo 'Node.js test'" "Test Node.js integration"

echo -e "\nTesting Go..."
go run examples/go/request_approval.go "echo 'Go test'" "Test Go integration"

echo -e "\nTesting Ruby..."
ruby examples/ruby/request_approval.rb "echo 'Ruby test'" "Test Ruby integration"

echo -e "\nTesting PHP..."
php examples/php/request_approval.php "echo 'PHP test'" "Test PHP integration"
```

---

## Related Documentation

- [Webhook API Reference](./README.md)
- [Slack App Setup](./SLACK_APP_SETUP.md)
- [Webhook Architecture](../../webhook-architecture.md)

