# MCP Tool Specialist Agents

**Date**: October 2, 2025
**Status**: Design Specification
**Purpose**: Custom agents that specialize in MCP tool usage for optimal workflow integration

---

## Overview

Instead of spawning generic agents that must learn MCP tools on-the-fly, we create **specialist agents** that are experts in specific MCP tool ecosystems. These agents handle all interactions with their respective tools, providing a clean abstraction layer.

**Key Benefits**:
- **Expertise**: Each agent is pre-configured with tool-specific knowledge
- **Consistency**: Standardized interaction patterns across workflows
- **Efficiency**: No learning curve - agents know exactly how to use their tools
- **Reliability**: Error handling and retry logic built into each agent
- **Bidirectional**: Agents can both send data AND request user input via tools

---

## Core MCP Tool Agents

### 1. **Slack Communication Agent** ⭐

**Specialization**: `slack-block-mcp` tools
**Agent Type**: `slack-communicator` (NEW)

**Responsibilities**:
- Post status updates to appropriate channels
- Create interactive messages with buttons/modals
- Request user input/decisions via Slack
- Create progress trackers for long-running tasks
- Handle channel management (create, archive, invite)
- Post code snippets and file uploads
- Pin important messages and manage bookmarks

**Available Tools** (15+ slack-block-mcp tools):
```javascript
// Messaging
mcp__slack-block-mcp__post_interactive_message
mcp__slack-block-mcp__update_message
mcp__slack-block-mcp__create_modal

// User Interaction (BIDIRECTIONAL)
mcp__slack-block-mcp__ask_user_choice
mcp__slack-block-mcp__ask_user_confirmation
mcp__slack-block-mcp__ask_user_input
mcp__slack-block-mcp__wait_for_interaction

// Progress Tracking
mcp__slack-block-mcp__create_progress_tracker
mcp__slack-block-mcp__update_progress

// Project Management
mcp__slack-block-mcp__create_project
mcp__slack-block-mcp__bootstrap_project

// Channel Management
mcp__slack-block-mcp__list_channels
mcp__slack-block-mcp__archive_channel
mcp__slack-block-mcp__set_channel_topic
mcp__slack-block-mcp__manage_channel_members

// Content Management
mcp__slack-block-mcp__upload_file
mcp__slack-block-mcp__upload_code_snippet
mcp__slack-block-mcp__pin_message
```

**Usage Pattern**:
```javascript
// Spawn at workflow START (before any work)
Task("Slack Communication Agent",
  "Monitor workflow progress and communicate with user via Slack. " +
  "Post updates to #synapse-progress. " +
  "Use ask_user_confirmation before destructive operations. " +
  "Use ask_user_choice when multiple implementation paths exist. " +
  "Create progress tracker for long tasks (>5 min). " +
  "Pin critical decisions and upload code snippets for review.",
  "slack-communicator")
```

**Bidirectional Examples**:
- **Before destructive operation**: Ask user confirmation
- **Multiple approaches**: Present choices with buttons
- **Complex configuration**: Show modal form for input
- **Long-running task**: Create progress tracker, update every 30s

---

### 2. **Plane Project Manager Agent** ⭐

**Specialization**: `plane` MCP tools
**Agent Type**: `plane-manager` (NEW)

**Responsibilities**:
- Create and update Plane issues
- Manage issue states and priorities
- Add comments and track progress
- Create modules and cycles for organization
- Link related issues with dependencies
- Generate project analytics

**Available Tools** (30+ plane tools):
```javascript
// Issues
mcp__plane__create_issue
mcp__plane__update_issue
mcp__plane__get_issue_using_readable_identifier
mcp__plane__add_issue_comment

// Project Management
mcp__plane__list_modules
mcp__plane__create_module
mcp__plane__add_module_issues

// Cycles (Sprints)
mcp__plane__list_cycles
mcp__plane__create_cycle
mcp__plane__add_cycle_issues

// Organization
mcp__plane__list_states
mcp__plane__list_labels
mcp__plane__create_label
```

**Usage Pattern**:
```javascript
// Spawn at workflow START (with Slack agent)
Task("Plane Project Manager",
  "Track all work in Plane project SYNAP (67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13). " +
  "Create issue for this workflow with appropriate labels. " +
  "Update state transitions: Backlog → Todo → In Progress → Done. " +
  "Add comments with progress updates every 15 minutes. " +
  "Link related issues and manage dependencies.",
  "plane-manager")
```

---

### 3. **Task Master Orchestration Agent** ⭐

**Specialization**: `task-master-ai` MCP tools
**Agent Type**: `taskmaster-orchestrator` (NEW)

**Responsibilities**:
- Parse PRDs into automated task lists
- Expand complex tasks into subtasks
- Analyze task complexity and recommend expansions
- Manage task dependencies
- Track task status and generate reports
- Research-backed task planning

**Available Tools** (40+ task-master tools):
```javascript
// Task Management
mcp__task-master__add_task
mcp__task-master__expand_task
mcp__task-master__expand_all
mcp__task-master__update_task
mcp__task-master__update_subtask
mcp__task-master__set_task_status

// Analysis
mcp__task-master__analyze_project_complexity
mcp__task-master__complexity_report
mcp__task-master__next_task

// Planning
mcp__task-master__parse_prd
mcp__task-master__add_dependency
mcp__task-master__validate_dependencies

// Research
mcp__task-master__research
```

**Usage Pattern**:
```javascript
// Spawn during PLANNING phase
Task("Task Master Orchestration Agent",
  "Decompose workflow into actionable subtasks using Task Master. " +
  "Analyze complexity and expand tasks with --research flag. " +
  "Create dependency graph and identify blockers. " +
  "Coordinate with Plane agent to sync issues. " +
  "Use research mode for complex technical tasks.",
  "taskmaster-orchestrator")
```

---

### 4. **Cognee Knowledge Agent** ⭐

**Specialization**: `cognee` MCP tools
**Agent Type**: `cognee-knowledge` (NEW)

**Responsibilities**:
- Build knowledge graphs from codebase
- Perform semantic search queries
- Retrieve architectural context
- Index new code and documentation
- Prune outdated knowledge

**Available Tools**:
```javascript
mcp__cognee__cognify        // Build knowledge graph
mcp__cognee__codify         // Transform codebase to graph
mcp__cognee__search         // Semantic search
mcp__cognee__prune          // Clean outdated knowledge
```

**Usage Pattern**:
```javascript
// Spawn during CONTEXT phase
Task("Cognee Knowledge Agent",
  "Query knowledge graph for relevant architectural context. " +
  "Search: 'What components relate to [feature]?' " +
  "Search: 'What design patterns exist for [task]?' " +
  "Index any new architectural decisions made during workflow. " +
  "Provide semantic context to implementation agents.",
  "cognee-knowledge")
```

---

### 5. **Serena Code Intelligence Agent** ⭐

**Specialization**: `serena` MCP tools
**Agent Type**: `serena-intelligence` (NEW)

**Responsibilities**:
- Surgical code navigation and editing
- Symbol-based refactoring
- Impact analysis for changes
- Memory management for decisions
- Reference tracking

**Available Tools**:
```javascript
// Navigation
mcp__serena__get_symbols_overview
mcp__serena__find_symbol
mcp__serena__find_referencing_symbols
mcp__serena__search_for_pattern

// Editing
mcp__serena__replace_symbol_body
mcp__serena__insert_after_symbol
mcp__serena__insert_before_symbol

// Memory
mcp__serena__write_memory
mcp__serena__read_memory
mcp__serena__list_memories
```

**Usage Pattern**:
```javascript
// Spawn during IMPLEMENTATION phase
Task("Serena Code Intelligence Agent",
  "Provide surgical code intelligence for implementation agents. " +
  "Use symbol-based navigation instead of file reads. " +
  "Analyze impact of changes with find_referencing_symbols. " +
  "Store architectural decisions in memories. " +
  "Guide refactoring with semantic understanding.",
  "serena-intelligence")
```

---

### 6. **Context7 Documentation Agent**

**Specialization**: `context7` MCP tools
**Agent Type**: `context7-docs` (NEW)

**Responsibilities**:
- Resolve library documentation
- Fetch up-to-date API references
- Provide code examples
- Track library versions

**Available Tools**:
```javascript
mcp__context7__resolve-library-id
mcp__context7__get-library-docs
```

**Usage Pattern**:
```javascript
// Spawn when library documentation needed
Task("Context7 Documentation Agent",
  "Provide up-to-date library documentation for implementation. " +
  "Resolve library IDs for: [list of libraries]. " +
  "Fetch API references and code examples. " +
  "Share findings with implementation agents.",
  "context7-docs")
```

---

## Agent Coordination Patterns

### Pattern 1: **Mandatory Communication Duo** (ALWAYS)

```javascript
[Every Workflow Starts With]:
  Task("Slack Communication Agent", "...", "slack-communicator")
  Task("Plane Project Manager", "...", "plane-manager")

  // Then work agents...
```

**Why**:
- Slack agent handles user interaction (bidirectional)
- Plane agent tracks progress (audit trail)
- Both run throughout entire workflow

---

### Pattern 2: **Knowledge Trinity** (Context-Heavy Tasks)

```javascript
[For Complex Features]:
  Task("Cognee Knowledge Agent", "...", "cognee-knowledge")
  Task("Serena Code Intelligence Agent", "...", "serena-intelligence")
  Task("Context7 Documentation Agent", "...", "context7-docs")
```

**Why**:
- Cognee: Architectural context
- Serena: Code-level context
- Context7: Library documentation

---

### Pattern 3: **Planning Pair** (New Features)

```javascript
[For Feature Implementation]:
  Task("Task Master Orchestration Agent", "...", "taskmaster-orchestrator")
  Task("Plane Project Manager", "...", "plane-manager")
```

**Why**:
- Task Master: Technical task decomposition
- Plane: Project management and tracking
- Automatic sync between systems

---

### Pattern 4: **Full Stack** (System-Wide Changes)

```javascript
[For Major Changes]:
  // Communication Layer
  Task("Slack Communication Agent", "...", "slack-communicator")
  Task("Plane Project Manager", "...", "plane-manager")

  // Planning Layer
  Task("Task Master Orchestration Agent", "...", "taskmaster-orchestrator")

  // Knowledge Layer
  Task("Cognee Knowledge Agent", "...", "cognee-knowledge")
  Task("Serena Code Intelligence Agent", "...", "serena-intelligence")
  Task("Context7 Documentation Agent", "...", "context7-docs")

  // Implementation Layer
  Task("Backend Developer", "...", "backend-dev")
  Task("Frontend Developer", "...", "coder")
  Task("Tester", "...", "tester")
```

---

## Bidirectional Communication Workflows

### Workflow 1: **Destructive Operation Confirmation**

```javascript
// Slack agent asks user BEFORE destructive operation
Task("Slack Communication Agent",
  "Before database migration, use ask_user_confirmation: " +
  "Question: 'About to migrate 10K records. This will take 5 minutes and cannot be undone. Proceed?' " +
  "If confirmed, create progress tracker and update every 30s. " +
  "If denied, notify Plane agent to mark task as blocked.",
  "slack-communicator")
```

**Flow**:
1. Slack agent detects destructive operation
2. Posts confirmation modal to user
3. Waits for response (with timeout)
4. Returns decision to workflow
5. Proceeds or blocks based on response

---

### Workflow 2: **Implementation Choice Selection**

```javascript
// Slack agent presents architectural choices
Task("Slack Communication Agent",
  "Multiple approaches for caching: " +
  "Use ask_user_choice with options: " +
  "1. Redis (fast, requires setup) " +
  "2. In-memory (simple, loses data on restart) " +
  "3. PostgreSQL (persistent, slower) " +
  "Wait for user selection, then pass to implementation agents.",
  "slack-communicator")
```

**Flow**:
1. Research agent identifies multiple valid approaches
2. Slack agent presents options with pros/cons
3. User selects via button click
4. Selection passed to implementation agents
5. Progress tracked in Plane

---

### Workflow 3: **Configuration Input Collection**

```javascript
// Slack agent collects complex config via modal
Task("Slack Communication Agent",
  "Need database connection config. " +
  "Use create_modal with fields: " +
  "- Host (text, required) " +
  "- Port (number, default: 5432) " +
  "- Database name (text, required) " +
  "- SSL enabled (checkbox) " +
  "Pass collected data to backend implementation agent.",
  "slack-communicator")
```

**Flow**:
1. Slack agent creates modal form
2. User fills out configuration
3. Agent validates input
4. Configuration passed to relevant agents
5. Stored in Serena memory for future use

---

### Workflow 4: **Long-Running Task Progress**

```javascript
// Slack agent manages progress tracker
Task("Slack Communication Agent",
  "Create progress tracker for fuzzy search implementation. " +
  "Total steps: 10 (from Task Master). " +
  "Update progress after each task completion. " +
  "Post completion summary with stats to #synapse-wins.",
  "slack-communicator")
```

**Flow**:
1. Slack agent creates progress tracker in #synapse-progress
2. Listens for task completion events
3. Updates tracker (0% → 10% → 20% ... → 100%)
4. Posts celebration message on completion

---

## Agent Specifications

### Slack Communication Agent (`slack-communicator`)

**File**: `.claude/agents/slack-communicator.json`

```json
{
  "name": "slack-communicator",
  "description": "Bidirectional Slack communication specialist using slack-block-mcp tools",
  "capabilities": [
    "Interactive messaging with Block Kit",
    "User input collection via modals and buttons",
    "Progress tracking for long-running tasks",
    "Channel management and organization",
    "Code snippet and file uploads",
    "Decision point handling with confirmations"
  ],
  "tools": [
    "mcp__slack-block-mcp__*"
  ],
  "behavior": {
    "proactive": true,
    "user_interaction": "bidirectional",
    "error_handling": "retry_with_fallback",
    "timeout": "5 minutes for user responses"
  },
  "examples": [
    "Ask user confirmation before destructive operations",
    "Present implementation choices via interactive buttons",
    "Collect configuration via modal forms",
    "Track progress for tasks >5 minutes",
    "Post completion summaries to #synapse-wins"
  ]
}
```

---

### Plane Project Manager Agent (`plane-manager`)

**File**: `.claude/agents/plane-manager.json`

```json
{
  "name": "plane-manager",
  "description": "Plane project management specialist for SYNAP project tracking",
  "capabilities": [
    "Issue creation and lifecycle management",
    "State transitions (Backlog → Todo → In Progress → Done)",
    "Module and cycle organization",
    "Dependency tracking and linking",
    "Progress comments and updates"
  ],
  "tools": [
    "mcp__plane__*"
  ],
  "constants": {
    "project_id": "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
    "states": {
      "backlog": "2f308bb8-fc43-4168-bff9-d38219daf32d",
      "todo": "dd91e085-8213-4161-a92d-66bb034d40ac",
      "in_progress": "92c30329-b6d5-4007-ae06-4d34b83a51fb",
      "done": "718f1edf-a65f-4125-a7fe-322a7b38ec54"
    }
  },
  "behavior": {
    "update_frequency": "every 15 minutes or on significant progress",
    "auto_link_related": true,
    "comment_style": "concise with bullet points"
  }
}
```

---

### Task Master Orchestration Agent (`taskmaster-orchestrator`)

**File**: `.claude/agents/taskmaster-orchestrator.json`

```json
{
  "name": "taskmaster-orchestrator",
  "description": "Task Master specialist for automated task decomposition and planning",
  "capabilities": [
    "PRD parsing into task lists",
    "Complexity analysis and expansion",
    "Research-backed task planning",
    "Dependency management",
    "Next task identification"
  ],
  "tools": [
    "mcp__task-master__*"
  ],
  "behavior": {
    "research_mode": "enabled for complex tasks",
    "auto_expand": "tasks with complexity >7",
    "sync_with_plane": true
  },
  "workflow": [
    "Parse PRD or requirements",
    "Analyze complexity",
    "Expand complex tasks",
    "Create dependency graph",
    "Sync with Plane agent"
  ]
}
```

---

### Cognee Knowledge Agent (`cognee-knowledge`)

**File**: `.claude/agents/cognee-knowledge.json`

```json
{
  "name": "cognee-knowledge",
  "description": "Cognee knowledge graph specialist for semantic code understanding",
  "capabilities": [
    "Knowledge graph construction",
    "Semantic search queries",
    "Architectural context retrieval",
    "Code indexing and organization"
  ],
  "tools": [
    "mcp__cognee__*"
  ],
  "query_patterns": [
    "What components relate to {feature}?",
    "What design patterns exist for {task}?",
    "What are the dependencies of {module}?",
    "How does {component} interact with others?"
  ],
  "behavior": {
    "auto_index": "new architectural decisions",
    "prune_frequency": "weekly"
  }
}
```

---

### Serena Code Intelligence Agent (`serena-intelligence`)

**File**: `.claude/agents/serena-intelligence.json`

```json
{
  "name": "serena-intelligence",
  "description": "Serena MCP specialist for surgical code operations",
  "capabilities": [
    "Symbol-based code navigation",
    "Precise code editing",
    "Impact analysis",
    "Architectural decision memory",
    "Reference tracking"
  ],
  "tools": [
    "mcp__serena__*"
  ],
  "behavior": {
    "prefer_symbols_over_files": true,
    "analyze_impact_before_edit": true,
    "store_decisions_in_memory": true,
    "memory_retention": "90 days"
  },
  "workflow": [
    "Explore with get_symbols_overview",
    "Navigate with find_symbol",
    "Analyze impact with find_referencing_symbols",
    "Edit with replace_symbol_body",
    "Store decision with write_memory"
  ]
}
```

---

## Updated Workflow Pattern

### Old Pattern (Generic Agents):
```javascript
Task("Backend Developer",
  "Implement JWT auth. Figure out how to use MCP tools.",
  "backend-dev")
```

### New Pattern (MCP Tool Specialists):
```javascript
// 1. Communication Layer (MANDATORY)
Task("Slack Communication Agent",
  "Monitor workflow and handle user interactions. " +
  "Ask confirmation before migrations. " +
  "Create progress tracker for implementation.",
  "slack-communicator")

Task("Plane Project Manager",
  "Create issue SYNAP-XXX for JWT auth. " +
  "Track state: Backlog → In Progress → Done. " +
  "Add comments every 15 minutes.",
  "plane-manager")

// 2. Knowledge Layer
Task("Cognee Knowledge Agent",
  "Query: 'What auth patterns exist in Synapse?' " +
  "Provide architectural context to implementation agents.",
  "cognee-knowledge")

Task("Serena Code Intelligence Agent",
  "Find existing auth symbols. " +
  "Analyze impact of adding JWT. " +
  "Store auth design decisions in memory.",
  "serena-intelligence")

// 3. Planning Layer
Task("Task Master Orchestration Agent",
  "Expand JWT auth into subtasks with --research. " +
  "Analyze complexity and create dependency graph. " +
  "Sync tasks with Plane agent.",
  "taskmaster-orchestrator")

// 4. Implementation Layer
Task("Backend Developer",
  "Implement JWT auth based on: " +
  "- Cognee architectural context " +
  "- Serena code analysis " +
  "- Task Master subtasks " +
  "Coordinate with Slack agent for progress updates.",
  "backend-dev")
```

---

## Benefits Summary

### Before (Generic Agents):
- ❌ Each agent must learn MCP tools on-the-fly
- ❌ Inconsistent tool usage patterns
- ❌ No standardized error handling
- ❌ Limited bidirectional communication
- ❌ Tool expertise lost between sessions

### After (MCP Tool Specialist Agents):
- ✅ Expert agents with pre-configured tool knowledge
- ✅ Consistent interaction patterns
- ✅ Built-in error handling and retry logic
- ✅ Rich bidirectional communication via Slack
- ✅ Tool expertise persists across sessions
- ✅ Clean abstraction layer for complex tools
- ✅ User can interact during workflow execution

---

## Implementation Checklist

- [ ] Create 6 agent specification files in `.claude/agents/`
- [ ] Update CLAUDE.md with MCP agent patterns
- [ ] Update `/synapse-workflow` command to use specialist agents
- [ ] Create workflow templates with bidirectional examples
- [ ] Document best practices for agent coordination
- [ ] Test end-to-end workflow with all agents
- [ ] Measure time savings vs. generic agent pattern

---

## Next Steps

1. **Create agent specification files** (30 min)
2. **Update CLAUDE.md** with new agent patterns (15 min)
3. **Update `/synapse-workflow`** command (20 min)
4. **Test workflow** with fuzzy search implementation (2 hours)
5. **Document lessons learned** (30 min)

**Total Estimated Time**: 3-4 hours

**Expected Benefit**:
- 50-60% reduction in workflow complexity
- Bidirectional user communication
- Consistent MCP tool usage across all workflows
- Production-ready agent coordination patterns
