# MCP Optimization System - User Guide

## Overview

The MCP Optimization System intelligently reduces context token overhead by analyzing your task and enabling only the necessary MCP servers. This dramatically improves Claude Code's performance and available working memory.

**Token Impact**: Default (all MCPs): 85,093 tokens → Optimized: 1,709-36,000 tokens
**Average Savings**: ~50,000 tokens (68% reduction)

## Quick Start

### Method 1: Slash Commands (Recommended)

```bash
# From within Claude Code:

/meta "Fix neural decay calculation in pathway manager"
  → Manually specify task, analyze MCPs, launch optimized session

/next
  → Auto-identify next task from Plane/TaskMaster/git/TODOs
  → Launch optimized session automatically

/meta-connect
  → Run this in the new session created by /next
  → Loads task details and provides ready-to-execute development plan
```

### Method 2: Command Line

```bash
# Quick mode (analyze + launch)
./.claude-meta/scripts/meta-orchestrator.sh quick "your task description"

# Two-step workflow
./.claude-meta/scripts/meta-orchestrator.sh analyze "your task"
./.claude-meta/scripts/meta-orchestrator.sh launch ~/.claude-meta/task-analysis/task_*.md

# Auto-select next task
./.claude-meta/scripts/next-step-selector.sh --launch
```

## Synapse-Specific Workflow

### Available MCPs and Token Costs

| MCP Server | Token Cost | Use Case |
|------------|------------|----------|
| **context7** | 1,709 | Documentation lookup (always enabled) |
| **serena** | 8,500 | Code navigation, neural processing work |
| **sequential-thinking** | 3,200 | Complex reasoning, algorithm design |
| **playwright** | 13,666 | Frontend testing, NeuroGarden UI |
| **slack-block-mcp** | 23,145 | Team communication, notifications |
| **plane** | 34,782 | Project management, SYNAP issues |

**Total (all enabled)**: 85,093 tokens

### Task-Based Recommendations

#### Neural Processing Work
```bash
# Example: "Fix neural decay calculation in pathway manager"
Recommended MCPs: context7 + serena + sequential-thinking
Token usage: 13,409 tokens
Savings: 71,684 tokens (84%)
```

**Triggers**: neural, pathway, cognee, decay, relationship, algorithm

#### Frontend/UI Work
```bash
# Example: "Test NeuroGarden search interface with Playwright"
Recommended MCPs: context7 + playwright
Token usage: 15,375 tokens
Savings: 69,718 tokens (82%)
```

**Triggers**: playwright, browser, test, ui, frontend, neurogarden, readest

#### Backend API Work
```bash
# Example: "Implement REST endpoint for document retrieval"
Recommended MCPs: context7 + serena
Token usage: 10,209 tokens
Savings: 74,884 tokens (88%)
```

**Triggers**: api, endpoint, server, backend, rest, graphql

#### Project Management
```bash
# Example: "Create Plane issues for Q1 roadmap"
Recommended MCPs: context7 + plane + slack-block-mcp
Token usage: 59,636 tokens
Savings: 25,457 tokens (30%)
```

**Triggers**: plane, issue, task, synap, epic, slack, notification

#### Quick Bug Fixes
```bash
# Example: "Fix typo in authentication error message"
Recommended MCPs: context7 only
Token usage: 1,709 tokens
Savings: 83,384 tokens (98%)
```

**Triggers**: None (general development task)

## Detailed Workflow

### Step 1: Task Description

The system analyzes your natural language task description to identify required capabilities:

```bash
# Good task descriptions:
✅ "Fix neural decay calculation in pathway manager"
✅ "Create Plane issue for 15-layer pipeline optimization"
✅ "Test NeuroGarden UI with Playwright screenshots"
✅ "Implement Cognee relationship handler"

# Less effective (too vague):
❌ "Fix bug"
❌ "Work on frontend"
❌ "Update code"
```

**Pro Tip**: Be specific about technologies, components, or systems involved.

### Step 2: Analysis Report

The system generates a detailed analysis report:

```markdown
# Synapse Task Analysis Report
Generated: 2025-10-02 18:30:00
Project: Synapse Neural Coordination System

## Task Description
Fix neural decay calculation in pathway manager

## Recommended MCPs
- **serena** (8,500 tokens) - Semantic code navigation & neural processing
- **sequential-thinking** (3,200 tokens) - Complex reasoning & analysis

## Token Budget
- Total MCP overhead: 13,409 tokens
- Available for work: 186,591 tokens
- Savings vs. all MCPs: 71,684 tokens (84%)

## Reasoning
  ✓ serena: Neural processing / code navigation detected
  ✓ sequential-thinking: Complex reasoning task detected

## Synapse Context
- **Project**: SYNAP (67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13)
- **Location**: /home/chris/dev/projects/claude/synapse
- **Key Areas**: 15-layer neural processing, Cognee integration, Neo4j knowledge graph

## Recommended Configuration
```bash
# Disable all heavy MCPs
claude mcp disable plane slack-block-mcp playwright serena sequential-thinking

# Enable only what's needed
claude mcp enable serena
claude mcp enable sequential-thinking
```

## Launch Command
```bash
./.claude-meta/scripts/launch-optimized-session.sh "/path/to/analysis.md" "/home/chris/dev/projects/claude/synapse"
```
```

### Step 3: MCP Configuration

The system automatically:
1. Disables all heavy MCP servers
2. Enables only recommended MCPs
3. Preserves context7 (always useful, minimal overhead)

**Manual override**:
```bash
# View current MCPs
claude mcp list

# Enable specific MCP
claude mcp enable serena

# Disable specific MCP
claude mcp disable plane
```

### Step 4: Session Launch

#### Automatic (via `/next` or `quick` mode):
- Creates tmux session: `claude-20251002_183000`
- Configures MCPs
- Loads task context
- Starts Claude Code
- Runs `/meta-connect` for bootstrap plan

#### Manual (via `launch` command):
```bash
# From analysis report
./.claude-meta/scripts/launch-optimized-session.sh ~/.claude-meta/task-analysis/synapse_task_20251002_183000.md

# Attach to session
tmux attach -t claude-20251002_183000
```

### Step 5: Work Session

Inside the optimized session:

```bash
# Review task context
cat ~/.claude-meta/current-task.json

# Start development with minimal token overhead
# All your tokens available for actual work!

# When done, exit session
exit  # or Ctrl+D

# Detach from tmux (keep session running)
Ctrl+B then D
```

## Advanced Usage

### Profile Switching

Manually switch between predefined MCP profiles:

```bash
# Minimal (context7 only)
claude mcp disable plane slack-block-mcp playwright serena sequential-thinking

# Code-heavy (context7 + serena)
claude mcp disable plane slack-block-mcp playwright sequential-thinking
claude mcp enable serena

# Full-stack (context7 + serena + playwright)
claude mcp disable plane slack-block-mcp sequential-thinking
claude mcp enable serena playwright

# Communication-heavy (context7 + plane + slack)
claude mcp disable serena sequential-thinking playwright
claude mcp enable plane slack-block-mcp

# Everything (reset to default)
claude mcp enable plane slack-block-mcp playwright serena sequential-thinking
```

### Task History

```bash
# View recent analyses
./.claude-meta/scripts/meta-orchestrator.sh history

# View MCP usage statistics
./.claude-meta/scripts/meta-orchestrator.sh stats

# Example output:
📊 Analysis History

[2025-10-02 18:30:00]
  Task: Fix neural decay calculation in pathway manager
  MCPs: context7 serena sequential-thinking

[2025-10-02 17:15:00]
  Task: Test NeuroGarden UI with Playwright
  MCPs: context7 playwright
```

### Next Step Auto-Selection

The system can analyze project state and automatically identify the next priority task:

```bash
# Analyze project and select next task
./.claude-meta/scripts/next-step-selector.sh

# Analysis factors:
# - Git branch and modified files
# - TODO/FIXME markers in code
# - Recent commit patterns
# - Plane issues (if enabled)
# - TaskMaster tasks (if configured)
# - Context from previous sessions
```

**Scoring algorithm**:
- In-progress Plane issues: 80 points
- High-priority Plane issues: 60 points
- TaskMaster current task: 70 points
- Git branch name match: 50 points
- Recent file changes: 40 points
- TODO markers: 10 points per marker

### Integration with Plane

Document your task analysis in Plane:

```bash
# Create new issue with analysis
./.claude-meta/scripts/plane-integration.sh \
  ~/.claude-meta/task-analysis/synapse_task_20251002_183000.md \
  67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13

# Add comment to existing issue
./.claude-meta/scripts/plane-integration.sh \
  ~/.claude-meta/task-analysis/synapse_task_20251002_183000.md \
  67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13 \
  existing-issue-uuid
```

## Troubleshooting

### Issue: MCPs not disabling

```bash
# Check current MCP status
claude mcp list

# Force disable all
claude mcp disable plane slack-block-mcp playwright serena sequential-thinking

# Restart Claude Code
exit && claude
```

### Issue: Analysis recommends wrong MCPs

**Solution**: Improve task description specificity

```bash
# Instead of: "Fix bug in search"
# Use: "Fix neural decay calculation in pathway manager search"

# Instead of: "Work on frontend"
# Use: "Test NeuroGarden SearchBar component with Playwright"
```

### Issue: Session not launching in tmux

```bash
# Check tmux installation
which tmux

# Install tmux if missing
sudo apt install tmux  # Ubuntu/Debian
brew install tmux      # macOS

# Or launch without tmux
cd /home/chris/dev/projects/claude/synapse
claude
```

### Issue: Current task file not found

```bash
# Verify file exists
ls -la ./.claude-meta/current-task.json

# Regenerate with next-step selector
./.claude-meta/scripts/next-step-selector.sh
```

### Issue: Token overhead still high

```bash
# Check enabled MCPs
claude mcp list --enabled

# Verify only recommended MCPs are enabled
# Context7 should always be enabled (1,709 tokens is negligible)

# If plane + slack are enabled, that's 57,927 tokens
# Consider disabling if not needed:
claude mcp disable plane slack-block-mcp
```

## Best Practices

### 1. Use `/next` for Automated Workflow

Let the system analyze project state and select your next task automatically.

```bash
# In Claude Code
/next

# System will:
# - Scan Plane issues
# - Check TaskMaster tasks
# - Analyze git state
# - Review TODOs
# - Select highest priority
# - Configure optimal MCPs
# - Launch session
```

### 2. Specific Task Descriptions

```bash
# ✅ Good: Specific component/system/technology
"Fix neural decay calculation in pathway manager"
"Test NeuroGarden SearchBar with Playwright"
"Create Plane epic for 15-layer pipeline"

# ❌ Poor: Vague/generic
"Fix bug"
"Work on code"
"Update stuff"
```

### 3. Review Analysis Before Launch

```bash
# Two-step workflow for complex tasks
./.claude-meta/scripts/meta-orchestrator.sh analyze "complex task"
cat ~/.claude-meta/task-analysis/task_*.md  # Review
./.claude-meta/scripts/meta-orchestrator.sh launch ~/.claude-meta/task-analysis/task_*.md
```

### 4. Profile Presets for Common Workflows

Create shell aliases for frequent patterns:

```bash
# Add to ~/.bashrc or ~/.zshrc

# Code-only work (no communication)
alias claude-code='claude mcp disable plane slack-block-mcp playwright sequential-thinking && claude mcp enable serena && cd /home/chris/dev/projects/claude/synapse && claude'

# Testing work
alias claude-test='claude mcp disable plane slack-block-mcp serena sequential-thinking && claude mcp enable playwright && cd /home/chris/dev/projects/claude/synapse && claude'

# Project management
alias claude-pm='claude mcp disable serena sequential-thinking playwright && claude mcp enable plane slack-block-mcp && cd /home/chris/dev/projects/claude/synapse && claude'
```

### 5. Monitor Token Usage

```bash
# Check MCP overhead
cat ~/.claude-meta/task-analysis/task_*.md | grep "Total MCP overhead"

# Track savings over time
./.claude-meta/scripts/meta-orchestrator.sh stats
```

### 6. Periodic MCP Audits

```bash
# Weekly: Review which MCPs are actually used
./.claude-meta/scripts/meta-orchestrator.sh stats

# Identify patterns:
# - If serena is used 90%+ of the time, consider keeping it enabled
# - If playwright is used <10%, keep it disabled by default
# - If plane/slack are rarely used, disable and enable manually when needed
```

## Performance Impact

### Real-World Examples (Synapse Project)

| Task Type | Default | Optimized | Savings | Impact |
|-----------|---------|-----------|---------|--------|
| **Neural decay fix** | 85,093 | 13,409 | 71,684 (84%) | High-quality reasoning with 186K tokens |
| **Playwright testing** | 85,093 | 15,375 | 69,718 (82%) | Comprehensive test scenarios |
| **Backend API** | 85,093 | 10,209 | 74,884 (88%) | Complex API design and error handling |
| **Project planning** | 85,093 | 59,636 | 25,457 (30%) | Full context for roadmapping |
| **Quick fix** | 85,093 | 1,709 | 83,384 (98%) | Instant context, pure implementation |

### Token Budget Allocation

**Default (85K overhead)**:
- Context loading: 85,093 tokens (43%)
- Available work: 114,907 tokens (57%)
- Result: Context-starved, basic responses

**Optimized (13K overhead)**:
- Context loading: 13,409 tokens (7%)
- Available work: 186,591 tokens (93%)
- Result: Rich context, comprehensive solutions

## Integration with Other Tools

### TaskMaster Integration

```bash
# TaskMaster task used as source for /next
cat ./.claude-meta/current-task.json
{
  "task_id": "TM-2",
  "title": "Update SearchBar Component",
  "source": "taskmaster",
  "priority": "high"
}

# System automatically analyzes TaskMaster task
# Recommends optimal MCPs
# Launches session with full context
```

### Git Integration

```bash
# Branch name influences task selection
git checkout feature/neural-decay-optimization

# /next detects branch name
# Prioritizes neural processing tasks
# Enables serena + sequential-thinking automatically
```

### Plane Integration

```bash
# /next queries Plane for in-progress issues
# Prioritizes: In Progress > High Priority > Medium Priority > Backlog
# Automatically enables plane MCP if creating/updating issues
# Otherwise disables plane to save 34,782 tokens
```

## FAQ

**Q: Should I always use MCP optimization?**
A: Yes! There's no downside. Even "heavy" profiles save significant tokens.

**Q: Can I use multiple profiles in one day?**
A: Absolutely! Switch profiles as your work changes:
```bash
Morning: Neural processing (serena + sequential-thinking)
Afternoon: Testing (playwright)
Evening: Planning (plane + slack)
```

**Q: What if I need an MCP that wasn't recommended?**
A: Enable it manually:
```bash
claude mcp enable plane
# Continue your session, MCP will be available
```

**Q: Does this work with other projects?**
A: Yes! The base system is project-agnostic. Synapse has a specialized analyzer that understands neural processing, Cognee, and Neo4j terminology.

**Q: Can I customize the analysis keywords?**
A: Yes! Edit `/.claude-meta/scripts/synapse-task-analyzer.sh` and modify the keyword patterns:
```bash
# Add custom triggers
if echo "$task_lower" | grep -qE "your-keyword|another-keyword"; then
    recommended_mcps+=("your-mcp")
    total_tokens=$((total_tokens + YOUR_MCP_TOKEN_COST))
    reasoning+=("  ✓ your-mcp: Your reasoning here")
fi
```

## Summary

**Golden Rules**:
1. Use `/next` for automated task selection and MCP optimization
2. Be specific in task descriptions (mention technologies/components)
3. Review analysis reports for complex tasks
4. Trust the recommendations (they're based on keyword matching + historical data)
5. Override manually when needed (`claude mcp enable/disable`)
6. Monitor usage with `meta-orchestrator.sh stats`

**Expected Results**:
- 68% average token savings
- Faster response times (less context to process)
- Richer, more detailed responses (more tokens for actual work)
- Better code quality (more tokens for reasoning and examples)

---

*For technical details, see [MCP Optimizer Development Guide](./mcp-optimizer-development.md)*
*For communication setup, see [Communication Hooks Guide](./communication-hooks-guide.md)*
