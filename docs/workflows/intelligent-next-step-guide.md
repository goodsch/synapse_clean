# Intelligent Next Step Selector Guide

## Overview

The **Intelligent Next Step Selector** automatically analyzes your Synapse project state to identify the most valuable development task, then launches an optimized Claude Code session with the perfect MCP configuration.

### Problem Solved

**Before**: Manual decision-making about what to work on next, plus manual MCP configuration.

**After**: `/next` command analyzes your project and automatically:
- Identifies highest-priority development task
- Configures optimal MCPs (saves ~70k tokens)
- Launches tmux session
- Kicks off development workflow

---

## Quick Start

### From Claude Code

```bash
# Interactive mode (recommended)
/next

# Automatic mode (launches immediately)
/next auto

# Show help
/next help
```

### From Command Line

```bash
# Interactive mode
cd ~/dev/projects/claude/synapse
./.claude-meta/scripts/next-step-selector.sh

# Automatic mode
./.claude-meta/scripts/next-step-selector.sh --auto
```

---

## How It Works

### 1. Project State Analysis

The selector analyzes multiple data sources:

#### Git Analysis
- Current branch name
- Modified files count
- Untracked files count
- Recent commits (last 5)
- Files changed in last commit

#### Code Analysis
- TODO/FIXME/XXX markers count
- Recent work patterns from logs
- Domain detection (neural/frontend/backend)

#### Recent Work Patterns
```
Checks .claude-meta/logs/synapse-analysis-history.log for:
- Neural processing work (pathway, cognee, decay keywords)
- Frontend work (neurogarden, readest, ui keywords)
- Backend work (api, endpoint, server keywords)
```

### 2. Priority Scoring

Each domain gets a priority score:

```javascript
Neural Processing Score = todo_count + (neural_work_detected * 10)
Frontend Score = untracked_files + (frontend_work_detected * 10)
Backend Score = modified_files + (backend_work_detected * 10)
Testing Score = todo_count / 2
```

**Highest score wins!**

### 3. Task Selection

Based on the highest priority score:

| Score Leader | Selected Task | Domain |
|-------------|---------------|---------|
| Neural | "Continue neural processing pipeline work" | `neural` |
| Backend | "Continue backend API development" | `backend` |
| Frontend | "Continue frontend UI work" | `frontend` |
| Testing | "Address testing and code quality" | `testing` |
| *Default* | "Review project status and plan next feature" | `planning` |

### 4. Meta-Orchestrator Launch

Once task is selected:
1. Runs `synapse-task-analyzer.sh` to determine optimal MCPs
2. Configures MCPs (disable unnecessary, enable needed)
3. Creates tmux session with optimized environment
4. Runs `meta-connector.sh` in new session

### 5. Meta-Connector Workflow

The meta-connector script runs in the new tmux session:
1. Reads selected task from `.claude-meta/state/next-step.json`
2. Creates session prompt with task context
3. Offers workflow options:
   - Auto-start Claude Code with task context
   - Show session prompt for manual copy
   - Exit to shell for manual workflow

---

## Usage Examples

### Example 1: Daily Development Start

```bash
$ /next

🧠 Analyzing Synapse project state...

📊 Analyzing git status...
  ✓ Branch: feature/neural-decay-optimization
  ✓ Modified files: 3
  ✓ Untracked files: 1
  ✓ TODO markers: 5

📈 Analyzing recent work patterns...
  ✓ Recent neural work: 1
  ✓ Recent frontend work: 0
  ✓ Recent backend work: 0

🎯 Calculating priority scores...
  • Neural processing: 15
  • Frontend work: 1
  • Backend work: 3
  • Testing: 2

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 Next Development Step:

  Continue neural processing pipeline work

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Options:
  1. Launch optimized session for this task
  2. Show detailed analysis
  3. Select different task manually
  4. Exit

Choose option [1-4]: 1

🚀 Launching optimized session...
```

### Example 2: Automatic Launch

```bash
$ /next auto

🧠 Analyzing Synapse project state...
[... analysis output ...]

🎯 Next Development Step:
  Continue backend API development

🚀 Auto mode: Launching optimized session...

🚀 Launching Synapse meta-orchestrator...
📊 Analyzing task: Continue backend API development

# Task Analysis
Task type: Backend + code implementation
Recommended: serena, context7
Tokens: 10,209 (saves 74,884 / 88%)

⚙️  Configuring MCPs...
  Disabling: plane slack-block-mcp playwright sequential-thinking
  Enabling: serena context7

✅ MCP configuration complete

📺 Creating tmux session: claude-20251002_143000
✨ Attaching to session...
```

### Example 3: Meta-Connector in New Session

```bash
# Inside new tmux session after /next auto

🔗 Meta Connector - Session Workflow Initiator

📖 Reading selected development step...

🎯 Development Task:
  Continue backend API development

Domain: backend

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Session context prepared. Workflow options:

  1. Auto-start Claude Code with task context
  2. Show session prompt (for manual copy)
  3. Exit to shell (manual workflow)

Choose option [1-3]: 1

🚀 Launching Claude Code with task context...

# Claude Code starts with context:
You are starting a new development session in an MCP-optimized environment.

**Task**: Continue backend API development
**Domain**: backend

**Required First Steps**:
1. Spawn Slack communication agent for #synapse-status updates
2. Spawn Plane project manager for SYNAP issue tracking
3. Begin work on the identified task
```

---

## Integration with Workflow

### Morning Development Session

```bash
# Step 1: Check what to work on
/next

# Step 2: Review suggested task
# (Shows: "Continue neural processing pipeline work")

# Step 3: Launch optimized session
# (Option 1 selected)

# Step 4: Meta-connector runs automatically
# (Option 1: Auto-start Claude Code)

# Step 5: Claude Code starts with:
# - Communication agents (Slack + Plane) ready to spawn
# - Task context loaded
# - Optimal MCPs enabled
# - Ready to work!
```

### Mid-Day Task Switching

```bash
# Completed current task, need next one
/next auto

# Immediately launches new session with next priority task
```

### Custom Task (Override Selector)

```bash
# Selector chose "backend work" but you want to do frontend
/next

# Choose option 3: "Select different task manually"
# Enter: "Implement NeuroGarden UI components"

# Meta-orchestrator analyzes custom task
# Launches with frontend-optimized MCPs (playwright + context7)
```

---

## State Files

### `.claude-meta/state/next-step.json`

Created by next-step-selector with selected task:

```json
{
  "timestamp": "2025-10-02T14:30:00Z",
  "task": "Continue neural processing pipeline work",
  "domain": "neural",
  "priority_score": 15,
  "context": {
    "branch": "feature/neural-decay-optimization",
    "modified_files": 3,
    "untracked_files": 1,
    "todo_markers": 5
  }
}
```

### `.claude-meta/state/session-prompt.txt`

Created by meta-connector for Claude Code:

```text
You are starting a new development session in an MCP-optimized environment.

**Task**: Continue neural processing pipeline work
**Domain**: neural

**Required First Steps**:
1. Spawn Slack communication agent for #synapse-status updates
2. Spawn Plane project manager for SYNAP issue tracking
3. Begin work on the identified task

**Context**:
- This session was launched by the meta-orchestrator
- MCPs are optimized for this specific task domain
- Follow Synapse project conventions in CLAUDE.md

**Project**: Synapse Neural Coordination System
**Project ID**: 67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13

Please acknowledge this task and begin the development workflow.
```

---

## Architecture

```
User runs /next
       ↓
next.sh (slash command)
       ↓
next-step-selector.sh (analysis)
  ├─ Git analysis
  ├─ Code analysis (TODO markers)
  ├─ Work pattern detection
  ├─ Priority scoring
  └─ Task selection
       ↓
  Writes: .claude-meta/state/next-step.json
       ↓
meta-orchestrator.sh quick <task>
       ↓
synapse-task-analyzer.sh
  ├─ Domain detection
  ├─ MCP recommendations
  └─ Token calculations
       ↓
  Writes: .claude-meta/task-analysis/synapse_task_*.md
       ↓
launch-optimized-session.sh
  ├─ Configure MCPs
  ├─ Create tmux session
  └─ Run meta-connector.sh
       ↓
meta-connector.sh (in tmux session)
  ├─ Read next-step.json
  ├─ Create session-prompt.txt
  └─ Launch Claude Code
       ↓
Claude Code starts with:
  • Task context loaded
  • Communication agents ready
  • Optimal MCPs enabled
  • Workflow ready to begin
```

---

## Configuration

### Priority Scoring Weights

Edit `next-step-selector.sh` to adjust scoring:

```bash
# Current scoring
local score_neural=$((todo_count + neural_work * 10))
local score_frontend=$((untracked + frontend_work * 10))
local score_backend=$((modified + backend_work * 10))
local score_testing=$((todo_count / 2))

# Adjust weights as needed:
# - Increase multiplier (10) to prioritize domain more
# - Add additional factors (e.g., issue count from Plane)
```

### Domain Detection Keywords

Edit `next-step-selector.sh` keyword matching:

```bash
# Neural work detection
if echo "$recent_analyses $changed_files" | grep -qiE "neural|pathway|cognee|decay"; then
    neural_work=1
fi

# Add more keywords:
if echo "$recent_analyses $changed_files" | grep -qiE "neural|pathway|cognee|decay|knowledge-graph|relationship"; then
    neural_work=1
fi
```

---

## Best Practices

### 1. Use /next for Daily Starts

```bash
# Every morning, let the system choose
/next auto
```

### 2. Review Analysis Occasionally

```bash
# Check what system is detecting
/next
# Choose option 2: "Show detailed analysis"
```

### 3. Override When Needed

```bash
# System chose X, but you need to do Y
/next
# Choose option 3: "Select different task manually"
```

### 4. Clean TODO Markers

High TODO count skews scoring toward neural/testing work:

```bash
# Review and clean up TODOs regularly
grep -r "TODO\|FIXME\|XXX" src/ | wc -l
```

### 5. Use Meaningful Commit Messages

Commit messages influence work pattern detection:

```bash
# Good (detectable)
git commit -m "feat: neural pathway optimization"
git commit -m "fix: backend API authentication"

# Bad (not detectable)
git commit -m "updates"
git commit -m "wip"
```

---

## Troubleshooting

### Problem: Wrong Task Selected

**Cause**: Priority scoring doesn't match your current focus

**Solution**:
1. Use option 3 to manually specify task
2. Adjust scoring weights in `next-step-selector.sh`
3. Clean up stale TODO markers

### Problem: Meta-Connector Not Running

**Cause**: Script not executable or not found

**Solution**:
```bash
chmod +x .claude-meta/scripts/meta-connector.sh
ls -l .claude-meta/scripts/meta-connector.sh
```

### Problem: Claude Code Not Starting

**Cause**: Claude CLI not installed

**Solution**:
```bash
npm install -g @anthropic-ai/claude-code
which claude
```

### Problem: tmux Session Issues

**Cause**: tmux not installed or session conflicts

**Solution**:
```bash
# Install tmux
sudo apt install tmux  # Ubuntu/Debian
brew install tmux      # macOS

# List existing sessions
tmux ls

# Kill stale sessions
tmux kill-session -t <session-name>
```

---

## Advanced Usage

### Custom Priority Scoring

Create `.claude-meta/config/priority-weights.json`:

```json
{
  "neural_multiplier": 10,
  "frontend_multiplier": 10,
  "backend_multiplier": 10,
  "testing_multiplier": 0.5,
  "todo_weight": 1.0,
  "modified_files_weight": 1.0,
  "untracked_files_weight": 1.0
}
```

Modify `next-step-selector.sh` to read this configuration.

### Integration with Plane

Fetch backlog issues and include in scoring:

```bash
# In next-step-selector.sh, add:
get_plane_priority() {
    # Query Plane API for high-priority backlog issues
    # Adjust scoring based on issue urgency
}
```

### Git Branch Context

Detect feature branch domain:

```bash
# In next-step-selector.sh, add:
local branch=$(git rev-parse --abbrev-ref HEAD)

if [[ "$branch" =~ feature/neural ]]; then
    score_neural=$((score_neural + 5))
elif [[ "$branch" =~ feature/frontend ]]; then
    score_frontend=$((score_frontend + 5))
fi
```

---

## Comparison with Manual Workflow

| Aspect | Manual | With /next |
|--------|--------|------------|
| **Decision time** | 5-10 min thinking | <1 second analysis |
| **MCP config** | Manual enable/disable | Automatic optimization |
| **Token usage** | 85k default | ~15k optimized |
| **Context loading** | Manual review | Auto-loaded |
| **Workflow kickoff** | Manual setup | Meta-connector automation |
| **Priority accuracy** | Subjective | Data-driven |

---

## Future Enhancements

Planned improvements:

1. **Plane Integration**: Query SYNAP backlog for issues
2. **ML-Based Scoring**: Learn from completed tasks
3. **Team Coordination**: Consider other developers' work
4. **Time-of-Day Weighting**: Morning = planning, afternoon = implementation
5. **Complexity Estimation**: Factor in task difficulty
6. **Dependency Detection**: Consider prerequisite tasks

---

## Support

**Documentation**: This guide
**Scripts**:
- `.claude-meta/scripts/next-step-selector.sh`
- `.claude-meta/scripts/meta-connector.sh`
- `.claude/commands/next.sh`

**Logs**: `.claude-meta/logs/synapse-analysis-history.log`

**Help**: `/next help`

---

**Save time, optimize tokens, stay focused. Let the system choose your next step.** 🧠🚀
