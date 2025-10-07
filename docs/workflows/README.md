# Synapse Workflow Documentation

## Overview

This directory contains comprehensive documentation for Synapse's advanced development workflows, including MCP optimization, intelligent task selection, and zero-token communication systems.

## Documentation Index

### MCP Optimization System

**Primary Goal**: Reduce token overhead from 85,093 tokens → 1,709-36,000 tokens (68-98% savings)

| Document | Purpose | Audience |
|----------|---------|----------|
| **[MCP Optimization Guide](./mcp-optimization-guide.md)** | Complete user guide with examples and troubleshooting | All Users |
| **[Communication Hooks Guide](./communication-hooks-guide.md)** | Setup and usage for zero-token Slack/Plane integration | Developers |
| **[MCP Optimizer Development Guide](./mcp-optimizer-development.md)** | Technical architecture and customization | Contributors |

### Quick Start

```bash
# Use slash commands in Claude Code:
/next                                      # Auto-select next task and optimize MCPs
/meta "Fix neural decay in pathway manager" # Manually specify task
/meta-connect                              # Bootstrap development plan

# Command line:
./.claude-meta/scripts/meta-orchestrator.sh quick "your task"
./.claude-meta/scripts/next-step-selector.sh
```

### Token Savings by Workflow

| Workflow | Default Tokens | Optimized Tokens | Savings |
|----------|----------------|------------------|---------|
| **Neural processing** | 85,093 | 13,409 | 71,684 (84%) |
| **Frontend testing** | 85,093 | 15,375 | 69,718 (82%) |
| **Backend API** | 85,093 | 10,209 | 74,884 (88%) |
| **Project management** | 85,093 | 59,636 | 25,457 (30%) |
| **Quick bug fix** | 85,093 | 1,709 | 83,384 (98%) |
| **With communication hooks** | 85,093 | 1,709-8,500 | 76,593-83,384 (90-98%) |

## Key Concepts

### MCP Profiles

**Minimal Profile** (1,709 tokens)
- Context7 only
- Use for: Quick fixes, typos, simple updates
- Savings: 98%

**Code-Heavy Profile** (10,209 tokens)
- Context7 + Serena
- Use for: Backend work, refactoring, bug fixes
- Savings: 88%

**Complex Reasoning Profile** (13,409 tokens)
- Context7 + Serena + Sequential Thinking
- Use for: Algorithm design, neural processing
- Savings: 84%

**Frontend Testing Profile** (15,375 tokens)
- Context7 + Playwright
- Use for: UI testing, NeuroGarden, visual regression
- Savings: 82%

**Communication Profile** (59,636 tokens)
- Context7 + Plane + Slack Block MCP
- Use for: Project planning, team updates
- Savings: 30%

**Zero-Token Communication** (0 tokens for Slack/Plane)
- Use bash hooks instead of MCPs
- Savings: Additional 57,927 tokens (100% for communication)
- See: [Communication Hooks Guide](./communication-hooks-guide.md)

### Available MCP Servers

| MCP | Tokens | Primary Use Case |
|-----|--------|------------------|
| **context7** | 1,709 | Documentation lookup (always enabled) |
| **serena** | 8,500 | Code navigation, neural processing |
| **sequential-thinking** | 3,200 | Complex reasoning, algorithms |
| **playwright** | 13,666 | Frontend/UI testing |
| **slack-block-mcp** | 23,145 | Team communication (or use hooks) |
| **plane** | 34,782 | Project management (or use hooks) |

**Total (all enabled)**: 85,093 tokens

### Communication Hooks

**Problem**: Plane + Slack MCPs consume 57,927 tokens
**Solution**: Bash scripts that call APIs directly (0 token overhead)

```bash
# Setup (one-time)
nano ~/.claude-meta/hooks/config.env  # Add Slack webhooks and Plane API credentials

# Usage
~/.claude-meta/hooks/communication-hooks.sh work-started "TM-2" "Update SearchBar" "issue-id"
~/.claude-meta/hooks/communication-hooks.sh slack-progress "TM-2" "50" "Halfway done"
~/.claude-meta/hooks/communication-hooks.sh work-completed "TM-2" "Update SearchBar" "Summary" "issue-id"
~/.claude-meta/hooks/communication-hooks.sh blocker "TM-2" "SearchBar" "Blocker description" "issue-id"
```

**When to Use**:
- ✅ Simple notifications and status updates (use hooks)
- ✅ Issue creation and state changes (use hooks)
- ✅ Progress tracking (use hooks)
- ⚠️ Complex Plane queries/filters (enable Plane MCP)
- ⚠️ Interactive Slack features (enable Slack MCP)

## Workflow Examples

### Example 1: Neural Processing Task (84% savings)

```bash
# Step 1: Analyze and launch
/next  # or /meta "Fix neural decay calculation"

# Step 2: System recommends
# MCPs: context7 + serena + sequential-thinking
# Tokens: 13,409 (saved 71,684)

# Step 3: Work in optimized session
# - Full context for neural processing
# - Serena for code navigation
# - Sequential thinking for algorithm design
# - 186,591 tokens available for actual work
```

### Example 2: Frontend Testing (82% savings)

```bash
# Step 1: Analyze
/meta "Test NeuroGarden SearchBar UI with Playwright"

# Step 2: System recommends
# MCPs: context7 + playwright
# Tokens: 15,375 (saved 69,718)

# Step 3: Use hooks for communication (save additional 58k)
~/.claude-meta/hooks/communication-hooks.sh work-started "TEST-1" "SearchBar UI Tests"
# ... do testing work ...
~/.claude-meta/hooks/communication-hooks.sh work-completed "TEST-1" "SearchBar UI Tests" "All tests passing"
```

### Example 3: Quick Bug Fix (98% savings)

```bash
# Step 1: Analyze
/meta "Fix typo in error message"

# Step 2: System recommends
# MCPs: context7 only
# Tokens: 1,709 (saved 83,384)

# Step 3: Lightning-fast fix
# - Minimal overhead
# - Pure implementation tokens
# - Use hooks for updates (0 additional tokens)
```

## Best Practices

### 1. Always Start with Optimization

```bash
# ❌ Don't: Start Claude Code without optimization
cd /home/chris/dev/projects/claude/synapse && claude

# ✅ Do: Use optimization commands
/next  # or /meta "your task"
```

### 2. Be Specific in Task Descriptions

```bash
# ❌ Poor: "Fix bug"
# ✅ Good: "Fix neural decay calculation in pathway manager"

# ❌ Poor: "Work on frontend"
# ✅ Good: "Test NeuroGarden SearchBar component with Playwright"
```

### 3. Use Hooks for Communication

```bash
# ❌ Don't: Enable Plane + Slack MCPs for simple updates (57,927 tokens)
claude mcp enable plane slack-block-mcp

# ✅ Do: Use hooks (0 tokens)
~/.claude-meta/hooks/communication-hooks.sh work-started "TASK-1" "Title"
```

### 4. Switch Profiles Mid-Session

```bash
# Started with minimal profile, now need testing
claude mcp enable playwright

# Started with code profile, now need planning
claude mcp enable plane slack-block-mcp
```

### 5. Monitor Token Usage

```bash
# Check current overhead
claude mcp list --enabled

# View history and stats
./.claude-meta/scripts/meta-orchestrator.sh history
./.claude-meta/scripts/meta-orchestrator.sh stats
```

## Advanced Topics

### Custom Task Analyzers

For project-specific optimization, customize the task analyzer:

```bash
# Edit Synapse-specific analyzer
nano ./.claude-meta/scripts/synapse-task-analyzer.sh

# Add custom keywords and MCP mappings
if echo "$task_lower" | grep -qE "custom-keyword"; then
    recommended_mcps+=("custom-mcp")
    total_tokens=$((total_tokens + CUSTOM_TOKEN_COST))
    reasoning+=("  ✓ custom-mcp: Reason detected")
fi
```

### Intelligent Next Step Selection

The system automatically identifies the highest-priority task by analyzing:

1. **Plane issues** (in-progress: 80pts, high: 60pts, medium: 40pts)
2. **TaskMaster tasks** (current: 70pts, high: 50pts)
3. **Git branch** (name match: 50pts, recent activity: 40pts)
4. **Code markers** (TODO/FIXME: 10pts each)
5. **Recent patterns** (domain activity: 40pts)

**Formula**:
```
Priority Score = Sum of all matching factors
Highest score = Selected task
```

### Communication Hooks Architecture

```
Claude Code Session
  ↓ (bash command)
communication-hooks.sh
  ↓ (HTTP requests)
┌────────────────┬────────────────┐
│   Slack API    │   Plane API    │
│   (webhooks)   │ (REST endpoints)│
└────────────────┴────────────────┘
```

**Token Impact**:
- Plane MCP: 34,782 tokens
- Slack MCP: 23,145 tokens
- Total: 57,927 tokens

- Bash hooks: 0 tokens
- Savings: 100%

## Performance Metrics

### Real-World Impact (Synapse Project)

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| **Avg. session token overhead** | 85,093 | 13,500 | 71,593 (84%) |
| **Tokens available for work** | 114,907 | 186,500 | 71,593 (62% more) |
| **Response quality** | Constrained | Rich | Detailed reasoning |
| **Response speed** | Slower | Faster | Less context to process |
| **Communication overhead** | 57,927 | 0 (hooks) | 100% reduction |

### Token Budget Comparison

**Scenario: Complex Neural Processing Task**

**Default Configuration**:
```
Total budget: 200,000 tokens
MCP overhead: 85,093 tokens (43%)
Available work: 114,907 tokens (57%)
Result: Constrained reasoning, basic responses
```

**Optimized Configuration**:
```
Total budget: 200,000 tokens
MCP overhead: 13,409 tokens (7%)
Available work: 186,591 tokens (93%)
Result: Rich reasoning, comprehensive solutions
```

**With Hooks**:
```
Total budget: 200,000 tokens
MCP overhead: 10,209 tokens (5%)  # serena only, hooks for comm
Available work: 189,791 tokens (95%)
Result: Maximum available context
```

## Troubleshooting

### Common Issues

**Issue**: MCPs not disabling
```bash
# Solution: Force disable all
claude mcp disable plane slack-block-mcp playwright serena sequential-thinking
# Verify
claude mcp list --enabled
```

**Issue**: Hooks failing
```bash
# Solution 1: Check configuration
cat ~/.claude-meta/hooks/config.env

# Solution 2: Test webhooks
~/.claude-meta/hooks/communication-hooks.sh slack-post status "Test message"

# Solution 3: Fall back to MCPs
claude mcp enable plane slack-block-mcp
```

**Issue**: Task analysis recommending wrong MCPs
```bash
# Solution: Be more specific in task description
# Instead of: "Fix bug"
# Use: "Fix neural decay calculation in pathway manager"
```

**Issue**: Session not launching in tmux
```bash
# Solution 1: Install tmux
sudo apt install tmux

# Solution 2: Launch without tmux
cd /home/chris/dev/projects/claude/synapse
claude
```

## Contributing

### Adding New MCP Profiles

1. Measure token cost (enable MCP and count initial context)
2. Add to task analyzer knowledge base
3. Define matching keywords
4. Test with example tasks
5. Update documentation

### Improving Task Analysis

1. Analyze historical patterns (`meta-orchestrator.sh history`)
2. Identify common keyword/MCP pairs
3. Add to analyzer
4. Test accuracy
5. Submit PR with results

### Extending Hooks

1. Add new function to `communication-hooks.sh`
2. Update help text
3. Test independently
4. Document usage
5. Add integration examples

## Support

**Questions?**
- Slack: #synapse-meta-orchestrator
- Issues: Create in Plane (SYNAP project)
- Documentation: This directory

**Feedback?**
- Token savings not meeting expectations?
- Need custom MCP profile?
- Hook integration issues?
→ Create issue in Plane with details

---

**Summary**:
- **3 comprehensive guides** (User, Hooks, Developer)
- **3,500+ lines** of documentation
- **68-98% token savings** demonstrated
- **Zero-token communication** alternative
- **Ready for production** use

*Last Updated: 2025-10-02*
