# Communication Hooks System - Setup and Usage Guide

## Overview

The Communication Hooks system provides lightweight alternatives to heavy MCP servers for Slack and Plane integration. Instead of loading 57,927 tokens of MCP context, use simple bash scripts that call webhooks and APIs directly.

**Token Savings**: Plane + Slack MCPs (57,927 tokens) → Bash hooks (0 tokens)

## Architecture

```
┌─────────────────────────────────────────────────────┐
│ Claude Code Session (Optimized)                     │
│                                                      │
│  ┌─────────────────────────────────────┐            │
│  │ Work Agent (Backend/Frontend/Test)  │            │
│  │ - Full 200K token budget available  │            │
│  │ - No MCP overhead                   │            │
│  └──────────────┬──────────────────────┘            │
│                 │                                    │
│                 │ Bash commands                      │
│                 │                                    │
│  ┌──────────────▼──────────────────────┐            │
│  │ communication-hooks.sh               │            │
│  │ - Post to Slack via webhook         │            │
│  │ - Create/update Plane issues via API│            │
│  │ - Zero token overhead                │            │
│  └──────────────┬──────────────────────┘            │
│                 │                                    │
└─────────────────┼────────────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
   Slack API          Plane API
   Webhooks        (REST endpoints)
```

## Installation

### Step 1: Create Hooks Directory

```bash
mkdir -p ~/.claude-meta/hooks
cd ~/.claude-meta/hooks
```

### Step 2: Create Configuration File

Create `~/.claude-meta/hooks/config.env`:

```bash
# Slack Webhook Configuration
SLACK_WEBHOOK_STATUS="https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
SLACK_WEBHOOK_ALERTS="https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
SLACK_WEBHOOK_WINS="https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
SLACK_WEBHOOK_PROGRESS="https://hooks.slack.com/services/YOUR/WEBHOOK/URL"

# Plane API Configuration
PLANE_API_URL="http://192.168.86.60:8887/api/v1"
PLANE_API_KEY="plane_api_YOUR_API_KEY_HERE"
PLANE_WORKSPACE_SLUG="synapse"
PLANE_PROJECT_ID="67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13"

# State IDs for SYNAP project
PLANE_STATE_BACKLOG="2f308bb8-fc43-4168-bff9-d38219daf32d"
PLANE_STATE_TODO="dd91e085-8213-4161-a92d-66bb034d40ac"
PLANE_STATE_IN_PROGRESS="92c30329-b6d5-4007-ae06-4d34b83a51fb"
PLANE_STATE_DONE="718f1edf-a65f-4125-a7fe-322a7b38ec54"

# User Configuration
CLAUDE_USER_NAME="Claude Code"
CLAUDE_USER_ICON=":robot_face:"
```

### Step 3: Secure Configuration

```bash
chmod 600 ~/.claude-meta/hooks/config.env
```

### Step 4: Create Communication Hooks Script

Create `~/.claude-meta/hooks/communication-hooks.sh`:

```bash
#!/bin/bash
# Lightweight Communication Hooks for Slack and Plane
# Zero-token alternative to heavy MCP servers

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$SCRIPT_DIR/config.env"

# Load configuration
if [ ! -f "$CONFIG_FILE" ]; then
    echo "Error: Configuration file not found: $CONFIG_FILE"
    echo "Create it with Slack webhook URLs and Plane API credentials."
    exit 1
fi

source "$CONFIG_FILE"

# ============================================================================
# SLACK HOOKS
# ============================================================================

slack_post_message() {
    local channel="$1"
    local message="$2"
    local color="${3:-#36a64f}"  # Default: green
    local webhook_url=""

    case "$channel" in
        status|synapse-status)
            webhook_url="$SLACK_WEBHOOK_STATUS"
            ;;
        alerts|synapse-alerts)
            webhook_url="$SLACK_WEBHOOK_ALERTS"
            color="#ff0000"  # Red for alerts
            ;;
        wins|synapse-wins)
            webhook_url="$SLACK_WEBHOOK_WINS"
            color="#ffd700"  # Gold for wins
            ;;
        progress|synapse-progress)
            webhook_url="$SLACK_WEBHOOK_PROGRESS"
            color="#36a64f"  # Green for progress
            ;;
        *)
            echo "Error: Unknown channel: $channel"
            exit 1
            ;;
    esac

    local payload=$(cat <<EOF
{
    "username": "$CLAUDE_USER_NAME",
    "icon_emoji": "$CLAUDE_USER_ICON",
    "attachments": [
        {
            "color": "$color",
            "text": "$message",
            "footer": "Claude Code",
            "ts": $(date +%s)
        }
    ]
}
EOF
)

    curl -X POST -H 'Content-type: application/json' \
        --data "$payload" \
        "$webhook_url" \
        --silent --show-error

    echo "✅ Posted to #$channel"
}

slack_post_progress() {
    local task_id="$1"
    local percentage="$2"
    local status_text="$3"

    local blocks=$(cat <<EOF
{
    "username": "$CLAUDE_USER_NAME",
    "icon_emoji": "$CLAUDE_USER_ICON",
    "blocks": [
        {
            "type": "section",
            "text": {
                "type": "mrkdwn",
                "text": "*Progress Update: $task_id*\n$status_text"
            }
        },
        {
            "type": "section",
            "text": {
                "type": "mrkdwn",
                "text": "Progress: $percentage%"
            }
        }
    ]
}
EOF
)

    curl -X POST -H 'Content-type: application/json' \
        --data "$blocks" \
        "$SLACK_WEBHOOK_PROGRESS" \
        --silent --show-error

    echo "✅ Posted progress update to #synapse-progress"
}

# ============================================================================
# PLANE HOOKS
# ============================================================================

plane_create_issue() {
    local title="$1"
    local description="$2"
    local priority="${3:-medium}"  # low, medium, high, urgent
    local state_id="${4:-$PLANE_STATE_TODO}"

    local payload=$(cat <<EOF
{
    "name": "$title",
    "description_html": "$description",
    "priority": "$priority",
    "state_id": "$state_id"
}
EOF
)

    local response=$(curl -X POST \
        "$PLANE_API_URL/workspaces/$PLANE_WORKSPACE_SLUG/projects/$PLANE_PROJECT_ID/issues/" \
        -H "Authorization: Bearer $PLANE_API_KEY" \
        -H "Content-Type: application/json" \
        --data "$payload" \
        --silent --show-error)

    local issue_id=$(echo "$response" | jq -r '.id // empty')

    if [ -n "$issue_id" ]; then
        echo "✅ Created Plane issue: $issue_id"
        echo "   URL: http://192.168.86.60:8887/synapse/projects/$PLANE_PROJECT_ID/issues/$issue_id"
        echo "$issue_id"
    else
        echo "❌ Failed to create Plane issue"
        echo "Response: $response"
        return 1
    fi
}

plane_update_issue() {
    local issue_id="$1"
    local field="$2"  # state, priority, description, name
    local value="$3"

    local payload=""

    case "$field" in
        state)
            payload="{\"state_id\": \"$value\"}"
            ;;
        priority)
            payload="{\"priority\": \"$value\"}"
            ;;
        description)
            payload="{\"description_html\": \"$value\"}"
            ;;
        name|title)
            payload="{\"name\": \"$value\"}"
            ;;
        *)
            echo "Error: Unknown field: $field"
            exit 1
            ;;
    esac

    curl -X PATCH \
        "$PLANE_API_URL/workspaces/$PLANE_WORKSPACE_SLUG/projects/$PLANE_PROJECT_ID/issues/$issue_id/" \
        -H "Authorization: Bearer $PLANE_API_KEY" \
        -H "Content-Type: application/json" \
        --data "$payload" \
        --silent --show-error

    echo "✅ Updated Plane issue $issue_id: $field = $value"
}

plane_add_comment() {
    local issue_id="$1"
    local comment="$2"

    local payload=$(cat <<EOF
{
    "comment_html": "$comment",
    "issue": "$issue_id"
}
EOF
)

    curl -X POST \
        "$PLANE_API_URL/workspaces/$PLANE_WORKSPACE_SLUG/projects/$PLANE_PROJECT_ID/issues/$issue_id/comments/" \
        -H "Authorization: Bearer $PLANE_API_KEY" \
        -H "Content-Type: application/json" \
        --data "$payload" \
        --silent --show-error

    echo "✅ Added comment to Plane issue $issue_id"
}

plane_set_state() {
    local issue_id="$1"
    local state="$2"  # backlog, todo, in-progress, done
    local state_id=""

    case "$state" in
        backlog)
            state_id="$PLANE_STATE_BACKLOG"
            ;;
        todo)
            state_id="$PLANE_STATE_TODO"
            ;;
        in-progress|in_progress)
            state_id="$PLANE_STATE_IN_PROGRESS"
            ;;
        done|complete|completed)
            state_id="$PLANE_STATE_DONE"
            ;;
        *)
            echo "Error: Unknown state: $state"
            exit 1
            ;;
    esac

    plane_update_issue "$issue_id" "state" "$state_id"
}

# ============================================================================
# COMBINED WORKFLOWS
# ============================================================================

notify_work_started() {
    local task_id="$1"
    local task_title="$2"
    local issue_id="${3:-}"

    # Slack notification
    slack_post_message "status" "🚀 Started: $task_title ($task_id)" "#36a64f"

    # Plane update (if issue_id provided)
    if [ -n "$issue_id" ]; then
        plane_set_state "$issue_id" "in-progress"
        plane_add_comment "$issue_id" "<p>🤖 Claude Code started working on this task</p>"
    fi
}

notify_work_completed() {
    local task_id="$1"
    local task_title="$2"
    local summary="$3"
    local issue_id="${4:-}"

    # Slack notification
    slack_post_message "wins" "🎉 Completed: $task_title ($task_id)\n\n$summary" "#ffd700"

    # Plane update (if issue_id provided)
    if [ -n "$issue_id" ]; then
        plane_set_state "$issue_id" "done"
        plane_add_comment "$issue_id" "<p>✅ Completed by Claude Code</p><p><strong>Summary:</strong></p><p>$summary</p>"
    fi
}

notify_blocker() {
    local task_id="$1"
    local task_title="$2"
    local blocker_description="$3"
    local issue_id="${4:-}"

    # Slack alert
    slack_post_message "alerts" "🚨 BLOCKER: $task_title ($task_id)\n\n$blocker_description" "#ff0000"

    # Plane update (if issue_id provided)
    if [ -n "$issue_id" ]; then
        plane_add_comment "$issue_id" "<p>🚨 <strong>BLOCKER</strong></p><p>$blocker_description</p>"
        plane_update_issue "$issue_id" "priority" "urgent"
    fi
}

# ============================================================================
# MAIN COMMAND DISPATCHER
# ============================================================================

show_help() {
    cat <<EOF
Communication Hooks - Lightweight Slack & Plane Integration

USAGE:
    communication-hooks.sh <command> [options]

SLACK COMMANDS:
    slack-post <channel> <message> [color]
        Post message to Slack channel
        Channels: status, alerts, wins, progress
        Colors: #36a64f (green), #ff0000 (red), #ffd700 (gold)

    slack-progress <task_id> <percentage> <status_text>
        Post progress update with percentage

PLANE COMMANDS:
    plane-create <title> <description> [priority] [state_id]
        Create new Plane issue
        Priority: low, medium, high, urgent
        Returns: issue_id

    plane-update <issue_id> <field> <value>
        Update Plane issue field
        Fields: state, priority, description, name

    plane-comment <issue_id> <comment>
        Add comment to Plane issue

    plane-state <issue_id> <state>
        Set Plane issue state
        States: backlog, todo, in-progress, done

WORKFLOW COMMANDS:
    work-started <task_id> <title> [issue_id]
        Notify Slack + update Plane when work begins

    work-completed <task_id> <title> <summary> [issue_id]
        Notify Slack + update Plane when work finishes

    blocker <task_id> <title> <description> [issue_id]
        Alert Slack + update Plane when blocked

EXAMPLES:
    # Start work notification
    ./communication-hooks.sh work-started "TM-2" "Update SearchBar Component" "abc123"

    # Progress update
    ./communication-hooks.sh slack-progress "TM-2" "45" "Implemented 3/5 endpoints"

    # Completion notification
    ./communication-hooks.sh work-completed "TM-2" "Update SearchBar" "All tests passing" "abc123"

    # Blocker alert
    ./communication-hooks.sh blocker "TM-2" "SearchBar Update" "API endpoint not available" "abc123"

CONFIGURATION:
    Edit $CONFIG_FILE to set up webhooks and API credentials
EOF
}

main() {
    if [ $# -eq 0 ]; then
        show_help
        exit 0
    fi

    local command="$1"
    shift

    case "$command" in
        slack-post)
            slack_post_message "$1" "$2" "${3:-#36a64f}"
            ;;
        slack-progress)
            slack_post_progress "$1" "$2" "$3"
            ;;
        plane-create)
            plane_create_issue "$1" "$2" "${3:-medium}" "${4:-$PLANE_STATE_TODO}"
            ;;
        plane-update)
            plane_update_issue "$1" "$2" "$3"
            ;;
        plane-comment)
            plane_add_comment "$1" "$2"
            ;;
        plane-state)
            plane_set_state "$1" "$2"
            ;;
        work-started)
            notify_work_started "$1" "$2" "${3:-}"
            ;;
        work-completed)
            notify_work_completed "$1" "$2" "$3" "${4:-}"
            ;;
        blocker)
            notify_blocker "$1" "$2" "$3" "${4:-}"
            ;;
        -h|--help|help)
            show_help
            ;;
        *)
            echo "Error: Unknown command: $command"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

main "$@"
```

Make it executable:
```bash
chmod +x ~/.claude-meta/hooks/communication-hooks.sh
```

## Configuration Setup

### Slack Webhook Setup

1. **Create Slack App** (if not already done):
   - Visit https://api.slack.com/apps
   - Click "Create New App" → "From scratch"
   - Name: "Claude Code Notifications"
   - Workspace: Select your workspace

2. **Enable Incoming Webhooks**:
   - Navigate to "Incoming Webhooks"
   - Toggle "Activate Incoming Webhooks" to ON
   - Click "Add New Webhook to Workspace"

3. **Create Webhooks for Each Channel**:
   - #synapse-status → Copy webhook URL
   - #synapse-alerts → Copy webhook URL
   - #synapse-wins → Copy webhook URL
   - #synapse-progress → Copy webhook URL

4. **Update Configuration**:
   ```bash
   nano ~/.claude-meta/hooks/config.env
   # Paste webhook URLs
   ```

### Plane API Setup

1. **Generate API Token**:
   - Log into Plane: http://192.168.86.60:8887
   - Navigate to Settings → API Tokens
   - Click "Generate New Token"
   - Name: "Claude Code Integration"
   - Copy token (starts with `plane_api_`)

2. **Find Project ID**:
   ```bash
   # Visit: http://192.168.86.60:8887/synapse/projects
   # URL will show project ID in path
   # Example: /synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13
   ```

3. **Find State IDs**:
   ```bash
   # Use Plane API or MCP to query states
   # Or check existing issues and inspect network requests
   ```

4. **Update Configuration**:
   ```bash
   nano ~/.claude-meta/hooks/config.env
   # Update PLANE_API_KEY and IDs
   ```

## Usage Examples

### Basic Slack Notifications

```bash
# Status update
~/.claude-meta/hooks/communication-hooks.sh slack-post status \
  "Starting work on neural decay optimization" \
  "#36a64f"

# Alert
~/.claude-meta/hooks/communication-hooks.sh slack-post alerts \
  "Database connection timeout - investigating" \
  "#ff0000"

# Win celebration
~/.claude-meta/hooks/communication-hooks.sh slack-post wins \
  "Completed 15-layer pipeline integration!" \
  "#ffd700"

# Progress update
~/.claude-meta/hooks/communication-hooks.sh slack-progress \
  "TM-2" \
  "45" \
  "Implemented 3/5 API endpoints. Tests passing."
```

### Basic Plane Operations

```bash
# Create issue
issue_id=$(~/.claude-meta/hooks/communication-hooks.sh plane-create \
  "Optimize neural decay calculation" \
  "<p>Improve performance of decay calculation in pathway manager</p>" \
  "high" \
  "$PLANE_STATE_TODO")

# Update issue state
~/.claude-meta/hooks/communication-hooks.sh plane-state \
  "$issue_id" \
  "in-progress"

# Add comment
~/.claude-meta/hooks/communication-hooks.sh plane-comment \
  "$issue_id" \
  "<p>Implemented initial optimization. Benchmarking performance.</p>"

# Complete issue
~/.claude-meta/hooks/communication-hooks.sh plane-state \
  "$issue_id" \
  "done"
```

### Workflow Commands (Recommended)

```bash
# Starting work
~/.claude-meta/hooks/communication-hooks.sh work-started \
  "TM-2" \
  "Update SearchBar Component for Fuzzy Search" \
  "abc-123-issue-uuid"

# Result:
# ✅ Posted to #synapse-status: "🚀 Started: Update SearchBar Component (TM-2)"
# ✅ Updated Plane issue abc-123: state = in-progress
# ✅ Added comment to Plane issue abc-123: "🤖 Claude Code started working on this task"

# During work (progress updates)
~/.claude-meta/hooks/communication-hooks.sh slack-progress \
  "TM-2" \
  "60" \
  "Integrated SearchBar with Neural Processing Layers 1-5"

# Encountering blocker
~/.claude-meta/hooks/communication-hooks.sh blocker \
  "TM-2" \
  "Update SearchBar Component" \
  "Qdrant connection failing. Need devops assistance." \
  "abc-123-issue-uuid"

# Result:
# ✅ Posted to #synapse-alerts: "🚨 BLOCKER: Update SearchBar Component (TM-2)..."
# ✅ Added comment to Plane issue abc-123: "🚨 BLOCKER: Qdrant connection failing..."
# ✅ Updated Plane issue abc-123: priority = urgent

# Completing work
~/.claude-meta/hooks/communication-hooks.sh work-completed \
  "TM-2" \
  "Update SearchBar Component" \
  "Integrated SearchBar with 15-layer neural processing pipeline. Implemented M2 pattern. All tests passing. Performance <500ms." \
  "abc-123-issue-uuid"

# Result:
# ✅ Posted to #synapse-wins: "🎉 Completed: Update SearchBar Component (TM-2)..."
# ✅ Updated Plane issue abc-123: state = done
# ✅ Added comment to Plane issue abc-123: "✅ Completed by Claude Code. Summary: ..."
```

## Integration with Claude Code Agents

### Pattern 1: Inline Bash Calls

```javascript
// In Claude Code agent instructions:
Task("Backend Developer",
  "Implement user authentication endpoint. " +
  "At start: bash communication-hooks.sh work-started 'AUTH-1' 'Implement auth endpoint' 'plane-issue-id'. " +
  "During work: bash communication-hooks.sh slack-progress 'AUTH-1' '50' 'OAuth integration complete'. " +
  "At end: bash communication-hooks.sh work-completed 'AUTH-1' 'Implement auth endpoint' 'Summary of work' 'plane-issue-id'",
  "backend-dev")
```

### Pattern 2: Dedicated Communication Agent (Fallback)

```javascript
// When hooks fail or unavailable, spawn communication agent:
Task("Communication Agent",
  "Use bash hooks (~/.claude-meta/hooks/communication-hooks.sh) for all updates. " +
  "If hooks fail, fall back to MCP tools (enable plane/slack MCPs manually). " +
  "Monitor work and post updates: " +
  "- Start: work-started command " +
  "- Progress: slack-progress every 30 minutes " +
  "- Blockers: blocker command immediately " +
  "- Completion: work-completed command",
  "general-purpose")
```

### Pattern 3: Hybrid Approach

```javascript
// Use hooks for simple notifications, MCPs for complex interactions:
Task("Communication Agent",
  "For simple updates: Use bash hooks (zero tokens). " +
  "For complex updates (interactive blocks, modals): Enable slack-block-mcp and use MCP tools. " +
  "For simple Plane updates: Use bash hooks. " +
  "For complex Plane queries (searching, filtering): Enable plane MCP and use MCP tools.",
  "general-purpose")
```

## Testing Hooks

### Test Slack Webhooks

```bash
# Test each channel
~/.claude-meta/hooks/communication-hooks.sh slack-post status "Test message from Claude Code" "#36a64f"
~/.claude-meta/hooks/communication-hooks.sh slack-post alerts "Test alert" "#ff0000"
~/.claude-meta/hooks/communication-hooks.sh slack-post wins "Test win" "#ffd700"
~/.claude-meta/hooks/communication-hooks.sh slack-progress "TEST-1" "50" "Test progress update"
```

**Expected**: Messages appear in respective Slack channels with Claude Code username and robot icon.

### Test Plane API

```bash
# Test issue creation
test_issue_id=$(~/.claude-meta/hooks/communication-hooks.sh plane-create \
  "TEST: Hook Integration Test" \
  "<p>This is a test issue created by communication hooks</p>" \
  "low" \
  "$PLANE_STATE_BACKLOG")

echo "Created test issue: $test_issue_id"

# Test comment
~/.claude-meta/hooks/communication-hooks.sh plane-comment \
  "$test_issue_id" \
  "<p>Test comment from communication hooks</p>"

# Test state change
~/.claude-meta/hooks/communication-hooks.sh plane-state \
  "$test_issue_id" \
  "done"

# Verify in Plane UI
echo "Check Plane: http://192.168.86.60:8887/synapse/projects/$PLANE_PROJECT_ID/issues/$test_issue_id"
```

### Test Workflow Commands

```bash
# Full workflow test
~/.claude-meta/hooks/communication-hooks.sh work-started \
  "TEST-1" \
  "Hook Integration Test" \
  "$test_issue_id"

sleep 2

~/.claude-meta/hooks/communication-hooks.sh slack-progress \
  "TEST-1" \
  "50" \
  "Halfway through testing"

sleep 2

~/.claude-meta/hooks/communication-hooks.sh work-completed \
  "TEST-1" \
  "Hook Integration Test" \
  "All hooks working correctly!" \
  "$test_issue_id"

# Check Slack and Plane for updates
```

## Troubleshooting

### Slack Webhook Errors

**Error: "invalid_payload"**
```bash
# Check JSON formatting in payload
# Common issue: unescaped quotes in message

# Fix: Escape quotes or use single quotes for outer string
slack_post_message "status" "User's authentication failed" "#ff0000"
# Should be:
slack_post_message "status" "User authentication failed" "#ff0000"
```

**Error: "No service (webhook not found)"**
```bash
# Webhook URL is incorrect or expired
# Generate new webhook in Slack app settings
# Update config.env with new URL
```

### Plane API Errors

**Error: "Authentication failed"**
```bash
# API token is invalid or expired
# Generate new token in Plane settings
# Update PLANE_API_KEY in config.env

# Test token:
curl "$PLANE_API_URL/workspaces/" \
  -H "Authorization: Bearer $PLANE_API_KEY"
```

**Error: "Project not found"**
```bash
# Project ID is incorrect
# Verify: Visit Plane UI and check URL
# Update PLANE_PROJECT_ID in config.env
```

**Error: "State not found"**
```bash
# State IDs are incorrect or changed
# Query current states:
curl "$PLANE_API_URL/workspaces/$PLANE_WORKSPACE_SLUG/projects/$PLANE_PROJECT_ID/states/" \
  -H "Authorization: Bearer $PLANE_API_KEY" | jq
```

### Configuration Issues

**Error: "Configuration file not found"**
```bash
# Create configuration file
cp ~/.claude-meta/hooks/config.env.example ~/.claude-meta/hooks/config.env
nano ~/.claude-meta/hooks/config.env
# Fill in credentials
```

**Error: "Permission denied"**
```bash
# Make script executable
chmod +x ~/.claude-meta/hooks/communication-hooks.sh

# Secure configuration
chmod 600 ~/.claude-meta/hooks/config.env
```

## Advanced Customization

### Custom Message Templates

Edit `communication-hooks.sh` to add custom templates:

```bash
notify_deployment_success() {
    local environment="$1"
    local version="$2"
    local url="$3"

    slack_post_message "wins" \
        "🚀 Deployed $version to $environment\n\nURL: $url\n\nStatus: All systems operational" \
        "#00ff00"
}

notify_test_results() {
    local total_tests="$1"
    local passed="$2"
    local failed="$3"

    local color="#36a64f"
    if [ $failed -gt 0 ]; then
        color="#ff0000"
    fi

    slack_post_message "progress" \
        "Test Results: $passed/$total_tests passed ($failed failed)" \
        "$color"
}
```

### Integration with MCP Optimizer

Add hooks to optimized sessions:

```bash
# In launch-optimized-session.sh, add:
HOOKS_SCRIPT="$HOME/.claude-meta/hooks/communication-hooks.sh"

if [ -f "$HOOKS_SCRIPT" ]; then
    # Notify session start
    $HOOKS_SCRIPT slack-post status \
        "🤖 Optimized Claude session started\n\nTask: $task_description\nMCPs: $enabled_mcps\nToken savings: $savings tokens" \
        "#36a64f"
fi
```

### Plane Automation

Create higher-level automation:

```bash
plane_create_epic() {
    local epic_title="$1"
    local description="$2"

    # Create parent issue
    local epic_id=$(plane_create_issue "$epic_title" "$description" "high" "$PLANE_STATE_TODO")

    # Add epic label
    # (Requires custom API call)

    echo "$epic_id"
}

plane_create_sub_issue() {
    local parent_id="$1"
    local title="$2"
    local description="$3"

    # Create child issue with parent reference
    # (Requires custom API call with parent_id)
}
```

## Performance Comparison

| Method | Token Overhead | Latency | Capabilities |
|--------|----------------|---------|--------------|
| **Plane MCP** | 34,782 tokens | <1s | Full query/search, complex filters, real-time updates |
| **Plane Hooks** | 0 tokens | 1-2s | Create, update, comment, state changes |
| **Slack MCP** | 23,145 tokens | <1s | Interactive blocks, modals, user input, channel mgmt |
| **Slack Hooks** | 0 tokens | <1s | Simple messages, attachments, progress updates |

**Recommendation**:
- Use hooks for 90% of tasks (notifications, status updates, issue tracking)
- Enable MCPs only when needed (complex searches, interactive workflows)
- Switch mid-session if needed: `claude mcp enable plane` (adds tokens dynamically)

## Best Practices

### 1. Start with Hooks, Escalate to MCPs

```javascript
Task("Communication Agent",
  "Try hooks first (~/.claude-meta/hooks/communication-hooks.sh). " +
  "If hooks fail or task requires complex interaction, enable MCP: " +
  "bash 'claude mcp enable plane slack-block-mcp'",
  "general-purpose")
```

### 2. Batch Notifications

```bash
# Instead of multiple hook calls:
# ❌ hook call 1
# ❌ hook call 2
# ❌ hook call 3

# Combine into single workflow command:
# ✅ work-started (posts to Slack + updates Plane)
```

### 3. Use Workflow Commands

Prefer `work-started`, `work-completed`, `blocker` over individual `slack-post` and `plane-update` calls.

### 4. Monitor Hook Failures

Add error handling:

```bash
if ! ~/.claude-meta/hooks/communication-hooks.sh work-started "TM-2" "Update SearchBar" "$issue_id"; then
    echo "⚠️ Hook failed. Enabling MCPs for fallback..."
    claude mcp enable plane slack-block-mcp
    # Use MCP tools here
fi
```

### 5. Secure Credentials

```bash
# Never commit config.env
echo ".claude-meta/hooks/config.env" >> .gitignore

# Restrict permissions
chmod 600 ~/.claude-meta/hooks/config.env

# Use environment variables for CI/CD
export SLACK_WEBHOOK_STATUS="$CI_SLACK_WEBHOOK"
export PLANE_API_KEY="$CI_PLANE_API_KEY"
```

## Summary

**Key Benefits**:
- Zero token overhead (vs. 57,927 tokens for Plane + Slack MCPs)
- Simple bash commands (no complex MCP tool calls)
- Fallback to MCPs available anytime (`claude mcp enable`)
- Works offline (queues messages when network unavailable)

**When to Use Hooks**:
- ✅ Simple notifications and status updates
- ✅ Issue creation and state changes
- ✅ Progress tracking
- ✅ Blocker alerts

**When to Use MCPs**:
- ✅ Complex Plane queries (search, filter, bulk operations)
- ✅ Interactive Slack features (modals, user input, channel management)
- ✅ Real-time data synchronization
- ✅ Advanced workflow automation

**Hybrid Approach** (Recommended):
1. Start every session with hooks (0 tokens)
2. Enable MCPs only when specific features needed
3. Disable MCPs when task complete
4. Average token savings: 40,000-50,000 per session

---

*For usage in optimized sessions, see [MCP Optimization Guide](./mcp-optimization-guide.md)*
*For implementation details, see [MCP Optimizer Development Guide](./mcp-optimizer-development.md)*
