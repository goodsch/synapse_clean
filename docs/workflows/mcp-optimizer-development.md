# MCP Optimizer Development Guide

## Architecture Overview

The MCP Optimization System consists of five interconnected components:

```
┌─────────────────────────────────────────────────────────────┐
│                    Meta-Orchestrator                         │
│                  (meta-orchestrator.sh)                      │
│  - Entry point and command dispatcher                        │
│  - History and statistics tracking                           │
│  - Interactive mode                                          │
└────────────────┬────────────────────────────────────────────┘
                 │
        ┌────────┴────────┐
        │                 │
        ▼                 ▼
┌──────────────┐  ┌──────────────────┐
│ Task Analyzer│  │ Next Step        │
│ (Synapse)    │  │ Selector         │
│              │  │                  │
│ - Keyword    │  │ - Project state  │
│   matching   │  │   analysis       │
│ - MCP        │  │ - Priority       │
│   selection  │  │   scoring        │
│ - Token calc │  │ - Task selection │
└──────┬───────┘  └────────┬─────────┘
       │                   │
       └───────┬───────────┘
               │
               ▼
     ┌─────────────────┐
     │ Session Launcher│
     │                 │
     │ - MCP config    │
     │ - tmux session  │
     │ - Context setup │
     └────────┬────────┘
              │
              ▼
     ┌─────────────────┐
     │ Meta Connector  │
     │                 │
     │ - Task load     │
     │ - Dev plan      │
     │ - Agent spawn   │
     └─────────────────┘
```

## Component Details

### 1. Meta-Orchestrator (`meta-orchestrator.sh`)

**Purpose**: Main entry point for all MCP optimization operations.

**Responsibilities**:
- Command routing (analyze, launch, quick, history, stats)
- Interactive mode for user prompts
- Logging analysis history
- Generating usage statistics

**Key Functions**:

```bash
analyze_command() {
    # Routes to task-analyzer.sh with arguments
    "$SCRIPT_DIR/task-analyzer.sh" "$@"
}

launch_command() {
    # Routes to launch-optimized-session.sh
    "$SCRIPT_DIR/launch-optimized-session.sh" "$@"
}

quick_command() {
    # Combined analyze + launch workflow
    # 1. Analyze task
    # 2. Wait 3 seconds
    # 3. Launch optimized session
}

history_command() {
    # Parse analysis-history.log
    # Display recent analyses with timestamp, task, MCPs
}

stats_command() {
    # Aggregate MCP usage from history
    # Count frequency of each MCP
    # Display usage patterns
}
```

**Adding New Commands**:

```bash
# 1. Add function
my_new_command() {
    local arg1="$1"
    local arg2="$2"

    # Implementation
    echo "Executing new command with $arg1, $arg2"
}

# 2. Add case to main dispatcher
main() {
    case "$command" in
        # ... existing cases ...
        my-command)
            shift
            my_new_command "$@"
            ;;
    esac
}

# 3. Update help text
show_help() {
    cat <<EOF
COMMANDS:
    # ... existing commands ...
    my-command <arg1> <arg2>    Description of new command
EOF
}
```

### 2. Task Analyzer (`synapse-task-analyzer.sh`)

**Purpose**: Analyze task description and recommend optimal MCP configuration.

**Algorithm**:

```
Input: Task description string
↓
1. Convert to lowercase for case-insensitive matching
↓
2. For each MCP:
   - Check if task matches any capability keywords
   - If match found:
     * Add MCP to recommended list
     * Add token cost to total
     * Add reasoning to report
↓
3. Always include context7 (minimal overhead)
↓
4. Generate analysis report with:
   - Recommended MCPs
   - Token budget calculation
   - Savings vs. full MCP load
   - Configuration commands
   - Launch commands
↓
Output: Analysis report file (.md)
```

**MCP Knowledge Base**:

```bash
# Define in script header
declare -A MCP_CAPABILITIES=(
    ["serena"]="code,neural,pathway,cognee,relationship,decay,symbol,method,class,refactor,navigate"
    ["sequential-thinking"]="algorithm,complex,reasoning,analyze,design,architecture,optimize,calculate"
    ["plane"]="plane,synap,epic,cycle,sprint,module,roadmap"
    ["slack-block-mcp"]="slack,notification,alert,channel,communicate"
    ["playwright"]="playwright,browser,neurogarden,readest,web,visual,screenshot,frontend.*test,ui.*test"
)

declare -A MCP_TOKEN_COST=(
    ["serena"]=8500
    ["sequential-thinking"]=3200
    ["plane"]=34782
    ["slack-block-mcp"]=23145
    ["playwright"]=13666
    ["context7"]=1709
)
```

**Keyword Matching Logic**:

```bash
# Current implementation (basic)
if echo "$task_lower" | grep -qE "neural|pathway|cognee"; then
    recommended_mcps+=("serena")
    total_tokens=$((total_tokens + 8500))
    reasoning+=("  ✓ serena: Neural processing detected")
fi

# Advanced implementation (weighted scoring)
calculate_mcp_relevance() {
    local task="$1"
    local mcp="$2"
    local score=0

    # Get keywords for this MCP
    local keywords="${MCP_CAPABILITIES[$mcp]}"

    # Count matches
    IFS=',' read -ra KEYWORDS <<< "$keywords"
    for keyword in "${KEYWORDS[@]}"; do
        keyword=$(echo "$keyword" | xargs)

        # Basic match: +10 points
        if echo "$task" | grep -qiE "$keyword"; then
            score=$((score + 10))
        fi

        # Word boundary match: +5 bonus
        if echo "$task" | grep -qiw "$keyword"; then
            score=$((score + 5))
        fi

        # Multiple occurrences: +2 per occurrence
        local occurrences=$(echo "$task" | grep -oiE "$keyword" | wc -l)
        score=$((score + (occurrences - 1) * 2))
    done

    echo "$score"
}

# Use scoring to rank MCPs
recommend_mcps_scored() {
    local task="$1"
    declare -A mcp_scores

    for mcp in "${!MCP_CAPABILITIES[@]}"; do
        mcp_scores[$mcp]=$(calculate_mcp_relevance "$task" "$mcp")
    done

    # Recommend MCPs with score > threshold (e.g., 10)
    for mcp in "${!mcp_scores[@]}"; do
        if [ ${mcp_scores[$mcp]} -gt 10 ]; then
            recommended_mcps+=("$mcp")
        fi
    done
}
```

**Adding New MCP**:

```bash
# 1. Add to capabilities map
MCP_CAPABILITIES["new-mcp"]="keyword1,keyword2,keyword3"

# 2. Add token cost
MCP_TOKEN_COST["new-mcp"]=12345

# 3. Add matching logic
if echo "$task_lower" | grep -qE "keyword1|keyword2|keyword3"; then
    recommended_mcps+=("new-mcp")
    total_tokens=$((total_tokens + 12345))
    reasoning+=("  ✓ new-mcp: Reason for recommendation")
fi

# 4. Add description to report generation
case $mcp in
    # ... existing cases ...
    new-mcp) echo "- **new-mcp** (12,345 tokens) - Description" >> "$task_file" ;;
esac
```

### 3. Next Step Selector (`next-step-selector.sh`)

**Purpose**: Automatically identify highest-priority task from project state.

**Data Sources**:

1. **Git Analysis**:
   - Current branch name
   - Modified files count
   - Untracked files count
   - Recent commits
   - Changed files in last commit

2. **Code Analysis**:
   - TODO/FIXME/XXX markers
   - File patterns (neural vs. frontend vs. backend)

3. **Project Management** (optional):
   - Plane issues (if MCP enabled)
   - TaskMaster tasks (if configured)

4. **Context Files**:
   - `.claude-meta/current-task.json`
   - Recent analysis history
   - Session logs

**Priority Scoring Algorithm**:

```bash
# Base scores by domain
score_neural = TODO_count + (neural_work_detected * 10)
score_frontend = untracked_files + (frontend_work_detected * 10)
score_backend = modified_files + (backend_work_detected * 10)
score_testing = TODO_count / 2

# Plane issue scoring (if available)
plane_in_progress_issue: +80 points
plane_high_priority: +60 points
plane_medium_priority: +40 points
plane_low_priority: +20 points

# TaskMaster scoring (if available)
taskmaster_current_task: +70 points
taskmaster_high_priority: +50 points

# Git branch scoring
branch_name_match_domain: +50 points

# Recent activity bonus
recent_work_in_domain: +40 points

# Select highest scoring task
```

**Example Scoring**:

```
Project State:
- Branch: feature/neural-decay-optimization
- Modified files: 3 (all in neural processor)
- TODO markers: 12
- Plane in-progress issue: "Fix neural decay calculation"
- Recent work: Neural processing (2 sessions)

Scoring:
  Neural Processing:
    - TODO count: 12 points
    - Neural work detected: 10 points
    - Branch name match: 50 points
    - Recent activity: 40 points
    - Plane in-progress: 80 points
    Total: 192 points ← HIGHEST

  Backend API:
    - Modified files: 3 points
    - Backend work detected: 0 points
    Total: 3 points

  Frontend UI:
    - Untracked files: 0 points
    Total: 0 points

Selection: "Continue neural processing pipeline work" (neural domain)
```

**Customizing Scoring**:

```bash
# Add new scoring factor
local score_custom=0

# Custom logic
if [ -f "$PROJECT_ROOT/.custom-priority" ]; then
    local custom_priority=$(cat "$PROJECT_ROOT/.custom-priority")

    if [ "$custom_priority" = "neural" ]; then
        score_neural=$((score_neural + 100))
    fi
fi

# Adjust weights
score_neural=$((TODO_count * 2 + neural_work * 20))  # Double TODO weight, 2x neural work
```

### 4. Session Launcher (`launch-optimized-session.sh`)

**Purpose**: Configure MCPs and launch optimized Claude Code session in tmux.

**Workflow**:

```
Input: Analysis file path
↓
1. Parse analysis file for MCP recommendations
   - Extract "claude mcp disable" line
   - Extract "claude mcp enable" lines
↓
2. Configure MCPs
   - Disable all heavy MCPs first
   - Enable only recommended MCPs
↓
3. Create tmux session
   - Generate unique session name
   - Set working directory
↓
4. Run meta-connector in session
   - Load task context
   - Display development plan
   - Start Claude Code
↓
5. Attach to session
```

**tmux Integration**:

```bash
# Session naming
session_name="claude-$(date '+%Y%m%d_%H%M%S')"

# Create detached session
tmux new-session -d -s "$session_name" -c "$project_dir"

# Send commands to session
tmux send-keys -t "$session_name" "cat $analysis_file" C-m
tmux send-keys -t "$session_name" "$PROJECT_ROOT/.claude-meta/scripts/meta-connector.sh" C-m

# Attach to session
tmux attach-session -t "$session_name"

# User can detach with: Ctrl+B then D
# User can reattach with: tmux attach -t <session_name>
```

**Non-tmux Fallback**:

```bash
if ! command -v tmux &> /dev/null; then
    echo "⚠️  tmux not found. Launching Claude Code directly..."
    cd "$project_dir"
    exec claude
fi
```

**Custom Launch Actions**:

```bash
# Add hooks before/after Claude launch
pre_launch_hook() {
    local analysis_file="$1"

    # Log session start
    echo "$(date '+%Y-%m-%d %H:%M:%S') | Session started | $analysis_file" >> "$LOG_DIR/session-history.log"

    # Notify via hooks (if available)
    if [ -f "$HOME/.claude-meta/hooks/communication-hooks.sh" ]; then
        "$HOME/.claude-meta/hooks/communication-hooks.sh" slack-post status \
            "🤖 Claude Code session started\nAnalysis: $analysis_file" \
            "#36a64f"
    fi
}

post_launch_hook() {
    # Generate session summary
    # Update Plane issue
    # Send completion notification
}
```

### 5. Meta Connector (`meta-connector.sh`)

**Purpose**: Bootstrap optimized session with task context and development plan.

**Responsibilities**:
1. Load task details from current-task.json
2. Display task context (title, description, dependencies)
3. Generate development plan with suggested next steps
4. Optionally spawn agents with full context

**Implementation**:

```bash
#!/bin/bash
# Meta Connector - Session Bootstrap Script

set -euo pipefail

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"
TASK_FILE="$PROJECT_ROOT/.claude-meta/current-task.json"

# Load task details
if [ ! -f "$TASK_FILE" ]; then
    echo "⚠️  No current task file found"
    echo "Run: ./.claude-meta/scripts/next-step-selector.sh"
    exit 0
fi

# Parse task JSON
task_id=$(jq -r '.task_id // "N/A"' "$TASK_FILE")
task_title=$(jq -r '.title // "N/A"' "$TASK_FILE")
task_description=$(jq -r '.description // ""' "$TASK_FILE")
task_priority=$(jq -r '.priority // "medium"' "$TASK_FILE")
task_source=$(jq -r '.source // "manual"' "$TASK_FILE")

# Display task context
cat <<EOF

╔════════════════════════════════════════════════════════════╗
║           CLAUDE CODE - OPTIMIZED SESSION                  ║
╚════════════════════════════════════════════════════════════╝

📋 Task: $task_id - $task_title
📌 Priority: $task_priority
📍 Source: $task_source

$task_description

────────────────────────────────────────────────────────────

🎯 Development Plan:

EOF

# Parse next steps
jq -r '.next_steps[]? // empty' "$TASK_FILE" | while read -r step; do
    echo "  • $step"
done

cat <<EOF

────────────────────────────────────────────────────────────

💡 Ready to start development!

Use /meta-connect in Claude Code to receive full context and agent recommendations.

EOF

# Auto-start Claude Code
echo "Starting Claude Code in 3 seconds... (Ctrl+C to cancel)"
sleep 3
claude
```

## File Structure

```
$HOME/.claude-meta/
├── scripts/
│   ├── meta-orchestrator.sh         # Main entry point
│   ├── task-analyzer.sh             # Generic task analyzer
│   ├── synapse-task-analyzer.sh     # Synapse-specific analyzer
│   ├── next-step-selector.sh        # Auto task selection
│   ├── launch-optimized-session.sh  # Session launcher
│   └── meta-connector.sh            # Session bootstrap
├── config/
│   └── mcp-knowledge-base.json      # (Optional) JSON config
├── logs/
│   ├── analysis-history.log         # All analyses
│   ├── synapse-analysis-history.log # Synapse analyses
│   └── session-history.log          # Session launches
├── task-analysis/
│   ├── task_20251002_183000.md      # Analysis reports
│   └── synapse_task_20251002_183000.md
├── state/
│   ├── next-step.json               # Selected next task
│   └── project-state.json           # Project analysis
└── hooks/
    ├── communication-hooks.sh       # Slack/Plane integration
    └── config.env                   # Webhook/API credentials
```

## Testing Framework

### Unit Tests

```bash
#!/bin/bash
# test-task-analyzer.sh

test_neural_processing() {
    local result=$(bash task-analyzer.sh "Fix neural decay calculation")

    if echo "$result" | grep -q "serena"; then
        echo "✅ Neural processing detection: PASS"
    else
        echo "❌ Neural processing detection: FAIL"
        return 1
    fi
}

test_frontend_testing() {
    local result=$(bash task-analyzer.sh "Test NeuroGarden UI with Playwright")

    if echo "$result" | grep -q "playwright"; then
        echo "✅ Frontend testing detection: PASS"
    else
        echo "❌ Frontend testing detection: FAIL"
        return 1
    fi
}

test_minimal_config() {
    local result=$(bash task-analyzer.sh "Fix typo in README")

    if echo "$result" | grep -q "context7" && ! echo "$result" | grep -qE "serena|playwright|plane|slack"; then
        echo "✅ Minimal config detection: PASS"
    else
        echo "❌ Minimal config detection: FAIL"
        return 1
    fi
}

# Run tests
test_neural_processing
test_frontend_testing
test_minimal_config
```

### Integration Tests

```bash
#!/bin/bash
# test-full-workflow.sh

test_full_workflow() {
    echo "Testing full MCP optimization workflow..."

    # 1. Analyze task
    bash meta-orchestrator.sh analyze "Test task: neural processing" /tmp/test-analysis.md

    if [ ! -f /tmp/test-analysis.md ]; then
        echo "❌ Analysis file not created"
        return 1
    fi

    # 2. Check analysis content
    if ! grep -q "serena" /tmp/test-analysis.md; then
        echo "❌ Expected MCP not recommended"
        return 1
    fi

    # 3. Check token calculation
    if ! grep -q "Token Budget" /tmp/test-analysis.md; then
        echo "❌ Token budget not calculated"
        return 1
    fi

    # 4. Cleanup
    rm /tmp/test-analysis.md

    echo "✅ Full workflow test: PASS"
}

test_full_workflow
```

## Performance Optimization

### Analysis Caching

```bash
# Cache analysis results for repeated tasks
CACHE_DIR="$HOME/.claude-meta/cache"
mkdir -p "$CACHE_DIR"

analyze_with_cache() {
    local task="$1"
    local cache_key=$(echo "$task" | md5sum | cut -d' ' -f1)
    local cache_file="$CACHE_DIR/$cache_key.md"

    # Check cache (valid for 1 hour)
    if [ -f "$cache_file" ] && [ $(($(date +%s) - $(stat -c %Y "$cache_file"))) -lt 3600 ]; then
        echo "📦 Using cached analysis"
        cat "$cache_file"
        return 0
    fi

    # Analyze and cache
    local result=$(analyze_synapse_task "$task" "$cache_file")
    echo "$result"
}
```

### Parallel Processing

```bash
# Analyze multiple tasks in parallel
analyze_batch() {
    local tasks_file="$1"

    while IFS= read -r task; do
        (
            analyze_synapse_task "$task" "$ANALYSIS_DIR/batch_$(md5sum <<< "$task" | cut -d' ' -f1).md"
        ) &
    done < "$tasks_file"

    wait
    echo "✅ Batch analysis complete"
}
```

## Error Handling

### Graceful Degradation

```bash
# If MCP configuration fails, continue anyway
configure_mcps() {
    local mcps_to_enable="$1"

    for mcp in $mcps_to_enable; do
        if ! claude mcp enable "$mcp" 2>/dev/null; then
            echo "⚠️  Warning: Could not enable $mcp (continuing anyway)"
        fi
    done
}

# If tmux unavailable, launch directly
launch_session_safe() {
    local analysis_file="$1"
    local project_dir="$2"

    if command -v tmux &> /dev/null; then
        launch_session_tmux "$analysis_file" "$project_dir"
    else
        echo "⚠️  tmux not available. Launching directly..."
        cd "$project_dir"
        claude
    fi
}
```

### Validation

```bash
# Validate analysis file before launch
validate_analysis() {
    local analysis_file="$1"

    if [ ! -f "$analysis_file" ]; then
        echo "Error: Analysis file not found: $analysis_file"
        return 1
    fi

    if ! grep -q "Recommended MCPs" "$analysis_file"; then
        echo "Error: Invalid analysis file format"
        return 1
    fi

    return 0
}

# Validate configuration before saving
validate_config() {
    local config_file="$1"

    # Check required fields
    if ! grep -q "SLACK_WEBHOOK" "$config_file"; then
        echo "Warning: Slack webhooks not configured"
    fi

    if ! grep -q "PLANE_API_KEY" "$config_file"; then
        echo "Warning: Plane API not configured"
    fi
}
```

## Advanced Features

### Machine Learning Integration

```bash
# Learn from historical data
train_mcp_recommender() {
    local history_file="$LOG_DIR/analysis-history.log"

    # Parse history
    declare -A task_mcp_pairs

    while IFS='|' read -r timestamp task mcps; do
        task=$(echo "$task" | tr '[:upper:]' '[:lower:]' | tr -d '[:punct:]')
        task_mcp_pairs["$task"]="$mcps"
    done < "$history_file"

    # Save as training data
    for task in "${!task_mcp_pairs[@]}"; do
        echo "$task|${task_mcp_pairs[$task]}"
    done > "$CONFIG_DIR/training-data.txt"
}

# Predict MCPs using similarity
predict_mcps() {
    local new_task="$1"
    local training_file="$CONFIG_DIR/training-data.txt"

    # Find most similar historical task (simple string distance)
    # Recommend MCPs used for that task
}
```

### Dynamic Keyword Updates

```bash
# Automatically expand keywords based on usage
learn_new_keywords() {
    local task="$1"
    local mcps="$2"

    # Extract unique words from task
    local words=$(echo "$task" | tr ' ' '\n' | sort -u)

    # For each word, if it frequently co-occurs with an MCP, add it
    for word in $words; do
        local frequency=$(grep "$word" "$LOG_DIR/analysis-history.log" | grep "$mcps" | wc -l)

        if [ $frequency -gt 5 ]; then
            echo "💡 Learned: '$word' often requires $mcps"
            # Add to keywords (requires code modification)
        fi
    done
}
```

## Deployment

### Installation Script

```bash
#!/bin/bash
# install-mcp-optimizer.sh

set -euo pipefail

echo "Installing MCP Optimizer..."

# Create directories
mkdir -p ~/.claude-meta/{scripts,config,logs,task-analysis,state,hooks}

# Download scripts
REPO_URL="https://raw.githubusercontent.com/your-repo/synapse/main/.claude-meta/scripts"

curl -o ~/.claude-meta/scripts/meta-orchestrator.sh "$REPO_URL/meta-orchestrator.sh"
curl -o ~/.claude-meta/scripts/task-analyzer.sh "$REPO_URL/task-analyzer.sh"
curl -o ~/.claude-meta/scripts/launch-optimized-session.sh "$REPO_URL/launch-optimized-session.sh"
curl -o ~/.claude-meta/scripts/next-step-selector.sh "$REPO_URL/next-step-selector.sh"
curl -o ~/.claude-meta/scripts/meta-connector.sh "$REPO_URL/meta-connector.sh"

# Make executable
chmod +x ~/.claude-meta/scripts/*.sh

# Create config template
cat > ~/.claude-meta/hooks/config.env.example <<'EOF'
# Slack Webhook Configuration
SLACK_WEBHOOK_STATUS=""
SLACK_WEBHOOK_ALERTS=""
SLACK_WEBHOOK_WINS=""
SLACK_WEBHOOK_PROGRESS=""

# Plane API Configuration
PLANE_API_URL="http://your-plane-instance/api/v1"
PLANE_API_KEY=""
PLANE_WORKSPACE_SLUG=""
PLANE_PROJECT_ID=""
EOF

echo "✅ Installation complete!"
echo ""
echo "Next steps:"
echo "  1. Configure Slack webhooks: nano ~/.claude-meta/hooks/config.env"
echo "  2. Configure Plane API: nano ~/.claude-meta/hooks/config.env"
echo "  3. Test: ~/.claude-meta/scripts/meta-orchestrator.sh --help"
```

### Project-Specific Setup

```bash
#!/bin/bash
# setup-synapse-optimizer.sh

# Link to project
ln -s ~/.claude-meta /home/chris/dev/projects/claude/synapse/.claude-meta

# Create project-specific analyzer
cp task-analyzer.sh synapse-task-analyzer.sh

# Customize for Synapse
# ... add Synapse-specific keywords ...

# Update CLAUDE.md
cat >> CLAUDE.md <<'EOF'

## MCP Optimization

Use `/meta` or `/next` slash commands for intelligent MCP optimization.

See: docs/workflows/mcp-optimization-guide.md
EOF
```

## Contributing

### Adding Project-Specific Analyzers

1. **Copy base analyzer**:
   ```bash
   cp task-analyzer.sh myproject-task-analyzer.sh
   ```

2. **Customize knowledge base**:
   ```bash
   MCP_CAPABILITIES["myproject-specific-mcp"]="keyword1,keyword2"
   ```

3. **Add project context**:
   ```bash
   cat >> "$task_file" <<EOF
   ## MyProject Context
   - **Project**: MYPROJ
   - **Key Areas**: Domain-specific info
   EOF
   ```

4. **Update meta-orchestrator**:
   ```bash
   # Detect project and route to appropriate analyzer
   if [ -f "$PROJECT_ROOT/.myproject-marker" ]; then
       "$SCRIPT_DIR/myproject-task-analyzer.sh" "$@"
   else
       "$SCRIPT_DIR/task-analyzer.sh" "$@"
   fi
   ```

### Extending with New MCPs

1. **Measure token cost**:
   ```bash
   # Enable MCP and check initial context
   claude mcp enable new-mcp
   # Count tokens in initial context
   ```

2. **Define capabilities**:
   ```bash
   MCP_CAPABILITIES["new-mcp"]="capability1,capability2,capability3"
   MCP_TOKEN_COST["new-mcp"]=12345
   ```

3. **Add matching logic**:
   ```bash
   if echo "$task_lower" | grep -qE "capability1|capability2"; then
       recommended_mcps+=("new-mcp")
       total_tokens=$((total_tokens + 12345))
       reasoning+=("  ✓ new-mcp: Reason detected")
   fi
   ```

4. **Test thoroughly**:
   ```bash
   bash task-analyzer.sh "Task with capability1"
   # Verify new-mcp is recommended
   ```

## Maintenance

### Log Rotation

```bash
# Rotate logs when they exceed 10MB
rotate_logs() {
    local log_file="$1"
    local max_size=$((10 * 1024 * 1024))  # 10MB

    if [ -f "$log_file" ] && [ $(stat -c%s "$log_file") -gt $max_size ]; then
        mv "$log_file" "$log_file.$(date +%Y%m%d)"
        touch "$log_file"
        echo "📁 Rotated log: $log_file"
    fi
}

# Add to cron
# 0 0 * * * ~/.claude-meta/scripts/rotate-logs.sh
```

### Performance Monitoring

```bash
# Track analysis performance
analyze_with_timing() {
    local start_time=$(date +%s%N)

    analyze_synapse_task "$@"

    local end_time=$(date +%s%N)
    local duration=$(( (end_time - start_time) / 1000000 ))  # ms

    echo "$(date '+%Y-%m-%d %H:%M:%S') | Analysis time: ${duration}ms" >> "$LOG_DIR/performance.log"
}
```

## Summary

**Key Design Principles**:
1. **Modularity**: Each component has single responsibility
2. **Extensibility**: Easy to add new MCPs, keywords, projects
3. **Fail-safe**: Graceful degradation when components unavailable
4. **Observable**: Comprehensive logging and history tracking
5. **Testable**: Unit and integration tests for all components

**Development Workflow**:
1. Fork/clone repository
2. Modify scripts in `.claude-meta/scripts/`
3. Test with example tasks
4. Update documentation
5. Submit PR with test results

**Performance Targets**:
- Analysis: <1s for simple tasks, <5s for complex
- Session launch: <3s (excluding Claude Code startup)
- MCP configuration: <1s per MCP

---

*For usage instructions, see [MCP Optimization Guide](./mcp-optimization-guide.md)*
*For communication setup, see [Communication Hooks Guide](./communication-hooks-guide.md)*
