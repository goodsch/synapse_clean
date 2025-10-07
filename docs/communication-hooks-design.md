# Communication Hooks Design - Slack & Plane Integration

## Overview

This document specifies a hook-based communication system that integrates Slack and Plane directly into Claude Flow workflows without requiring MCP servers. The system uses native APIs via hooks to provide automated status updates, issue tracking, and team communication.

## Architecture

```
Claude Flow Hooks
├── pre-task         → Create Plane issue + Post Slack start message
├── post-edit        → Update Plane progress + Post Slack update
├── post-task        → Mark Plane done + Post Slack completion
├── on-error         → Add Plane blocker + Post Slack alert
└── session-end      → Session summary to both platforms
```

## 1. Slack Hook System

### 1.1 Hook Integration Points

#### Task Start Hook (`pre-task`)
```bash
# .claude-flow/hooks/pre-task.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/slack-api.sh"

TASK_DESC="$1"
CHANNEL="${2:-synapse-status}"

# Load message template
TEMPLATE=$(cat "$(dirname "$0")/templates/slack/task-start.json")

# Substitute variables
MESSAGE=$(echo "$TEMPLATE" |
  sed "s/{{TASK_DESC}}/$TASK_DESC/g" |
  sed "s/{{TIMESTAMP}}/$(date -u +%Y-%m-%dT%H:%M:%SZ)/g" |
  sed "s/{{USER}}/$USER/g")

# Post to Slack
slack_post_message "$CHANNEL" "$MESSAGE"
```

#### Progress Update Hook (`post-edit`)
```bash
# .claude-flow/hooks/post-edit.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/slack-api.sh"

FILE_PATH="$1"
CHANGE_DESC="$2"
CHANNEL="${3:-synapse-progress}"

# Determine channel based on file path
case "$FILE_PATH" in
  src/cortex/*) CHANNEL="synapse-backend" ;;
  src/neural-processor/*) CHANNEL="synapse-neural" ;;
  tests/*) CHANNEL="synapse-testing" ;;
esac

TEMPLATE=$(cat "$(dirname "$0")/templates/slack/progress-update.json")
MESSAGE=$(echo "$TEMPLATE" |
  sed "s|{{FILE_PATH}}|$FILE_PATH|g" |
  sed "s/{{CHANGE_DESC}}/$CHANGE_DESC/g")

slack_post_message "$CHANNEL" "$MESSAGE"
```

#### Task Completion Hook (`post-task`)
```bash
# .claude-flow/hooks/post-task.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/slack-api.sh"

TASK_ID="$1"
SUMMARY="$2"
CHANNEL="${3:-synapse-wins}"

TEMPLATE=$(cat "$(dirname "$0")/templates/slack/task-complete.json")
MESSAGE=$(echo "$TEMPLATE" |
  sed "s/{{TASK_ID}}/$TASK_ID/g" |
  sed "s/{{SUMMARY}}/$SUMMARY/g" |
  sed "s/{{TIMESTAMP}}/$(date -u +%Y-%m-%dT%H:%M:%SZ)/g")

slack_post_message "$CHANNEL" "$MESSAGE"
```

#### Blocker Alert Hook (`on-error`)
```bash
# .claude-flow/hooks/on-error.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/slack-api.sh"

ERROR_DESC="$1"
TASK_ID="$2"
CHANNEL="synapse-alerts"

TEMPLATE=$(cat "$(dirname "$0")/templates/slack/blocker-alert.json")
MESSAGE=$(echo "$TEMPLATE" |
  sed "s/{{ERROR_DESC}}/$ERROR_DESC/g" |
  sed "s/{{TASK_ID}}/$TASK_ID/g" |
  sed "s/{{TIMESTAMP}}/$(date -u +%Y-%m-%dT%H:%M:%SZ)/g")

# Use urgent styling
slack_post_message "$CHANNEL" "$MESSAGE" "danger"
```

### 1.2 Slack API Library

```bash
# .claude-flow/hooks/lib/slack-api.sh
#!/bin/bash

# Post message to Slack channel
slack_post_message() {
  local channel="$1"
  local message="$2"
  local style="${3:-primary}"

  curl -X POST "https://slack.com/api/chat.postMessage" \
    -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"channel\": \"#$channel\",
      \"blocks\": $message
    }"
}

# Update existing message
slack_update_message() {
  local channel="$1"
  local ts="$2"
  local message="$3"

  curl -X POST "https://slack.com/api/chat.update" \
    -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"channel\": \"#$channel\",
      \"ts\": \"$ts\",
      \"blocks\": $message
    }"
}

# Create progress tracker
slack_create_progress_tracker() {
  local channel="$1"
  local title="$2"
  local total_steps="${3:-5}"

  local template=$(cat "$(dirname "$0")/../templates/slack/progress-tracker.json")
  local message=$(echo "$template" |
    sed "s/{{TITLE}}/$title/g" |
    sed "s/{{TOTAL_STEPS}}/$total_steps/g" |
    sed "s/{{CURRENT_STEP}}/0/g")

  slack_post_message "$channel" "$message"
}

# Update progress tracker
slack_update_progress() {
  local channel="$1"
  local ts="$2"
  local current_step="$3"
  local total_steps="$4"
  local status_text="$5"

  local percentage=$((current_step * 100 / total_steps))
  local template=$(cat "$(dirname "$0")/../templates/slack/progress-tracker.json")
  local message=$(echo "$template" |
    sed "s/{{CURRENT_STEP}}/$current_step/g" |
    sed "s/{{TOTAL_STEPS}}/$total_steps/g" |
    sed "s/{{PERCENTAGE}}/$percentage/g" |
    sed "s/{{STATUS_TEXT}}/$status_text/g")

  slack_update_message "$channel" "$ts" "$message"
}

# Post interactive message
slack_post_interactive() {
  local channel="$1"
  local title="$2"
  local fields="$3"  # JSON array of fields
  local style="${4:-primary}"

  curl -X POST "https://slack.com/api/chat.postMessage" \
    -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"channel\": \"#$channel\",
      \"blocks\": [
        {
          \"type\": \"header\",
          \"text\": {
            \"type\": \"plain_text\",
            \"text\": \"$title\"
          }
        },
        {
          \"type\": \"section\",
          \"fields\": $fields
        }
      ]
    }"
}
```

### 1.3 Slack Message Templates

#### Task Start Template
```json
# .claude-flow/hooks/templates/slack/task-start.json
[
  {
    "type": "header",
    "text": {
      "type": "plain_text",
      "text": "🚀 Starting Task"
    }
  },
  {
    "type": "section",
    "fields": [
      {
        "type": "mrkdwn",
        "text": "*Task:*\n{{TASK_DESC}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Started:*\n{{TIMESTAMP}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Developer:*\n{{USER}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Status:*\n🟡 In Progress"
      }
    ]
  },
  {
    "type": "context",
    "elements": [
      {
        "type": "mrkdwn",
        "text": "Updates will be posted as work progresses"
      }
    ]
  }
]
```

#### Progress Update Template
```json
# .claude-flow/hooks/templates/slack/progress-update.json
[
  {
    "type": "section",
    "fields": [
      {
        "type": "mrkdwn",
        "text": "*File:*\n`{{FILE_PATH}}`"
      },
      {
        "type": "mrkdwn",
        "text": "*Change:*\n{{CHANGE_DESC}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Time:*\n{{TIMESTAMP}}"
      }
    ]
  }
]
```

#### Task Complete Template
```json
# .claude-flow/hooks/templates/slack/task-complete.json
[
  {
    "type": "header",
    "text": {
      "type": "plain_text",
      "text": "✅ Task Completed!"
    }
  },
  {
    "type": "section",
    "fields": [
      {
        "type": "mrkdwn",
        "text": "*Task ID:*\n{{TASK_ID}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Completed:*\n{{TIMESTAMP}}"
      }
    ]
  },
  {
    "type": "section",
    "text": {
      "type": "mrkdwn",
      "text": "*Summary:*\n{{SUMMARY}}"
    }
  },
  {
    "type": "context",
    "elements": [
      {
        "type": "mrkdwn",
        "text": "🎉 Great work! Moving to next task..."
      }
    ]
  }
]
```

#### Blocker Alert Template
```json
# .claude-flow/hooks/templates/slack/blocker-alert.json
[
  {
    "type": "header",
    "text": {
      "type": "plain_text",
      "text": "🚨 BLOCKER ALERT"
    }
  },
  {
    "type": "section",
    "fields": [
      {
        "type": "mrkdwn",
        "text": "*Task ID:*\n{{TASK_ID}}"
      },
      {
        "type": "mrkdwn",
        "text": "*Time:*\n{{TIMESTAMP}}"
      }
    ]
  },
  {
    "type": "section",
    "text": {
      "type": "mrkdwn",
      "text": "*Error:*\n```{{ERROR_DESC}}```"
    }
  },
  {
    "type": "context",
    "elements": [
      {
        "type": "mrkdwn",
        "text": "⚠️ Requires immediate attention"
      }
    ]
  }
]
```

#### Progress Tracker Template
```json
# .claude-flow/hooks/templates/slack/progress-tracker.json
[
  {
    "type": "header",
    "text": {
      "type": "plain_text",
      "text": "{{TITLE}}"
    }
  },
  {
    "type": "section",
    "text": {
      "type": "mrkdwn",
      "text": "Progress: {{CURRENT_STEP}}/{{TOTAL_STEPS}} ({{PERCENTAGE}}%)\n{{STATUS_TEXT}}"
    }
  },
  {
    "type": "context",
    "elements": [
      {
        "type": "mrkdwn",
        "text": "⏱️ Estimated completion: TBD"
      }
    ]
  }
]
```

### 1.4 Channel Routing Logic

```bash
# .claude-flow/hooks/lib/slack-router.sh
#!/bin/bash

# Determine appropriate Slack channel based on context
route_slack_channel() {
  local context="$1"
  local default_channel="$2"

  case "$context" in
    # File-based routing
    */src/cortex/*) echo "synapse-backend" ;;
    */src/neural-processor/*) echo "synapse-neural" ;;
    */tests/*) echo "synapse-testing" ;;
    */docs/*) echo "synapse-dev" ;;

    # Event-based routing
    task-start) echo "synapse-status" ;;
    task-progress) echo "synapse-progress" ;;
    task-complete) echo "synapse-wins" ;;
    blocker) echo "synapse-alerts" ;;

    # Component-based routing
    *database*) echo "synapse-database" ;;
    *api*) echo "synapse-backend" ;;
    *ui*|*frontend*) echo "synapse-frontend" ;;
    *monitoring*) echo "synapse-monitoring" ;;

    # Default
    *) echo "${default_channel:-synapse-dev}" ;;
  esac
}
```

## 2. Plane Hook System

### 2.1 Hook Integration Points

#### Issue Creation Hook (`pre-task`)
```bash
# .claude-flow/hooks/pre-task-plane.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/plane-api.sh"

TASK_DESC="$1"
TASK_TYPE="${2:-feature}"
PRIORITY="${3:-medium}"

# Load issue template
TEMPLATE=$(cat "$(dirname "$0")/templates/plane/issue-create.json")

# Substitute variables
ISSUE=$(echo "$TEMPLATE" |
  sed "s/{{TASK_DESC}}/$TASK_DESC/g" |
  sed "s/{{TASK_TYPE}}/$TASK_TYPE/g" |
  sed "s/{{PRIORITY}}/$PRIORITY/g")

# Create Plane issue
ISSUE_ID=$(plane_create_issue "$SYNAPSE_PROJECT_ID" "$ISSUE")

# Store issue ID for later hooks
echo "$ISSUE_ID" > ".claude-flow/hooks/.current-issue"
echo "Created Plane issue: $ISSUE_ID"
```

#### Issue Update Hook (`post-edit`)
```bash
# .claude-flow/hooks/post-edit-plane.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/plane-api.sh"

ISSUE_ID=$(cat ".claude-flow/hooks/.current-issue")
FILE_PATH="$1"
CHANGE_DESC="$2"

# Add comment to Plane issue
COMMENT="Updated \`$FILE_PATH\`: $CHANGE_DESC"
plane_add_comment "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "$COMMENT"

# Update issue state to in-progress if not already
plane_update_state "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "$PLANE_STATE_IN_PROGRESS"
```

#### Issue Completion Hook (`post-task`)
```bash
# .claude-flow/hooks/post-task-plane.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/plane-api.sh"

ISSUE_ID=$(cat ".claude-flow/hooks/.current-issue")
SUMMARY="$1"

# Update issue to done state
plane_update_state "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "$PLANE_STATE_DONE"

# Add completion comment
plane_add_comment "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "✅ Task completed: $SUMMARY"

# Clean up
rm ".claude-flow/hooks/.current-issue"
```

#### Blocker Hook (`on-error`)
```bash
# .claude-flow/hooks/on-error-plane.sh
#!/bin/bash
source "$(dirname "$0")/.env"
source "$(dirname "$0")/lib/plane-api.sh"

ISSUE_ID=$(cat ".claude-flow/hooks/.current-issue")
ERROR_DESC="$1"

# Add blocker label
plane_add_label "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "blocked"

# Update priority to urgent
plane_update_priority "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "urgent"

# Add blocker comment
plane_add_comment "$SYNAPSE_PROJECT_ID" "$ISSUE_ID" "🚨 BLOCKER: $ERROR_DESC"
```

### 2.2 Plane API Library

```bash
# .claude-flow/hooks/lib/plane-api.sh
#!/bin/bash

# Plane API base configuration
PLANE_API_BASE="http://192.168.86.60:8887/api/v1"

# Create Plane issue
plane_create_issue() {
  local project_id="$1"
  local issue_data="$2"

  response=$(curl -s -X POST \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "$issue_data")

  echo "$response" | jq -r '.id'
}

# Update issue state
plane_update_state() {
  local project_id="$1"
  local issue_id="$2"
  local state_id="$3"

  curl -s -X PATCH \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"state\": \"$state_id\"}"
}

# Add comment to issue
plane_add_comment() {
  local project_id="$1"
  local issue_id="$2"
  local comment="$3"

  curl -s -X POST \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/comments/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"comment_html\": \"<p>$comment</p>\"}"
}

# Add label to issue
plane_add_label() {
  local project_id="$1"
  local issue_id="$2"
  local label="$3"

  # Get label ID
  label_id=$(plane_get_label_id "$project_id" "$label")

  # Get current labels
  current_labels=$(plane_get_issue "$project_id" "$issue_id" | jq -r '.labels[]')

  # Add new label
  new_labels="$current_labels,$label_id"

  curl -s -X PATCH \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"labels\": [${new_labels}]}"
}

# Update issue priority
plane_update_priority() {
  local project_id="$1"
  local issue_id="$2"
  local priority="$3"

  curl -s -X PATCH \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"priority\": \"$priority\"}"
}

# Get issue details
plane_get_issue() {
  local project_id="$1"
  local issue_id="$2"

  curl -s -X GET \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN"
}

# Get label ID by name
plane_get_label_id() {
  local project_id="$1"
  local label_name="$2"

  curl -s -X GET \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/labels/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" |
    jq -r ".[] | select(.name == \"$label_name\") | .id"
}

# Get issue readable identifier (SYNAP-XXX)
plane_get_issue_identifier() {
  local project_id="$1"
  local issue_id="$2"

  curl -s -X GET \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" |
    jq -r '.project_identifier + "-" + (.sequence_id | tostring)'
}
```

### 2.3 Plane Issue Templates

#### Issue Creation Template
```json
# .claude-flow/hooks/templates/plane/issue-create.json
{
  "name": "{{TASK_DESC}}",
  "description_html": "<p>Automated task from Claude Flow</p><p><strong>Description:</strong> {{TASK_DESC}}</p>",
  "priority": "{{PRIORITY}}",
  "state": "{{STATE_TODO}}",
  "type_id": "{{TYPE_ID}}",
  "labels": []
}
```

#### Issue Update Template
```json
# .claude-flow/hooks/templates/plane/issue-update.json
{
  "state": "{{STATE_ID}}",
  "priority": "{{PRIORITY}}"
}
```

### 2.4 State Management

```bash
# .claude-flow/hooks/lib/plane-states.sh
#!/bin/bash

# Synapse project states
export PLANE_STATE_BACKLOG="2f308bb8-fc43-4168-bff9-d38219daf32d"
export PLANE_STATE_TODO="dd91e085-8213-4161-a92d-66bb034d40ac"
export PLANE_STATE_IN_PROGRESS="92c30329-b6d5-4007-ae06-4d34b83a51fb"
export PLANE_STATE_DONE="718f1edf-a65f-4125-a7fe-322a7b38ec54"

# Get state ID by name
plane_get_state_id() {
  local state_name="$1"

  case "$state_name" in
    backlog) echo "$PLANE_STATE_BACKLOG" ;;
    todo) echo "$PLANE_STATE_TODO" ;;
    in-progress|in_progress) echo "$PLANE_STATE_IN_PROGRESS" ;;
    done) echo "$PLANE_STATE_DONE" ;;
    *) echo "$PLANE_STATE_TODO" ;;
  esac
}
```

### 2.5 Label Automation

```bash
# .claude-flow/hooks/lib/plane-labels.sh
#!/bin/bash

# Auto-assign labels based on context
plane_auto_label() {
  local project_id="$1"
  local issue_id="$2"
  local context="$3"

  labels=()

  case "$context" in
    */src/cortex/*) labels+=("backend") ;;
    */src/neural-processor/*) labels+=("neural-processing") ;;
    */tests/*) labels+=("testing") ;;
    *database*) labels+=("database") ;;
    *api*) labels+=("backend") ;;
    *integration*) labels+=("integration") ;;
  esac

  for label in "${labels[@]}"; do
    plane_add_label "$project_id" "$issue_id" "$label"
  done
}
```

## 3. Unified Hook Orchestration

### 3.1 Master Hook Dispatcher

```bash
# .claude-flow/hooks/dispatcher.sh
#!/bin/bash
set -e

HOOK_TYPE="$1"
shift  # Remove first arg, remaining args passed to hooks

HOOKS_DIR="$(dirname "$0")"
source "$HOOKS_DIR/.env"

# Execute Slack hook
if [ -f "$HOOKS_DIR/${HOOK_TYPE}.sh" ]; then
  "$HOOKS_DIR/${HOOK_TYPE}.sh" "$@"
fi

# Execute Plane hook
if [ -f "$HOOKS_DIR/${HOOK_TYPE}-plane.sh" ]; then
  "$HOOKS_DIR/${HOOK_TYPE}-plane.sh" "$@"
fi

# Execute custom hooks
if [ -d "$HOOKS_DIR/${HOOK_TYPE}.d" ]; then
  for hook in "$HOOKS_DIR/${HOOK_TYPE}.d"/*.sh; do
    [ -f "$hook" ] && "$hook" "$@"
  done
fi
```

### 3.2 Hook Configuration

```bash
# .claude-flow/hooks/.env.example
# Slack Configuration
SLACK_BOT_TOKEN="xoxb-your-token-here"
SLACK_WORKSPACE_ID="T1234567890"

# Plane Configuration
PLANE_API_TOKEN="your-plane-api-token"
PLANE_WORKSPACE_ID="your-workspace-id"
SYNAPSE_PROJECT_ID="67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13"

# Default channels
DEFAULT_SLACK_CHANNEL="synapse-dev"
DEFAULT_ALERT_CHANNEL="synapse-alerts"

# User info
USER="claude-code"
TEAM="synapse-team"
```

### 3.3 Hook Installation

```bash
# .claude-flow/hooks/install.sh
#!/bin/bash
set -e

HOOKS_DIR="$(dirname "$0")"

echo "Installing Communication Hooks..."

# Create directory structure
mkdir -p "$HOOKS_DIR"/{lib,templates/{slack,plane}}

# Copy environment template
if [ ! -f "$HOOKS_DIR/.env" ]; then
  cp "$HOOKS_DIR/.env.example" "$HOOKS_DIR/.env"
  echo "⚠️  Please configure .env with your API tokens"
fi

# Make hooks executable
chmod +x "$HOOKS_DIR"/*.sh
chmod +x "$HOOKS_DIR"/lib/*.sh

# Register hooks with Claude Flow
npx claude-flow hooks register pre-task "$HOOKS_DIR/dispatcher.sh pre-task"
npx claude-flow hooks register post-edit "$HOOKS_DIR/dispatcher.sh post-edit"
npx claude-flow hooks register post-task "$HOOKS_DIR/dispatcher.sh post-task"
npx claude-flow hooks register on-error "$HOOKS_DIR/dispatcher.sh on-error"
npx claude-flow hooks register session-end "$HOOKS_DIR/dispatcher.sh session-end"

echo "✅ Communication hooks installed successfully"
echo "📝 Next steps:"
echo "   1. Configure .claude-flow/hooks/.env with API tokens"
echo "   2. Test hooks: npx claude-flow hooks test pre-task"
echo "   3. Start using: hooks will auto-trigger on workflow events"
```

## 4. Testing & Debugging

### 4.1 Hook Testing Script

```bash
# .claude-flow/hooks/test.sh
#!/bin/bash
set -e

HOOKS_DIR="$(dirname "$0")"
source "$HOOKS_DIR/.env"

echo "🧪 Testing Communication Hooks..."

# Test Slack connectivity
echo -n "Testing Slack API... "
response=$(curl -s -X POST "https://slack.com/api/auth.test" \
  -H "Authorization: Bearer $SLACK_BOT_TOKEN")
if echo "$response" | jq -e '.ok' > /dev/null; then
  echo "✅"
else
  echo "❌"
  echo "$response" | jq '.error'
  exit 1
fi

# Test Plane connectivity
echo -n "Testing Plane API... "
response=$(curl -s -X GET \
  "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$SYNAPSE_PROJECT_ID/" \
  -H "Authorization: Bearer $PLANE_API_TOKEN")
if echo "$response" | jq -e '.id' > /dev/null; then
  echo "✅"
else
  echo "❌"
  echo "$response"
  exit 1
fi

# Test hook execution
echo "Testing hook execution..."
"$HOOKS_DIR/dispatcher.sh" pre-task "Test task" "test"
echo "✅ Pre-task hook executed"

"$HOOKS_DIR/dispatcher.sh" post-edit "test.js" "Test change"
echo "✅ Post-edit hook executed"

"$HOOKS_DIR/dispatcher.sh" post-task "TEST-123" "Test completion"
echo "✅ Post-task hook executed"

echo "🎉 All tests passed!"
```

### 4.2 Debug Mode

```bash
# Enable debug mode
export DEBUG_HOOKS=1

# Hooks will log to .claude-flow/hooks/debug.log
if [ "$DEBUG_HOOKS" = "1" ]; then
  exec 2>>"$HOOKS_DIR/debug.log"
  set -x
fi
```

## 5. Usage Examples

### 5.1 Automatic Workflow

```bash
# Start task (automatically creates Plane issue + Slack message)
npx claude-flow hooks trigger pre-task "Implement neural decay optimization"

# Edit files (automatically updates Plane + posts to Slack)
# (Triggered automatically by Claude Flow on file changes)

# Complete task (automatically marks done + posts celebration)
npx claude-flow hooks trigger post-task "SYNAP-123" "Implemented decay with 15% improvement"
```

### 5.2 Manual Integration

```bash
# Create issue manually
source .claude-flow/hooks/lib/plane-api.sh
ISSUE_ID=$(plane_create_issue "$SYNAPSE_PROJECT_ID" "$(cat issue.json)")

# Post to Slack manually
source .claude-flow/hooks/lib/slack-api.sh
slack_post_message "synapse-dev" "$(cat message.json)"
```

### 5.3 Claude Code Integration

In Claude Code, hooks are automatically triggered during workflows:

```javascript
// pre-task hook fires when task starts
Task("Backend Developer", "Implement feature X", "backend-dev")

// post-edit hook fires on every file change
Write("src/feature.js", code)

// post-task hook fires when agent completes
// (Automatically detected by Claude Flow)
```

## 6. Advanced Features

### 6.1 Progress Tracking

```bash
# Create progress tracker in Slack
slack_create_progress_tracker "synapse-progress" "Feature Implementation" 5

# Update progress throughout workflow
slack_update_progress "synapse-progress" "$message_ts" 2 5 "Completed backend API"
```

### 6.2 Dependency Tracking

```bash
# Link Plane issues with dependencies
plane_add_dependency() {
  local project_id="$1"
  local issue_id="$2"
  local depends_on="$3"

  curl -s -X POST \
    "$PLANE_API_BASE/workspaces/$PLANE_WORKSPACE_ID/projects/$project_id/issues/$issue_id/dependencies/" \
    -H "Authorization: Bearer $PLANE_API_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"related_issue\": \"$depends_on\", \"relation_type\": \"depends_on\"}"
}
```

### 6.3 Team Notifications

```bash
# Mention team members in Slack
slack_mention_team() {
  local channel="$1"
  local message="$2"
  local team="${3:-synapse-team}"

  slack_post_message "$channel" "<!subteam^$team> $message"
}
```

## 7. Migration Path

### From MCP to Hooks

**Before (MCP-based):**
```javascript
Task("Slack Agent", "Post updates using MCP tools", "general-purpose")
Task("Plane PM", "Manage issues using MCP tools", "planner")
```

**After (Hook-based):**
```javascript
// No separate agents needed - hooks handle automatically!
Task("Backend Developer", "Implement feature", "backend-dev")
// pre-task hook: Creates Plane issue + posts to Slack
// post-edit hook: Updates on every change
// post-task hook: Marks done + celebrates
```

### Benefits
1. **No MCP dependency** - Direct API integration
2. **Automatic execution** - No need to spawn communication agents
3. **Lightweight** - Simple bash scripts instead of MCP servers
4. **Customizable** - Easy to modify templates and routing
5. **Transparent** - All communication logic in plain bash
6. **Portable** - Works with any Claude Flow installation

## 8. Maintenance

### 8.1 Updating Templates

Templates can be updated without changing hook scripts:

```bash
# Update Slack message format
vim .claude-flow/hooks/templates/slack/task-start.json

# Changes take effect immediately on next hook execution
```

### 8.2 Adding Custom Hooks

```bash
# Create custom hook directory
mkdir -p .claude-flow/hooks/post-task.d

# Add custom script
cat > .claude-flow/hooks/post-task.d/notify-stakeholders.sh << 'EOF'
#!/bin/bash
# Custom notification logic
source "$(dirname "$0")/../.env"
# ... custom code ...
EOF

chmod +x .claude-flow/hooks/post-task.d/notify-stakeholders.sh
```

### 8.3 Monitoring

```bash
# View hook execution logs
tail -f .claude-flow/hooks/debug.log

# Check recent Slack posts
source .claude-flow/hooks/lib/slack-api.sh
slack_get_channel_history "synapse-status" 10

# Check recent Plane updates
source .claude-flow/hooks/lib/plane-api.sh
plane_get_issue_comments "$SYNAPSE_PROJECT_ID" "$ISSUE_ID"
```

## 9. Security Considerations

1. **Token Storage**: Store API tokens in `.env`, never commit to git
2. **Token Rotation**: Regularly rotate Slack and Plane tokens
3. **Permissions**: Use least-privilege tokens (bot tokens for Slack, API tokens for Plane)
4. **Audit Logging**: Enable logging for all API calls
5. **Rate Limiting**: Implement backoff for API failures

## 10. Performance Optimization

1. **Async Execution**: Hooks run in background, don't block workflow
2. **Caching**: Cache channel IDs, label IDs, state IDs
3. **Batching**: Batch multiple updates into single API calls
4. **Conditional Execution**: Skip hooks based on file patterns or context
5. **Parallel Execution**: Run Slack and Plane hooks concurrently

---

## Summary

This hook-based communication system provides a lightweight, maintainable alternative to MCP-based Slack and Plane integration. It leverages Claude Flow's native hook system to automatically handle project management and team communication without requiring separate agent spawning or MCP server dependencies.

**Key Advantages:**
- ✅ No MCP dependency
- ✅ Automatic execution via hooks
- ✅ Simple bash-based implementation
- ✅ Easy to customize and extend
- ✅ Transparent operation
- ✅ Portable across environments

**Next Steps:**
1. Install hooks: `.claude-flow/hooks/install.sh`
2. Configure credentials: `.claude-flow/hooks/.env`
3. Test connectivity: `.claude-flow/hooks/test.sh`
4. Start using: Hooks auto-trigger on workflow events
