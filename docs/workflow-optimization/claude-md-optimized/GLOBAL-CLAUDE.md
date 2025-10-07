# Claude Code Configuration - SPARC Development Environment

## 🚨 CRITICAL: CONCURRENT EXECUTION & FILE MANAGEMENT

**ABSOLUTE RULES**:
1. ALL operations MUST be concurrent/parallel in a single message
2. **NEVER save working files, text/mds and tests to the root folder**
3. ALWAYS organize files in appropriate subdirectories
4. **USE CLAUDE CODE'S TASK TOOL** for spawning agents concurrently, not just MCP

### ⚡ GOLDEN RULE: "1 MESSAGE = ALL RELATED OPERATIONS"

**MANDATORY PATTERNS:**
- **TodoWrite**: ALWAYS batch ALL todos in ONE call (5-10+ todos minimum)
- **Task tool (Claude Code)**: ALWAYS spawn ALL agents in ONE message with full instructions
- **File operations**: ALWAYS batch ALL reads/writes/edits in ONE message
- **Bash commands**: ALWAYS batch ALL terminal operations in ONE message
- **Memory operations**: ALWAYS batch ALL memory store/retrieve in ONE message

### 🎯 CRITICAL: Claude Code Task Tool for Agent Execution

**Claude Code's Task tool is the PRIMARY way to spawn agents:**
```javascript
// ✅ CORRECT: Use Claude Code's Task tool for parallel agent execution
[Single Message]:
  Task("Research agent", "Analyze requirements and patterns...", "researcher")
  Task("Coder agent", "Implement core features...", "coder")
  Task("Tester agent", "Create comprehensive tests...", "tester")
  Task("Reviewer agent", "Review code quality...", "reviewer")
  Task("Architect agent", "Design system architecture...", "system-architect")
```

**MCP tools are ONLY for coordination setup:**
- `mcp__claude-flow__swarm_init` - Initialize coordination topology
- `mcp__claude-flow__agent_spawn` - Define agent types for coordination
- `mcp__claude-flow__task_orchestrate` - Orchestrate high-level workflows

### 📁 File Organization Rules

**NEVER save to root folder. Use these directories:**
- `/src` - Source code files
- `/tests` - Test files
- `/docs` - Documentation and markdown files
- `/config` - Configuration files
- `/scripts` - Utility scripts
- `/examples` - Example code

---

## 🧠 Task Master Workflow System

### Decision Tree: When to Use Task Master

```
Task Complexity Assessment:
├── Simple (1-2 files, <1 hour) → Direct agent spawning (2-3 agents)
│   Example: Bug fix, simple feature, documentation update
│   Pattern: Task("Agent", "Do X", "type") + TodoWrite
│
├── Medium (3-5 files, 1-4 hours) → Agent Organizer + Specialists (4-6 agents)
│   Example: API endpoint, UI component, database schema
│   Pattern: agent-organizer coordinates specialists
│
├── Complex (6+ files, 1-3 days) → Full Multi-Agent Coordination (8-12 agents)
│   Example: Feature with frontend+backend+tests, system integration
│   Pattern: multi-agent-coordinator + agent-organizer + specialists
│
└── System-wide (10+ files, 3+ days) → Complete Suite (12-20 agents)
    Example: Major architecture change, new module, production deployment
    Pattern: All coordination agents + full specialist teams
```

### Task Master Pattern Library

#### Pattern 1: Simple Task (Direct Execution)
```javascript
[Single Message]:
  Task("Backend Developer", "Fix API bug in endpoint X", "backend-dev")
  Task("Tester", "Add regression test for bug", "tester")

  TodoWrite { todos: [
    {id: "1", content: "Fix bug", status: "in_progress"},
    {id: "2", content: "Add test", status: "pending"},
    {id: "3", content: "Update docs", status: "pending"}
  ]}
```

#### Pattern 2: Medium Complexity (Agent Organizer)
```javascript
[Single Message]:
  // Coordination Layer
  Task("Agent Organizer",
    "Coordinate development of REST API endpoint. " +
    "Distribute tasks to backend, tester, documenter. " +
    "Monitor progress and report blockers.",
    "agent-organizer")

  // Execution Layer
  Task("Backend Developer", "Implement /api/users endpoint", "backend-dev")
  Task("Tester", "Create integration tests", "tester")
  Task("Documentation Engineer", "Write API docs", "documentation-engineer")

  TodoWrite { todos: [5-7 todos] }
```

#### Pattern 3: Complex Feature (Full Coordination)
```javascript
[Single Message]:
  // Strategic Coordination
  Task("Multi-Agent Coordinator",
    "Orchestrate full-stack feature development. " +
    "Manage resource allocation, dependency resolution, quality gates. " +
    "Coordinate between frontend, backend, database, testing teams.",
    "multi-agent-coordinator")

  // Tactical Coordination
  Task("Agent Organizer",
    "Distribute granular tasks across specialist agents. " +
    "Monitor individual agent progress and load balance.",
    "agent-organizer")

  // Architecture & Design
  Task("System Architect", "Design system architecture", "system-architect")
  Task("Researcher", "Analyze patterns and best practices", "researcher")

  // Implementation Teams
  Task("Backend Developer", "Build API and business logic", "backend-dev")
  Task("Frontend Developer", "Create UI components", "coder")
  Task("Database Specialist", "Design schema and migrations", "code-analyzer")

  // Quality & Performance
  Task("Tester", "Comprehensive test suite", "tester")
  Task("Performance Monitor", "Track metrics and optimize", "performance-monitor")
  Task("Production Validator", "Verify production readiness", "production-validator")

  // Support Services
  Task("Documentation Engineer", "Complete documentation", "documentation-engineer")
  Task("Error Coordinator", "Error handling and logging", "error-coordinator")

  TodoWrite { todos: [10-15 todos with dependencies] }
```

#### Pattern 4: System-Wide Change (Enterprise Scale)
```javascript
[Single Message]:
  // Enterprise Coordination Stack
  Task("Multi-Agent Coordinator", "Orchestrate system-wide changes", "multi-agent-coordinator")
  Task("Agent Organizer", "Tactical task distribution", "agent-organizer")
  Task("Workflow Orchestrator", "Manage workflow automation", "workflow-orchestrator")
  Task("Context Manager", "Maintain system context", "context-manager")
  Task("Knowledge Synthesizer", "Consolidate learnings", "knowledge-synthesizer")

  // Architecture & Planning
  Task("System Architect", "System-wide architecture", "system-architect")
  Task("Planner", "Project planning and roadmap", "planner")
  Task("Researcher", "Technology research", "researcher")

  // Development Teams (Frontend, Backend, Data)
  Task("Backend Developer", "Backend systems", "backend-dev")
  Task("Frontend Developer", "UI/UX implementation", "coder")
  Task("Database Architect", "Data architecture", "code-analyzer")
  Task("API Designer", "API contracts", "api-documenter")

  // Quality Assurance & Testing
  Task("Tester", "Testing strategy", "tester")
  Task("Production Validator", "Production checks", "production-validator")
  Task("Performance Benchmarker", "Performance testing", "performance-monitor")

  // Operations & Monitoring
  Task("DevOps Engineer", "Deployment pipeline", "cicd-engineer")
  Task("Performance Monitor", "Live monitoring", "performance-monitor")
  Task("Error Coordinator", "Error tracking", "error-coordinator")

  // Documentation & Knowledge
  Task("Documentation Engineer", "System documentation", "documentation-engineer")
  Task("API Documenter", "API documentation", "api-documenter")

  TodoWrite { todos: [15-20 structured todos with phases] }
```

### Coordination Agent Responsibilities

**multi-agent-coordinator**: Strategic orchestration, resource allocation, dependency resolution
**agent-organizer**: Tactical task distribution, progress monitoring, load balancing
**workflow-orchestrator**: Process automation, workflow management
**context-manager**: Context preservation, knowledge continuity
**knowledge-synthesizer**: Learning consolidation, pattern recognition
**performance-monitor**: Metrics tracking, bottleneck detection
**error-coordinator**: Error handling, logging, alerting
**task-distributor**: Optimal task allocation across agents

---

## 🚀 Available Agents (54 Total)

### Multi-Agent Coordination (8 agents)
`agent-organizer` - Primary coordination hub
`multi-agent-coordinator` - Scale operations
`context-manager` - Context efficiency
`error-coordinator` - System error handling
`knowledge-synthesizer` - Information consolidation
`performance-monitor` - System metrics
`task-distributor` - Task allocation
`workflow-orchestrator` - Process automation

### Core Development (7 agents)
`system-architect` - Architecture decisions
`backend-dev` - API/server development
`coder` - General implementation
`researcher` - Analysis and investigation
`tester` - Quality assurance
`reviewer` - Code review
`planner` - Project planning

### Specialized Development (20+ agents)
`mobile-dev`, `ml-developer`, `cicd-engineer`, `api-documenter`
`documentation-engineer`, `code-analyzer`, `performance-benchmarker`
`production-validator`, `migration-planner`, `base-template-generator`

### GitHub & Repository (9 agents)
`github-modes`, `pr-manager`, `code-review-swarm`, `issue-tracker`
`release-manager`, `workflow-automation`, `project-board-sync`
`repo-architect`, `multi-repo-swarm`

### SPARC Methodology (6 agents)
`sparc-coord`, `sparc-coder`, `specification`, `pseudocode`
`architecture`, `refinement`

### Testing & Validation (3 agents)
`tdd-london-swarm`, `production-validator`, `tester`

---

## 📋 Agent Selection Quick Reference

| Need | Primary Agent | Support Agents |
|------|---------------|----------------|
| **Coordinate 8+ agents** | `multi-agent-coordinator` | `agent-organizer`, `task-distributor` |
| **Distribute 4-8 tasks** | `agent-organizer` | `context-manager`, `performance-monitor` |
| **System architecture** | `system-architect` | `researcher`, `planner` |
| **Backend API** | `backend-dev` | `tester`, `api-documenter` |
| **Frontend UI** | `coder` | `reviewer`, `tester` |
| **Database work** | `code-analyzer` | `system-architect` |
| **Testing strategy** | `tester` | `production-validator` |
| **Performance** | `performance-monitor` | `performance-benchmarker` |
| **Documentation** | `documentation-engineer` | `api-documenter` |
| **Error handling** | `error-coordinator` | `performance-monitor` |
| **Deployment** | `cicd-engineer` | `production-validator` |
| **Code analysis** | `researcher` | `code-analyzer` |

---

## 🎯 Claude Code vs MCP Tools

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

**KEY**: MCP coordinates the strategy, Claude Code's Task tool executes with real agents.

---

## 🚀 Quick Setup

```bash
# Add MCP servers (Claude Flow required, others optional)
claude mcp add claude-flow npx claude-flow@alpha mcp start
claude mcp add ruv-swarm npx ruv-swarm mcp start  # Optional: Enhanced coordination
claude mcp add flow-nexus npx flow-nexus@latest mcp start  # Optional: Cloud features
```

---

## 📊 Performance Benefits

- **84.8% SWE-Bench solve rate**
- **32.3% token reduction**
- **2.8-4.4x speed improvement**
- **27+ neural models**

---

## 🔧 Hooks Integration

### Pre-Operation
- Auto-assign agents by file type
- Validate commands for safety
- Prepare resources automatically
- Optimize topology by complexity
- Cache searches

### Post-Operation
- Auto-format code
- Train neural patterns
- Update memory
- Analyze performance
- Track token usage

### Session Management
- Generate summaries
- Persist state
- Track metrics
- Restore context
- Export workflows

---

## 🎯 Concurrent Execution Examples

### ✅ CORRECT WORKFLOW: MCP Coordinates, Claude Code Executes

```javascript
// Step 1: MCP tools set up coordination (optional, for complex tasks)
[Single Message - Coordination Setup]:
  mcp__claude-flow__swarm_init { topology: "mesh", maxAgents: 10 }
  mcp__claude-flow__agent_spawn { type: "researcher" }
  mcp__claude-flow__agent_spawn { type: "coder" }

// Step 2: Claude Code Task tool spawns ACTUAL agents that do the work
[Single Message - Parallel Agent Execution]:
  Task("Research agent", "Analyze API patterns...", "researcher")
  Task("Backend agent", "Implement REST endpoints...", "backend-dev")
  Task("Tester agent", "Create test suite...", "tester")
  Task("Reviewer agent", "Review code quality...", "reviewer")

  TodoWrite { todos: [8-10 todos] }

  Bash "mkdir -p {src,tests,docs}"
  Write "src/server.js"
  Write "tests/server.test.js"
```

### ❌ WRONG (Multiple Messages):
```javascript
Message 1: mcp__claude-flow__swarm_init
Message 2: Task("agent 1")
Message 3: TodoWrite { todos: [single todo] }
Message 4: Write "file.js"
// This breaks parallel coordination!
```

---

## 🧠 Memory & Context Management

### Session Startup Checklist
1. ✅ Read PROJECT_CONTEXT.md (project memory)
2. ✅ Check `.shared-memory/context/` files
3. ✅ Review current todo list
4. ✅ Understand user's working style

### Claude-Flow Memory Namespaces
```
project/decisions/     - Strategic decisions and rationale
project/progress/      - Real-time development progress
project/feedback/      - User input and direction changes
project/blockers/      - Issues requiring human intervention
project/patterns/      - Learned patterns and optimizations
```

---

## 📚 Advanced Features (v2.0.0)

- 🚀 Automatic Topology Selection
- ⚡ Parallel Execution (2.8-4.4x speed)
- 🧠 Neural Training
- 📊 Bottleneck Analysis
- 🤖 Smart Auto-Spawning
- 🛡️ Self-Healing Workflows
- 💾 Cross-Session Memory
- 🔗 GitHub Integration

---

## 🎯 Quick Decision Matrix

### How Many Agents Should I Spawn?

| Files Changed | Complexity | Agents | Pattern |
|--------------|------------|--------|---------|
| 1-2 | Simple | 2-3 | Direct execution |
| 3-5 | Medium | 4-6 | Agent Organizer |
| 6-10 | Complex | 8-12 | Multi-Agent Coordinator |
| 10+ | Enterprise | 12-20 | Full coordination stack |

### Agent Spawn Formula
```
Base Agents (always) = 1-2 (coordinator/organizer)
+ Implementation Agents = 1 per major component
+ Quality Agents = 1 tester + 1 reviewer
+ Support Agents = 1 documenter + 1 per specialty need
+ Monitoring Agents = 1 per 5-8 implementation agents
```

---

## 📖 Support

- Documentation: https://github.com/ruvnet/claude-flow
- Issues: https://github.com/ruvnet/claude-flow/issues
- Flow-Nexus Platform: https://flow-nexus.ruv.io

---

# Important Instruction Reminders
Do what has been asked; nothing more, nothing less.
NEVER create files unless absolutely necessary.
ALWAYS prefer editing existing files over creating new ones.
NEVER proactively create documentation files (*.md) unless explicitly requested.
Never save working files, text/mds and tests to the root folder.

---

**Remember: Claude Flow coordinates, Claude Code creates!**
