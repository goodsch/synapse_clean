# CLAUDE.md - Synapse Project Configuration

This file provides guidance to Claude Code (claude.ai/code) when working with the Synapse repository.

# Synapse - Autonomous Neural Coordination System

## Project Overview

Synapse is an advanced neural network coordination system with comprehensive 15-layer processing pipeline, knowledge graph integration, and multi-agent orchestration.

**Core Modules:**
1. **Cortex** - 15-layer neural processing engine (ingestion → consolidation)
2. **NeuroGarden** - Reader, explorer, and note-taking environment (Readest + Logseq)

**Technology Stack:** Node.js 16+, Express.js, Socket.io, PostgreSQL, Neo4j, Qdrant, Redis, Jest, ESLint

---

## 🚨 CRITICAL RULES (READ FIRST)

### **1. ALWAYS SPAWN COMMUNICATION AGENTS FIRST**

**🔴 ABSOLUTE REQUIREMENT - NO EXCEPTIONS:**

For ANY work (including small changes), your FIRST message MUST spawn:

```javascript
// ✅ REQUIRED PATTERN - Start EVERY task with this:
[First Message]:
  // 1. Slack Communication Agent (MANDATORY FIRST)
  Task("Slack Communication Agent",
    "Monitor work and post updates to Slack using mcp__slack-block-mcp__* tools. " +
    "Channels: #synapse-status (updates), #synapse-alerts (blockers), #synapse-wins (completions). " +
    "Use interactive blocks for visibility.",
    "general-purpose")

  // 2. Plane Project Manager (MANDATORY SECOND)
  Task("Plane Project Manager",
    "Create/update Plane issues using mcp__plane__* tools. " +
    "Project ID: 67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13. " +
    "Track work in Backlog/Todo/In Progress/Done states.",
    "planner")

  // 3. Then your work agents
  Task("Specialized Agent", "Do the actual work...", "agent-type")
```

**NO EXCEPTIONS FOR:**
- ❌ Quick fixes
- ❌ Simple changes
- ❌ Code reviews
- ❌ Analysis tasks
- ❌ "Just looking around"

### **2. CONCURRENT EXECUTION (1 MESSAGE = ALL OPERATIONS)**

**MANDATORY PATTERNS:**
- **TodoWrite**: Batch 5-10+ todos in ONE call
- **Task spawning**: ALL agents in ONE message
- **File operations**: ALL reads/writes/edits in ONE message
- **Bash commands**: ALL terminal ops in ONE message

```javascript
// ✅ CORRECT: Everything in one message
[Single Message]:
  Task("Slack Agent", "Update #synapse-status", "general-purpose")
  Task("Plane PM", "Track in SYNAP-XXX", "planner")
  Task("Backend Dev", "Implement feature", "backend-dev")
  Task("Tester", "Create tests", "tester")

  TodoWrite { todos: [8-10 todos] }

  Write "src/file1.js"
  Write "src/file2.js"
  Write "tests/test.js"

  Bash "mkdir -p {src,tests,docs} && npm test"

// ❌ WRONG: Multiple messages
Message 1: Task("Agent 1")
Message 2: TodoWrite
Message 3: Write "file.js"
```

### **3. FILE ORGANIZATION**

**NEVER save to root folder. Use:**
- `/src` - Source code
- `/tests` - Test files
- `/docs` - Documentation
- `/config` - Configuration
- `/scripts` - Automation scripts

---

## 🧠 Serena MCP - Semantic Code Intelligence

**Already installed and active!** Use for surgical code operations.

### **When to Use Serena vs. Standard Tools**

| Task | Tool | Why |
|------|------|-----|
| **Explore file structure** | `mcp__serena__get_symbols_overview` | See all classes/methods instantly |
| **Find specific code** | `mcp__serena__find_symbol` | Navigate by name, not text search |
| **Track usage** | `mcp__serena__find_referencing_symbols` | Find who calls this code |
| **Update methods** | `mcp__serena__replace_symbol_body` | Change one method, not whole file |
| **Add code precisely** | `mcp__serena__insert_after_symbol` | Insert at exact location |
| **Advanced search** | `mcp__serena__search_for_pattern` | Regex with file filtering |
| **Store knowledge** | `mcp__serena__write_memory` | Persist decisions/patterns |

### **Serena Quick Reference**

```javascript
// ✅ Explore file structure first
mcp__serena__get_symbols_overview({
  relative_path: "src/cortex/services/knowledge_graph.py"
})

// ✅ Find specific method
mcp__serena__find_symbol({
  name_path: "KnowledgeGraph/process_document",
  relative_path: "src/cortex/services/knowledge_graph.py",
  include_body: true
})

// ✅ Surgical method update
mcp__serena__replace_symbol_body({
  name_path: "PathwayManager/calculate_decay",
  relative_path: "src/neural-processor/core/pathway_manager.py",
  body: `def calculate_decay(self, pathway_id: str) -> float:
    """Improved biological decay model."""
    # New implementation
    return decay_score`
})

// ✅ Store architectural decision
mcp__serena__write_memory({
  memory_name: "neural-decay-optimization-2025-10-02",
  content: "Changed temporal decay from 0.01 to 0.008 for better retention"
})
```

### **Essential Serena Tools**

**Code Navigation:**
- `mcp__serena__find_symbol` - Locate classes/methods by name
- `mcp__serena__get_symbols_overview` - File structure overview
- `mcp__serena__find_referencing_symbols` - Find all references

**Code Editing:**
- `mcp__serena__replace_symbol_body` - Update specific methods/classes
- `mcp__serena__insert_after_symbol` - Add code after symbol
- `mcp__serena__insert_before_symbol` - Add code before symbol

**Advanced:**
- `mcp__serena__search_for_pattern` - Regex search with filters
- `mcp__serena__write_memory` / `read_memory` - Knowledge storage
- `mcp__serena__list_memories` - Browse stored knowledge

**Use Serena for:** Python/JavaScript code, surgical updates, impact analysis
**Use Standard Tools for:** Non-code files, quick searches, full file operations

---

## 🧠 15-Layer Neural Processing Pipeline (with Cognee)

### Architecture Overview

```
Layers 1-5: Basic Processing (neural_engine.py)
  ├─ Layer 1: Ingestion (document intake)
  ├─ Layer 2: Extraction (text/metadata extraction)
  ├─ Layer 3: Processing (normalization, tokenization)
  ├─ Layer 4: Storage (PostgreSQL, Qdrant)
  └─ Layer 5: Retrieval (semantic search)

Layers 6-10: Advanced Cognification (Cognee + Neo4j)
  ├─ Layer 6: Conceptualization (domain concepts)
  ├─ Layer 7: Categorization (logical grouping)
  ├─ Layer 8: Thematization (overarching themes)
  ├─ Layer 9: Topicalization (specific topics)
  └─ Layer 10: Entityization (named entities)

Layers 11-15: Deep Understanding (Cognee + Pathways)
  ├─ Layer 11: Relationalization (relationship mapping - 11 types)
  ├─ Layer 12: Contextualization (context building)
  ├─ Layer 13: Synthesization (knowledge synthesis)
  ├─ Layer 14: Reasoning (logical reasoning)
  └─ Layer 15: Consolidation (memory consolidation)
```

### 11 Relationship Types (Neo4j Knowledge Graph)

| Type | Category | Decay Rate | Use Case |
|------|----------|------------|----------|
| `kind_of` | Hierarchical | 0.005 (slow) | Taxonomy relationships |
| `part_of` | Hierarchical | 0.005 (slow) | Compositional relationships |
| `precedes` | Sequential | 0.01 (medium) | Temporal order |
| `depends_on` | Dependency | 0.01 (medium) | Prerequisites |
| `supports` | Evidential | 0.01 (medium) | Positive evidence |
| `contradicts` | Evidential | 0.01 (medium) | Conflicts |
| `analog_to` | Analogical | 0.02 (fast) | Metaphors/similarities |
| `exemplifies` | Analogical | 0.02 (fast) | Examples |
| `implemented_by` | Implementation | 0.005 (slow) | Code realization |
| `maps_to` | Implementation | 0.005 (slow) | Synonyms/aliases |
| `co_occurs_with` | Statistical | 0.03 (very fast) | Frequent proximity |

### Neural Decay Mechanisms

**4 Biological-Inspired Decay Types:**
1. **Temporal Decay**: Time-based weakening (if not used)
2. **Usage-Based Strengthening**: Hebbian learning ("fire together, wire together")
3. **Semantic Decay**: Relevance-based weakening
4. **Confidence Decay**: Uncertainty-based weakening

**Key Files:**
- `src/cortex/services/cognee_integration/enhanced_cognee_processor.py` - 15-layer processor
- `src/cortex/services/neo4j_handlers/relationship_handler.py` - 11 relationship types
- `src/cortex/services/cognee_integration/cognification_pipeline.py` - End-to-end pipeline
- `src/neural-processor/core/pathway_manager.py` - Pathway decay management

---

## 📋 Agent Selection Guide

### Quick Selection Matrix

| Need | Primary Agent | Support Agents |
|------|---------------|----------------|
| **Multi-agent coordination (8+ agents)** | `multi-agent-coordinator` | `agent-organizer`, `task-distributor` |
| **Task distribution (4-8 tasks)** | `agent-organizer` | `context-manager`, `performance-monitor` |
| **System architecture** | `system-architect` | `researcher`, `planner` |
| **Backend APIs** | `backend-dev` | `tester`, `api-documenter` |
| **Frontend UI** | `coder` | `reviewer`, `tester` |
| **Code analysis** | `code-analyzer` | `researcher` |
| **Testing** | `tester` | `production-validator` |
| **Performance** | `perf-analyzer` | `performance-monitor` |
| **Documentation** | `documentation-engineer` | `api-documenter` |
| **Error handling** | `error-coordinator` | `performance-monitor` |

### Coordination Pattern Decision Tree

```
Task Complexity?
├── Simple (1-2 files) → Direct Task spawning (2-3 agents)
│   Pattern: Slack + Plane + Work Agent + Tester
│
├── Medium (3-5 files) → agent-organizer + specialists (4-6 agents)
│   Pattern: Slack + Plane + Organizer + Specialists
│
├── Complex (6+ files) → multi-agent-coordinator + full team (8-12 agents)
│   Pattern: Slack + Plane + Coordinator + Organizer + Specialists + QA
│
└── System-wide → Full coordination suite (12-20 agents)
    Pattern: Slack + Plane + Full Stack + Quality + Operations

Special Considerations:
├── Error-prone? → Add error-coordinator
├── Performance-critical? → Add performance-monitor
├── Context-heavy? → Add context-manager
└── Knowledge-intensive? → Add knowledge-synthesizer
```

---

## 🔧 Project Management Integration

### Plane Project Reference

**Project:** `SYNAP` (ID: `67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13`)
**Base URL:** `http://192.168.86.60:8887/synapse/projects/{project_id}/issues/{issue_id}`

**States:**
- Backlog: `2f308bb8-fc43-4168-bff9-d38219daf32d`
- Todo: `dd91e085-8213-4161-a92d-66bb034d40ac`
- In Progress: `92c30329-b6d5-4007-ae06-4d34b83a51fb`
- Done: `718f1edf-a65f-4125-a7fe-322a7b38ec54`

**Labels:** `backend`, `frontend`, `database`, `integration`, `neural-processing`, `critical`, `bug`, `enhancement`

### Slack Channels

**Core Channels:**
- `#synapse-status` - Daily updates and progress
- `#synapse-progress` - Real-time progress tracking
- `#synapse-wins` - Completed features and celebrations
- `#synapse-alerts` - Blockers and critical issues

**Development Channels:**
- `#synapse-dev` - General development discussion
- `#synapse-backend` - Backend API work
- `#synapse-frontend` - Frontend UI work
- `#synapse-database` - Database changes

**Operations Channels:**
- `#synapse-ops` - System operations
- `#synapse-monitoring` - Performance monitoring

**Specialized Channels:**
- `#synapse-neural` - Neural processing pipeline
- `#synapse-knowledge-graph` - Knowledge graph updates
- `#synapse-testing` - Test results and coverage

### Communication Protocol

```javascript
// ✅ At Work Start
[Single Message]:
  Task("Slack Agent",
    "Post to #synapse-status: Starting work on SYNAP-XXX. " +
    "Use mcp__slack-block-mcp__post_interactive_message with status blocks.",
    "general-purpose")

  Task("Plane PM",
    "Update issue SYNAP-XXX to 'In Progress' state. " +
    "Use mcp__plane__update_issue with state_id: 92c30329-b6d5-4007-ae06-4d34b83a51fb",
    "planner")

// ✅ During Work
[Periodic Updates]:
  // Update progress tracker in Slack
  mcp__slack-block-mcp__update_progress({
    progress_id: "synap-xxx",
    percentage: 45,
    status_text: "Backend integration: 3/5 endpoints complete"
  })

  // Add comment to Plane issue
  mcp__plane__add_issue_comment({
    issue_id: "xxx",
    comment: "Completed API endpoint implementation. Starting tests."
  })

// ✅ On Completion
[Final Update]:
  Task("Slack Agent",
    "Post to #synapse-wins: Completed SYNAP-XXX! " +
    "Include summary and celebrate with team.",
    "general-purpose")

  Task("Plane PM",
    "Update issue to 'Done' state. Add completion comment with summary.",
    "planner")

// ✅ On Blocker
[Blocker Alert]:
  Task("Slack Agent",
    "Post to #synapse-alerts: BLOCKER on SYNAP-XXX. " +
    "Use urgent styling and tag relevant team members.",
    "general-purpose")

  Task("Plane PM",
    "Add 'blocked' label to issue. Update priority to 'urgent' if critical.",
    "planner")
```

---

## 🛠️ Available Tools Overview

### MCP Servers (All Active)

**Serena** - Semantic code intelligence (RECOMMENDED for code tasks)
**Plane** - Project management and issue tracking
**Slack Block** - Team communication with rich formatting
**Claude Flow** - Swarm coordination and orchestration
**Ruv Swarm** - Enhanced multi-agent coordination
**Context7** - Library documentation lookup
**Playwright** - Browser automation and testing
**Sequential Thinking** - Complex reasoning tasks

### Tool Selection Guide

```
Code Navigation → Serena (mcp__serena__find_symbol)
Project Tracking → Plane (mcp__plane__create_issue)
Team Communication → Slack Block (mcp__slack-block-mcp__post_interactive_message)
Agent Coordination → Claude Flow (mcp__claude-flow__swarm_init)
Library Docs → Context7 (mcp__context7__get-library-docs)
Browser Testing → Playwright (mcp__playwright__browser_navigate)
Complex Reasoning → Sequential Thinking (mcp__sequential-thinking__sequentialthinking)
```

---

## 📚 Development Commands

```bash
# Development
npm start              # Start application
npm run dev            # Development mode with nodemon
npm run build          # Build project (test + lint)
npm test               # Run Jest tests
npm run lint           # ESLint source code

# Automated Workflows
npm run sparc:auto     # Start autonomous SPARC pipeline
npm run sparc:monitor  # Interactive monitoring dashboard
npm run workflow:start # Start automated workflow

# Debugging
DEBUG=claude-flow:* npm run sparc:auto
npx claude-flow@alpha memory list synapse/
npm run workflow:cleanup
```

---

## 🧠 Session Memory Protocol

### Session Start Checklist
1. ✅ Read `PROJECT_CONTEXT.md` first (persistent project memory)
2. ✅ Check `.shared-memory/context/` files (architectural decisions)
3. ✅ Review current todo list (active work items)
4. ✅ Spawn Slack + Plane agents FIRST (communication setup)

### Key Context Files
- `PROJECT_CONTEXT.md` - Persistent project memory (READ FIRST)
- `CLAUDE.md` - Project rules (this file)
- `.shared-memory/context/architectural-decisions.json` - Technical decisions
- `.shared-memory/context/api-contracts.json` - API specifications
- `.shared-memory/context/neural-processing-pipeline.json` - Pipeline configuration

### Collaboration Style (User: Chris)
- **"Analyze first"** - Review reference implementations before building
- **"Go for it"** - Implement comprehensively without further questions
- **Batch operations** - Single message, parallel execution
- **Direct communication** - Brief, focused responses
- **Trust-based** - Execute with confidence, report results

---

## 🎯 Quick Examples

### Example 1: Simple Bug Fix
```javascript
[Single Message]:
  // 1-2. MANDATORY communication agents
  Task("Slack Agent", "Update #synapse-dev: Fixing bug in API endpoint", "general-purpose")
  Task("Plane PM", "Track in SYNAP-XXX", "planner")

  // 3. Work with Serena
  Task("Backend Developer",
    "Use mcp__serena__find_symbol to locate buggy method. " +
    "Use mcp__serena__replace_symbol_body to fix implementation.",
    "backend-dev")

  Task("Tester",
    "Add regression test for bug fix.",
    "tester")

  TodoWrite { todos: [
    {id: "1", content: "Locate bug with Serena", status: "in_progress"},
    {id: "2", content: "Fix implementation", status: "pending"},
    {id: "3", content: "Add regression test", status: "pending"},
    {id: "4", content: "Update Plane issue", status: "pending"}
  ]}
```

### Example 2: Medium Complexity Feature
```javascript
[Single Message]:
  // 1-2. MANDATORY communication
  Task("Slack Agent", "Track in #synapse-progress", "general-purpose")
  Task("Plane PM", "Create and track SYNAP-XXX", "planner")

  // 3. Coordination
  Task("Agent Organizer",
    "Coordinate development of new API endpoint. " +
    "Distribute tasks to backend, tester, documenter.",
    "agent-organizer")

  // 4. Work agents
  Task("Backend Developer",
    "Implement /api/v1/documents endpoint. " +
    "Use mcp__serena__get_symbols_overview to understand existing patterns.",
    "backend-dev")

  Task("Tester",
    "Create integration tests for new endpoint.",
    "tester")

  Task("Documentation Engineer",
    "Add endpoint to API documentation.",
    "documentation-engineer")

  TodoWrite { todos: [6-8 todos] }
```

### Example 3: Complex Multi-Component Feature
```javascript
[Single Message]:
  // 1-2. MANDATORY communication
  Task("Slack Agent", "Track in #synapse-progress with progress tracker", "general-purpose")
  Task("Plane PM", "Create epic SYNAP-XXX with sub-issues", "planner")

  // 3. Coordination stack
  Task("Multi-Agent Coordinator",
    "Orchestrate full-stack feature development. " +
    "Manage resource allocation and dependencies.",
    "multi-agent-coordinator")

  Task("Agent Organizer",
    "Distribute granular tasks across specialists. " +
    "Monitor progress and load balance.",
    "agent-organizer")

  // 4. Architecture
  Task("System Architect",
    "Design system architecture for feature. " +
    "Use mcp__serena__write_memory to store decisions.",
    "system-architect")

  Task("Researcher",
    "Analyze patterns using mcp__serena__search_for_pattern.",
    "researcher")

  // 5. Implementation teams
  Task("Backend Developer",
    "Build API with mcp__serena__replace_symbol_body for surgical edits.",
    "backend-dev")

  Task("Frontend Developer",
    "Create UI components.",
    "coder")

  Task("Database Specialist",
    "Design schema and migrations.",
    "code-analyzer")

  // 6. Quality & monitoring
  Task("Tester", "Comprehensive test suite", "tester")
  Task("Performance Monitor", "Track metrics", "performance-monitor")
  Task("Production Validator", "Verify readiness", "production-validator")

  // 7. Support
  Task("Documentation Engineer", "Complete docs", "documentation-engineer")
  Task("Error Coordinator", "Error handling", "error-coordinator")

  TodoWrite { todos: [12-15 todos with dependencies] }
```

---

## 📖 Additional Resources

**Detailed Documentation:**
- `docs/pm/plane-audit.md` - Plane project structure
- `docs/pm/slack-structure.md` - Channel organization
- `docs/pm/plane-slack-integration.md` - Integration patterns
- `docs/integration/cognee/README.md` - 15-layer pipeline documentation
- `docs/collaborative-development-workflow.md` - Human-AI collaboration
- `docs/multi-agent-coordination-report.md` - Multi-agent capabilities
- `docs/slack-communication-workflow.md` - Slack workflow patterns

**Performance Targets:**
- Processing: <30s for 10-page documents
- API Response: <500ms
- Test Coverage: 80%+
- Neural Decay: Optimized for biological realism

**Support:**
- Issues: Create in Plane (SYNAP project)
- Questions: #synapse-questions Slack channel

---

# 🔴 CRITICAL REMINDERS

1. **ALWAYS spawn Slack + Plane agents FIRST** - NO exceptions, even for "quick" tasks
2. **Use Serena for code tasks** - Surgical precision > full file operations
3. **Batch everything in single messages** - 1 message = all related operations
4. **Never save to root folder** - Use proper subdirectories (src/tests/docs/config/scripts)
5. **Check PROJECT_CONTEXT.md at session start** - Essential context and recent work
6. **Use 15-layer pipeline** - Layers 1-5 (basic), 6-10 (Cognee), 11-15 (deep understanding)
7. **Leverage 11 relationship types** - Neo4j knowledge graph with neural decay
8. **Coordinate with agent patterns** - Simple (2-3), Medium (4-6), Complex (8-12), Enterprise (12-20)

**User Preference:** Direct, action-oriented, batch operations, trust-based execution, comprehensive implementation

---

# Important Instruction Reminders
Do what has been asked; nothing more, nothing less.
NEVER create files unless absolutely necessary.
ALWAYS prefer editing existing files over creating new ones.
NEVER proactively create documentation files (*.md) unless explicitly requested.
Never save working files, text/mds and tests to the root folder.
