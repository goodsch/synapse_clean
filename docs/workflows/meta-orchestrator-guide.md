# Synapse Meta-Orchestrator Guide

## Overview

The **Meta-Orchestrator** intelligently analyzes Synapse development tasks and optimizes MCP server configuration to save **~50,000 tokens per session** (average 68% reduction).

### Problem

Claude Code loads all MCP servers at startup:
- `plane`: 34,782 tokens
- `slack-block-mcp`: 23,145 tokens
- `serena`: 8,500 tokens
- `sequential-thinking`: 3,200 tokens
- `playwright`: 13,666 tokens
- `context7`: 1,709 tokens
- **Total**: 85,093 tokens before any work!

### Solution

Meta-Orchestrator analyzes your task, recommends only necessary MCPs, and launches optimized sessions.

---

## Quick Start

### 1. Basic Usage (from within Claude Code)

```bash
/meta Fix neural decay calculation in pathway manager
```

This will:
1. Analyze the task (neural processing work)
2. Recommend: `serena`, `sequential-thinking`, `context7`
3. Configure MCPs
4. Launch new tmux session
5. Save ~72,393 tokens!

### 2. Command Line Usage

```bash
# Interactive mode
cd ~/dev/projects/claude/synapse
./.claude-meta/scripts/meta-orchestrator.sh

# Quick mode
./.claude-meta/scripts/meta-orchestrator.sh quick "Implement Cognee relationship handler"

# Analyze only
./.claude-meta/scripts/synapse-task-analyzer.sh "Create Plane issues for 15-layer pipeline"
```

---

## Synapse-Specific MCP Recommendations

### Neural Processing & Knowledge Graph Work
**Keywords**: `neural`, `pathway`, `cognee`, `neo4j`, `relationship`, `decay`, `knowledge graph`

**Recommended MCPs**:
- `serena` (8,500 tokens) - Code navigation for neural processing modules
- `sequential-thinking` (3,200 tokens) - Complex algorithm reasoning
- `context7` (1,709 tokens) - Documentation lookup

**Total**: 13,409 tokens (saves 71,684 tokens / 84%)

### Frontend (NeuroGarden) Development
**Keywords**: `frontend`, `ui`, `neurogarden`, `readest`, `logseq`, `browser`, `test`

**Recommended MCPs**:
- `playwright` (13,666 tokens) - UI testing
- `context7` (1,709 tokens) - Documentation

**Total**: 15,375 tokens (saves 69,718 tokens / 82%)

### Backend API Development
**Keywords**: `api`, `endpoint`, `express`, `server`, `route`, `middleware`

**Recommended MCPs**:
- `serena` (8,500 tokens) - Code navigation
- `context7` (1,709 tokens) - Documentation

**Total**: 10,209 tokens (saves 74,884 tokens / 88%)

### Project Management
**Keywords**: `plane`, `synap`, `issue`, `task`, `epic`, `cycle`, `planning`

**Recommended MCPs**:
- `plane` (34,782 tokens) - SYNAP project integration
- `slack-block-mcp` (23,145 tokens) - Team updates
- `context7` (1,709 tokens) - Documentation

**Total**: 59,636 tokens (saves 25,457 tokens / 30%)

### Team Communication
**Keywords**: `slack`, `notification`, `alert`, `status`, `update`, `channel`

**Recommended MCPs**:
- `slack-block-mcp` (23,145 tokens) - Slack integration
- `context7` (1,709 tokens) - Documentation

**Total**: 24,854 tokens (saves 60,239 tokens / 71%)

---

## Workflow Examples

### Example 1: Neural Decay Optimization
```bash
/meta Optimize temporal decay calculation in pathway manager

# Analysis:
#   Task type: Neural processing + algorithm design
#   Recommended: serena, sequential-thinking, context7
#   Tokens: 13,409 (saves 71,684 / 84%)
#
#   Why:
#   - serena: Navigate pathway_manager.py code
#   - sequential-thinking: Complex decay algorithm reasoning
#   - context7: Lookup biological decay models
```

### Example 2: Cognee Integration Work
```bash
/meta Implement 11 relationship types in Neo4j handler

# Analysis:
#   Task type: Knowledge graph + code implementation
#   Recommended: serena, context7
#   Tokens: 10,209 (saves 74,884 / 88%)
#
#   Why:
#   - serena: Navigate Neo4j handler code
#   - context7: Neo4j relationship documentation
```

### Example 3: SYNAP Issue Creation
```bash
/meta Create Plane epic for 15-layer pipeline optimization

# Analysis:
#   Task type: Project management + team coordination
#   Recommended: plane, slack-block-mcp, context7
#   Tokens: 59,636 (saves 25,457 / 30%)
#
#   Why:
#   - plane: SYNAP project access
#   - slack-block-mcp: Notify team via #synapse-status
#   - context7: Plane API documentation
```

### Example 4: NeuroGarden UI Testing
```bash
/meta Test Readest reader component with Playwright

# Analysis:
#   Task type: Frontend testing
#   Recommended: playwright, context7
#   Tokens: 15,375 (saves 69,718 / 82%)
#
#   Why:
#   - playwright: Browser automation for Readest
#   - context7: Playwright API docs
```

---

## Integration with Synapse Workflow

### 1. Session Start
Every Synapse session should consider using meta-orchestrator:

```bash
# From project root
cd ~/dev/projects/claude/synapse

# Describe your task
/meta <what you're working on>

# Or use interactive mode
./.claude-meta/scripts/meta-orchestrator.sh
```

### 2. Plane Integration
Meta-orchestrator can document task analysis in SYNAP project:

```bash
# After analysis
./.claude-meta/scripts/plane-integration.sh \
  .claude-meta/task-analysis/synapse_task_*.md \
  67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13
```

Creates Plane issue with:
- Task description
- MCP recommendations
- Token savings
- Launch command

### 3. Team Visibility
Analysis files are stored in `.claude-meta/task-analysis/` for team review:

```bash
# View recent analyses
ls -lt .claude-meta/task-analysis/

# Review specific analysis
cat .claude-meta/task-analysis/synapse_task_20251002_143000.md
```

---

## Advanced Features

### 1. History Tracking
```bash
# View analysis history
./.claude-meta/scripts/meta-orchestrator.sh history

# Output:
# [2025-10-02 14:30:22]
#   Task: Fix neural decay calculation
#   MCPs: serena sequential-thinking context7
```

### 2. Usage Statistics
```bash
# See MCP usage patterns
./.claude-meta/scripts/meta-orchestrator.sh stats

# Output:
# MCP Usage Frequency:
#   serena: 45 times (neural processing)
#   plane: 12 times (project management)
#   slack-block-mcp: 8 times (team updates)
```

### 3. Custom Analysis
For complex tasks, use the Synapse-specific analyzer:

```bash
./.claude-meta/scripts/synapse-task-analyzer.sh \
  "Refactor 15-layer pipeline for performance with Cognee optimization"
```

Provides deeper Synapse domain analysis with:
- Neural processing context
- Knowledge graph considerations
- Performance implications

---

## Configuration Files

### MCP Knowledge Base
`.claude-meta/config/mcp-knowledge-base.json`

Defines:
- MCP capabilities for Synapse domain
- Neural processing keywords
- Token costs
- Synapse project metadata (SYNAP ID, channels)

### Task Analysis Storage
`.claude-meta/task-analysis/`

Stores:
- Individual task analyses (markdown)
- Plane integration JSON
- Historical analysis data

### Logs
`.claude-meta/logs/`

Tracks:
- `synapse-analysis-history.log` - All analyses
- Token savings over time
- MCP usage patterns

---

## Best Practices

### 1. Default to Minimal MCPs
```bash
# At project start, disable all heavy MCPs
claude mcp disable plane slack-block-mcp playwright serena sequential-thinking

# Let meta-orchestrator enable only what you need
```

### 2. Use /meta for Each Task
Even for small tasks, the token savings add up:
- Quick bug fix: Save 71k tokens (84%)
- Code review: Save 74k tokens (88%)
- Documentation update: Save 83k tokens (98%)

### 3. Document in Plane for Team
For significant work, create Plane issues from analysis:
```bash
# After meta-orchestrator analysis
./.claude-meta/scripts/plane-integration.sh \
  <analysis_file> \
  67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13
```

### 4. Review History for Patterns
```bash
# Identify which MCPs you actually use
./.claude-meta/scripts/meta-orchestrator.sh stats

# Adjust your default MCP configuration accordingly
```

---

## Troubleshooting

### tmux Not Available
Meta-orchestrator falls back to direct Claude Code launch:
```bash
# Install tmux (recommended)
sudo apt install tmux  # Ubuntu/Debian
```

### Slash Command Not Working
```bash
# Verify command exists and is executable
ls -l ~/dev/projects/claude/synapse/.claude/commands/meta.sh
chmod +x ~/dev/projects/claude/synapse/.claude/commands/meta.sh
```

### Wrong MCPs Recommended
Update keywords in `.claude-meta/config/mcp-knowledge-base.json`:
```json
{
  "mcps": {
    "serena": {
      "keywords": [
        "your", "custom", "keywords"
      ]
    }
  }
}
```

---

## Performance Impact

**Typical Synapse Session**:
- **Default** (all MCPs): 85,093 tokens consumed at startup
- **Optimized** (average): 15,000 tokens consumed
- **Savings**: 70,093 tokens (82%)

**Real-World Example**:
- Task: "Fix authentication bug in API endpoint"
- Recommended: serena + context7 (10,209 tokens)
- Actual work available: 189,791 tokens
- vs. Default: 114,907 tokens available
- **Extra capacity**: 74,884 tokens (65% more!)

---

## Team Adoption

### For Individual Developers
```bash
# Add to your daily workflow
alias synapse-work="cd ~/dev/projects/claude/synapse && ./.claude-meta/scripts/meta-orchestrator.sh"
```

### For Team Coordination
1. **Morning standup**: Use meta-orchestrator to plan day's work
2. **Task kickoff**: Create Plane issues with MCP analysis
3. **Session review**: Check `.claude-meta/logs/` for productivity metrics

### For Project Managers
- Review `meta-orchestrator.sh stats` to understand tool usage
- Use Plane integration to track MCP optimization adoption
- Share token savings metrics in team retrospectives

---

## Support & Resources

- **Full docs**: `.claude-meta/README.md`
- **Quick reference**: `.claude-meta/QUICKSTART.md`
- **Help command**: `./.claude-meta/scripts/meta-orchestrator.sh --help`
- **Synapse CLAUDE.md**: See meta-orchestrator section

---

**Token efficiency = More context for actual work = Better AI assistance** 🧠
