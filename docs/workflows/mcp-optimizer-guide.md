# MCP Optimizer Guide

## Overview

The MCP Optimizer intelligently analyzes your tasks and enables only the required MCP servers, reducing token overhead by up to **98%** (from 85k to 2k tokens for simple tasks).

## Problem Statement

By default, all 9 MCP servers are loaded at startup:

```
serena:               8,500 tokens
plane:               34,782 tokens
slack-block-mcp:     23,145 tokens
claude-flow:          3,200 tokens
ruv-swarm:            4,100 tokens
context7:             1,709 tokens
playwright:          13,666 tokens
sequential-thinking:  3,200 tokens
task-master-ai:       2,800 tokens
─────────────────────────────────
TOTAL:               85,093 tokens
```

This means **before you even start working**, 85k tokens are consumed just loading MCP definitions.

## Solution: Intelligent MCP Selection

The optimizer analyzes your task and enables only required MCPs:

| Task Type | MCPs Enabled | Token Usage | Savings |
|-----------|--------------|-------------|---------|
| **Backend API development** | serena, context7 | 10,209 | 74,884 (88%) |
| **Frontend UI work** | serena, playwright, context7 | 23,875 | 61,218 (72%) |
| **Neural processing** | serena, sequential-thinking, context7 | 13,409 | 71,684 (84%) |
| **Database work** | serena, context7 | 10,209 | 74,884 (88%) |
| **Project management** | plane, slack-block-mcp, context7 | 59,636 | 25,457 (30%) |
| **Quick bug fix** | context7 | 1,709 | 83,384 (98%) |

## Usage

### Command Line Interface

```bash
# Analyze and optimize for specific task
./scripts/mcp-optimizer.sh "Fix neural decay calculation in pathway manager"

# Use predefined profile
./scripts/mcp-optimizer.sh --profile backend

# Analyze without changing configuration
./scripts/mcp-optimizer.sh --analyze "Add Slack notifications"

# List available profiles
./scripts/mcp-optimizer.sh --list-profiles

# Show current MCP configuration and token usage
./scripts/mcp-optimizer.sh --current

# Restore previous configuration
./scripts/mcp-optimizer.sh --restore

# Reset to full configuration
./scripts/mcp-optimizer.sh --reset
```

### Claude Code Slash Command

```bash
# From within Claude Code
/mcp-optimize Fix neural decay calculation

# Use profile
/mcp-optimize --profile backend

# Show current usage
/mcp-optimize --current
```

### Integration with Meta-Orchestrator

The MCP optimizer is automatically called by the Meta-Orchestrator:

```bash
# Meta-Orchestrator analyzes task and optimizes MCPs
/meta "Fix neural decay calculation"

# Next-step selector also uses optimizer
/next
```

## Available Profiles

### minimal (~2k tokens)
**MCPs**: context7
**Use for**: Quick documentation lookups, simple queries

### backend (~10k tokens)
**MCPs**: serena, context7
**Use for**: API development, backend logic, database queries

### frontend (~24k tokens)
**MCPs**: serena, playwright, context7
**Use for**: UI development, browser testing, component work

### neural (~13k tokens)
**MCPs**: serena, sequential-thinking, context7
**Use for**: Neural processing, complex algorithms, reasoning tasks

### database (~10k tokens)
**MCPs**: serena, context7
**Use for**: Schema design, migrations, database optimization

### communication (~58k tokens)
**MCPs**: plane, slack-block-mcp, context7
**Use for**: Project management, team notifications, issue tracking

### planning (~41k tokens)
**MCPs**: plane, task-master-ai, sequential-thinking, context7
**Use for**: Project planning, task breakdown, strategic work

### full (~85k tokens)
**MCPs**: All 9 MCPs
**Use for**: Complex multi-domain tasks requiring all tools

## How It Works

### 1. Task Analysis Engine

The optimizer uses keyword matching to score each MCP:

```javascript
// Example: "Fix neural decay calculation in pathway manager"

Keywords detected:
- "neural"     → serena (code navigation)
- "calculation" → sequential-thinking (complex logic)
- "pathway"    → serena (code navigation)
- "manager"    → serena (code navigation)

Scores:
- serena: 3 matches
- sequential-thinking: 1 match
- context7: always included (default)

Result: Enable serena, sequential-thinking, context7 (~13k tokens)
```

### 2. Dependency Resolution

Some MCPs depend on others:

```javascript
Dependencies:
- ruv-swarm requires → claude-flow
- Everything works with → context7 (always included)

Example:
If task requires ruv-swarm:
  → Enable ruv-swarm (4,100 tokens)
  → Enable claude-flow (3,200 tokens) [dependency]
  → Enable context7 (1,709 tokens) [default]
Total: 9,009 tokens
```

### 3. Configuration Generation

The optimizer generates a minimal `.mcp.json`:

```json
{
  "mcpServers": {
    "serena": {
      "command": "npx",
      "args": ["-y", "@plutus-solutions/serena-mcp"]
    },
    "context7": {
      "command": "npx",
      "args": ["-y", "@upshift-dev/context7-mcp@latest"]
    }
  }
}
```

### 4. Backup and Restore

Before making changes:
- Current config saved to `.mcp.json.backup`
- Can restore anytime with `--restore` flag
- Original config preserved

## Keyword Matching

The optimizer recognizes these keywords for each MCP:

| MCP | Keywords |
|-----|----------|
| **serena** | code, navigate, symbol, method, class, function, refactor, surgical, edit |
| **plane** | project, issue, track, task, management, plane, synap |
| **slack-block-mcp** | slack, communication, notify, update, team, channel, message |
| **claude-flow** | swarm, agent, coordinate, orchestrate, workflow |
| **ruv-swarm** | swarm, coordination, topology, mesh, hierarchy |
| **context7** | documentation, library, api, reference, docs |
| **playwright** | browser, test, ui, frontend, automation, selenium |
| **sequential-thinking** | complex, reasoning, algorithm, logic, decision, multi-step |
| **task-master-ai** | taskmaster, todo, checklist, prd |

## Examples

### Example 1: Backend API Development

```bash
$ ./scripts/mcp-optimizer.sh "Add authentication endpoint to user API"

[INFO] Analyzing task: Add authentication endpoint to user API
[INFO]   serena: score 1 (keywords: code)
[INFO]   context7: always included
[SUCCESS] Analysis complete
[INFO] Required MCPs: serena context7
[INFO] Token usage: 10209 / 85093 (88% savings)

{
  "required_mcps": ["serena", "context7"],
  "enabled_tokens": 10209,
  "total_tokens": 85093,
  "saved_tokens": 74884,
  "saved_percent": 88
}

[SUCCESS] Configuration optimized!
[WARNING] Restart Claude Code for changes to take effect
```

### Example 2: Frontend Testing

```bash
$ ./scripts/mcp-optimizer.sh "Fix failing Playwright tests in login component"

[INFO] Analyzing task: Fix failing Playwright tests in login component
[INFO]   serena: score 2 (keywords: code, function)
[INFO]   playwright: score 2 (keywords: playwright, test)
[INFO]   context7: always included
[SUCCESS] Analysis complete
[INFO] Required MCPs: serena playwright context7
[INFO] Token usage: 23875 / 85093 (72% savings)

[SUCCESS] Configuration optimized!
```

### Example 3: Project Management

```bash
$ ./scripts/mcp-optimizer.sh --profile communication

[INFO] Backed up current configuration to .mcp.json.backup
[SUCCESS] Loaded profile: communication
[INFO] Approximate token usage: 59636
[WARNING] Restart Claude Code for changes to take effect
```

### Example 4: Quick Bug Fix

```bash
$ ./scripts/mcp-optimizer.sh "Check documentation for Express middleware"

[INFO] Analyzing task: Check documentation for Express middleware
[INFO]   context7: always included
[SUCCESS] Analysis complete
[INFO] Required MCPs: context7
[INFO] Token usage: 1709 / 85093 (98% savings)

[SUCCESS] Configuration optimized!
```

## Integration Workflows

### Standalone Usage

```bash
# 1. Analyze your task
./scripts/mcp-optimizer.sh "Your task description"

# 2. Restart Claude Code
# Exit current session and restart

# 3. Work with optimized MCPs
# Only necessary tools are loaded
```

### With Meta-Orchestrator

```bash
# Meta-orchestrator handles everything
/meta "Fix neural decay calculation"

# Automatically:
# 1. Analyzes task
# 2. Optimizes MCPs
# 3. Launches tmux session
# 4. Provides development plan
```

### With Next-Step Selector

```bash
# Next-step identifies task and optimizes
/next

# Automatically:
# 1. Finds highest-priority task
# 2. Optimizes MCPs
# 3. Launches session
# 4. Ready to work
```

## Best Practices

### 1. Use Profiles for Common Tasks

Instead of analyzing every time:

```bash
# Create custom profiles for your common workflows
cp .mcp-profiles/backend.json .mcp-profiles/my-api-work.json
# Edit to add/remove MCPs
```

### 2. Restore When Unsure

If task scope changes during work:

```bash
# Restore full configuration
./scripts/mcp-optimizer.sh --reset

# Or restore previous
./scripts/mcp-optimizer.sh --restore
```

### 3. Check Current Usage

Periodically verify token usage:

```bash
./scripts/mcp-optimizer.sh --current
```

### 4. Combine with Meta-Orchestrator

For maximum efficiency:

```bash
# Let meta-orchestrator handle optimization
/meta "Complex multi-domain task"
```

## Performance Impact

### Token Savings by Task Complexity

| Complexity | Default | Optimized | Typical Savings |
|------------|---------|-----------|-----------------|
| **Simple** | 85k | 2-10k | 75-83k (88-98%) |
| **Medium** | 85k | 10-25k | 60-75k (71-88%) |
| **Complex** | 85k | 25-60k | 25-60k (29-71%) |
| **Multi-domain** | 85k | 60-85k | 0-25k (0-29%) |

### Real-World Examples

**Before Optimization:**
```
User: Fix bug in authentication
Claude: [Loads all 9 MCPs = 85k tokens]
Available for work: 115k tokens (of 200k)
```

**After Optimization:**
```
User: Fix bug in authentication
Claude: [Loads serena + context7 = 10k tokens]
Available for work: 190k tokens (of 200k)
Result: 75k more tokens for actual work!
```

## Troubleshooting

### MCP Not Loading

If required MCP isn't loading:

```bash
# Check if MCP is in profile
./scripts/mcp-optimizer.sh --current

# Add missing MCP manually
# Edit .mcp.json to add MCP configuration

# Or use full profile
./scripts/mcp-optimizer.sh --profile full
```

### Configuration Corrupted

If `.mcp.json` becomes corrupted:

```bash
# Restore from backup
./scripts/mcp-optimizer.sh --restore

# Or reset to full
./scripts/mcp-optimizer.sh --reset
```

### Task Analysis Wrong

If optimizer selects wrong MCPs:

```bash
# Use explicit profile
./scripts/mcp-optimizer.sh --profile backend

# Or update keywords in script
# Edit scripts/mcp-optimizer.sh
# Modify MCP_KEYWORDS array
```

## Advanced Usage

### Creating Custom Profiles

```bash
# Copy existing profile
cp .mcp-profiles/backend.json .mcp-profiles/my-custom.json

# Edit to add/remove MCPs
nano .mcp-profiles/my-custom.json

# Use custom profile
./scripts/mcp-optimizer.sh --profile my-custom
```

### Analyzing Without Changes

```bash
# See what would be enabled without changing config
./scripts/mcp-optimizer.sh --analyze "Your task"

# Review output and decide
# Then apply manually or use profile
```

### Token Budget Planning

```bash
# For 200k context window:
# - 85k default MCPs = 115k available
# - 10k optimized MCPs = 190k available
# - Difference = 75k more tokens for work

# Plan complex tasks:
# 1. Estimate task complexity
# 2. Calculate token needs
# 3. Optimize MCPs accordingly
# 4. Monitor usage during work
```

## See Also

- **Meta-Orchestrator Guide**: `docs/workflows/meta-orchestrator-guide.md`
- **Next-Step Selector**: `.claude-meta/scripts/next-step-selector.sh`
- **Slash Commands**: `.claude/commands/mcp-optimize.md`
- **MCP Profiles**: `.mcp-profiles/`

## Summary

The MCP Optimizer provides:

✅ **Up to 98% token savings** for simple tasks
✅ **Automatic task analysis** via keyword matching
✅ **Dependency resolution** for complex requirements
✅ **Predefined profiles** for common workflows
✅ **Backup and restore** for safety
✅ **Integration** with meta-orchestrator and next-step selector
✅ **Flexible usage** via CLI, slash commands, or automation

**Result**: More tokens available for actual development work!
