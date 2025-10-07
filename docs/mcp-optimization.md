# MCP Meta-Orchestrator Optimization Guide

**Complete guide to MCP tools, Claude Code Task execution, and multi-agent coordination patterns.**

---

## Table of Contents

1. [MCP vs Claude Code Architecture](#mcp-vs-claude-code-architecture)
2. [MCP Tool Categories](#mcp-tool-categories)
3. [Agent Execution Flow](#agent-execution-flow)
4. [Coordination Protocol](#coordination-protocol)
5. [Hooks Integration](#hooks-integration)
6. [Performance Optimization](#performance-optimization)
7. [Quick Setup](#quick-setup)
8. [Advanced Features](#advanced-features)

---

## MCP vs Claude Code Architecture

### Claude Code Handles ALL EXECUTION:
- **Task tool**: Spawn and run agents concurrently for actual work
- File operations (Read, Write, Edit, MultiEdit, Glob, Grep)
- Code generation and programming
- Bash commands and system operations
- Implementation work
- Project navigation and analysis
- TodoWrite and task management
- Git operations
- Package management
- Testing and debugging

### MCP Tools ONLY COORDINATE:
- Swarm initialization (topology setup)
- Agent type definitions (coordination patterns)
- Task orchestration (high-level planning)
- Memory management
- Neural features
- Performance tracking
- GitHub integration

**KEY PRINCIPLE**: MCP coordinates the strategy, Claude Code's Task tool executes with real agents.

---

## MCP Tool Categories

### Coordination
- `swarm_init` - Initialize coordination topology
- `agent_spawn` - Define agent types for coordination
- `task_orchestrate` - Orchestrate high-level workflows

### Monitoring
- `swarm_status` - Check swarm health
- `agent_list` - List active agents
- `agent_metrics` - Agent performance metrics
- `task_status` - Task execution status
- `task_results` - Task completion results

### Memory & Neural
- `memory_usage` - Memory consumption tracking
- `neural_status` - Neural model status
- `neural_train` - Train neural patterns
- `neural_patterns` - View learned patterns

### GitHub Integration
- `github_swarm` - GitHub swarm coordination
- `repo_analyze` - Repository analysis
- `pr_enhance` - Pull request enhancement
- `issue_triage` - Issue prioritization
- `code_review` - Automated code review

### System
- `benchmark_run` - Performance benchmarking
- `features_detect` - Feature detection
- `swarm_monitor` - Real-time swarm monitoring

### Flow-Nexus MCP Tools (Optional Advanced Features)

Flow-Nexus extends MCP capabilities with 70+ cloud-based orchestration tools:

**Key MCP Tool Categories:**
- **Swarm & Agents**: `swarm_init`, `swarm_scale`, `agent_spawn`, `task_orchestrate`
- **Sandboxes**: `sandbox_create`, `sandbox_execute`, `sandbox_upload` (cloud execution)
- **Templates**: `template_list`, `template_deploy` (pre-built project templates)
- **Neural AI**: `neural_train`, `neural_patterns`, `seraphina_chat` (AI assistant)
- **GitHub**: `github_repo_analyze`, `github_pr_manage` (repository management)
- **Real-time**: `execution_stream_subscribe`, `realtime_subscribe` (live monitoring)
- **Storage**: `storage_upload`, `storage_list` (cloud file management)

**Authentication Required:**
- Register: `mcp__flow-nexus__user_register` or `npx flow-nexus@latest register`
- Login: `mcp__flow-nexus__user_login` or `npx flow-nexus@latest login`
- Access 70+ specialized MCP tools for advanced orchestration

---

## Agent Execution Flow

### The Correct Pattern

1. **Optional**: Use MCP tools to set up coordination topology
2. **REQUIRED**: Use Claude Code's Task tool to spawn agents that do actual work
3. **REQUIRED**: Each agent runs hooks for coordination
4. **REQUIRED**: Batch all operations in single messages

### Example: Full-Stack Development

```javascript
// Step 1: MCP tools set up coordination (optional, for complex tasks)
[Single Message - Coordination Setup]:
  mcp__claude-flow__swarm_init { topology: "mesh", maxAgents: 6 }
  mcp__claude-flow__agent_spawn { type: "researcher" }
  mcp__claude-flow__agent_spawn { type: "coder" }
  mcp__claude-flow__agent_spawn { type: "tester" }

// Step 2: Claude Code Task tool spawns ACTUAL agents that do the work
[Single Message - Parallel Agent Execution]:
  Task("Backend Developer", "Build REST API with Express. Use hooks for coordination.", "backend-dev")
  Task("Frontend Developer", "Create React UI. Coordinate with backend via memory.", "coder")
  Task("Database Architect", "Design PostgreSQL schema. Store schema in memory.", "code-analyzer")
  Task("Test Engineer", "Write Jest tests. Check memory for API contracts.", "tester")
  Task("DevOps Engineer", "Setup Docker and CI/CD. Document in memory.", "cicd-engineer")
  Task("Security Auditor", "Review authentication. Report findings via hooks.", "reviewer")

  // All todos batched together
  TodoWrite { todos: [...8-10 todos...] }

  // All file operations together
  Write "backend/server.js"
  Write "frontend/App.jsx"
  Write "database/schema.sql"
```

### Example: Direct Agent Spawning (Simple Tasks)

```javascript
[Single Message - Parallel Agent Execution]:
  // Spawn agents directly with Claude Code Task tool
  Task("Research agent", "Analyze API patterns using Serena", "researcher")
  Task("Backend agent", "Implement REST endpoints", "backend-dev")
  Task("Tester agent", "Create test suite", "tester")
  Task("Reviewer agent", "Review code quality", "reviewer")

  TodoWrite { todos: [8-10 todos] }

  Bash "mkdir -p {src,tests,docs}"
  Write "src/server.js"
  Write "tests/server.test.js"
```

### ❌ WRONG (Multiple Messages):
```javascript
Message 1: Task("agent 1")
Message 2: TodoWrite { todos: [single todo] }
Message 3: Write "file.js"
// This breaks parallel coordination!
```

---

## Coordination Protocol

### Every Agent Spawned via Task Tool MUST:

**1️⃣ BEFORE Work:**
```bash
npx claude-flow@alpha hooks pre-task --description "[task]"
npx claude-flow@alpha hooks session-restore --session-id "swarm-[id]"
```

**2️⃣ DURING Work:**
```bash
npx claude-flow@alpha hooks post-edit --file "[file]" --memory-key "swarm/[agent]/[step]"
npx claude-flow@alpha hooks notify --message "[what was done]"
```

**3️⃣ AFTER Work:**
```bash
npx claude-flow@alpha hooks post-task --task-id "[task]"
npx claude-flow@alpha hooks session-end --export-metrics true
```

---

## Hooks Integration

### Pre-Operation Hooks
- Auto-assign agents by file type
- Validate commands for safety
- Prepare resources automatically
- Optimize topology by complexity
- Cache searches

### Post-Operation Hooks
- Auto-format code
- Train neural patterns
- Update memory
- Analyze performance
- Track token usage

### Session Management Hooks
- Generate summaries
- Persist state
- Track metrics
- Restore context
- Export workflows

---

## Performance Optimization

### Proven Performance Gains

- **84.8% SWE-Bench solve rate** with proper concurrent patterns
- **32.3% token reduction** by eliminating redundant context loading
- **2.8-4.4x faster execution** through parallel agent coordination
- **68% fewer command retries** when batching is enforced
- **27+ neural models** for pattern recognition

### Performance Monitoring

**Watch for violations:**
- Multiple messages within 5 seconds = likely batching failure
- Repeated todo updates instead of single batch = wrong pattern
- Sequential agent spawning instead of parallel = performance loss

### Optimization Checklist

✅ Batch all related operations in single messages
✅ Use Claude Code Task tool for parallel agent spawning
✅ Implement hooks for coordination
✅ Monitor memory usage and neural patterns
✅ Train patterns from successful executions
✅ Cache search results
✅ Enable auto-formatting

---

## Quick Setup

### Essential MCP Servers

```bash
# Task tracking and management
claude mcp add taskmaster-ai npx taskmaster-ai

# Code intelligence (if available)
claude mcp add serena

# Documentation lookup
claude mcp add context7

# Claude Flow orchestration
claude mcp add claude-flow npx claude-flow@alpha mcp start
```

### Optional but Useful

```bash
# Browser automation
claude mcp add playwright

# Complex reasoning
claude mcp add sequential-thinking

# Flow-Nexus advanced features (requires registration)
claude mcp add flow-nexus npx flow-nexus@latest mcp start
```

### Verification

```bash
# Check MCP server status
claude mcp list

# Test Claude Flow hooks
npx claude-flow@alpha hooks --help

# Verify neural models
npx claude-flow@alpha neural status
```

---

## Advanced Features

### v2.0.0 Features

- 🚀 **Automatic Topology Selection** - AI-driven topology optimization
- ⚡ **Parallel Execution** - 2.8-4.4x speed improvement
- 🧠 **Neural Training** - Pattern learning from successful executions
- 📊 **Bottleneck Analysis** - Automatic performance profiling
- 🤖 **Smart Auto-Spawning** - Intelligent agent allocation
- 🛡️ **Self-Healing Workflows** - Automatic error recovery
- 💾 **Cross-Session Memory** - Context preservation across sessions
- 🔗 **GitHub Integration** - Native repository coordination

### Memory & Context Management

#### Session Startup Checklist
1. ✅ Read PROJECT_CONTEXT.md (project memory)
2. ✅ Check `.shared-memory/context/` files
3. ✅ Review current todo list
4. ✅ Understand user's working style

#### Serena Memory Management
```bash
# Store architectural decisions
mcp__serena__write_memory({
  memory_name: "decision-name-2025-10-03",
  content: "Decision details and rationale"
})

# Read stored memories
mcp__serena__read_memory({ memory_file_name: "decision-name-2025-10-03.md" })

# List available memories
mcp__serena__list_memories()
```

---

## Integration Tips

### Best Practices

1. **Start Simple**: Begin with basic swarm init for complex tasks
2. **Scale Gradually**: Add agents as complexity increases
3. **Use Memory**: Leverage memory for context sharing between agents
4. **Monitor Progress**: Regularly check swarm status and agent metrics
5. **Train Patterns**: Learn from successful executions
6. **Enable Hooks**: Automate coordination with hooks
7. **GitHub First**: Use GitHub tools for repository operations

### Common Patterns

**Simple Task (2-3 agents)**: Direct Task tool spawning
**Medium Task (4-6 agents)**: Optional MCP init + Task tool execution
**Complex Task (8-12 agents)**: MCP coordination + Task tool execution + hooks
**Enterprise Scale (12-20 agents)**: Full MCP topology + parallel execution + neural training

---

## Support & Resources

- **Documentation**: https://github.com/ruvnet/claude-flow
- **Issues**: https://github.com/ruvnet/claude-flow/issues
- **Flow-Nexus Platform**: https://flow-nexus.ruv.io
- **Advanced Workflows**: See [Advanced Workflow Patterns](advanced-workflows.md)
- **Command Registry**: See [Command Registry Guide](command-registry-guide.md)

---

**Remember: Claude Flow coordinates, Claude Code creates!**
