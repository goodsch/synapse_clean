# Synapse Custom Agents - Quick Reference Card

**Version**: 1.0.0 | **Created**: 2025-10-02 | **Status**: Ready

---

## Agent Selection (1-Minute Guide)

```
Problem                          → Use This Agent
─────────────────────────────────────────────────────────────
File upload error                → Cortex Specialist
PDF/EPUB extraction broken       → Cortex Specialist
Database persistence issue       → Cortex Specialist

UI component bug                 → NeuroGarden Specialist
Visualization not rendering      → NeuroGarden Specialist
Accessibility issue (WCAG)       → NeuroGarden Specialist
Responsive design problem        → NeuroGarden Specialist

M2 pipeline slow (>30s)          → Neural Processing Specialist
Concept extraction inaccurate    → Neural Processing Specialist
Decay rate needs tuning          → Neural Processing Specialist
Pathway not strengthening        → Neural Processing Specialist

Neo4j query slow (>500ms)        → Knowledge Graph Specialist
Graph construction error         → Knowledge Graph Specialist
Relationship type missing        → Knowledge Graph Specialist
Cypher query needs optimization  → Knowledge Graph Specialist

Qdrant search inaccurate         → Vector Search Specialist
Semantic search slow (>200ms)    → Vector Search Specialist
Embedding generation issue       → Vector Search Specialist
Hybrid search not working        → Vector Search Specialist

API endpoint error               → API Integration Specialist
Frontend/backend integration     → API Integration Specialist
WebSocket connection issue       → API Integration Specialist
API contract needs update        → API Integration Specialist

Unknown error (need investigation) → Synapse Debugger
Multi-service integration bug     → Synapse Debugger
Log analysis required             → Synapse Debugger
Cannot reproduce error            → Synapse Debugger

Test failing                     → Synapse Tester
Need new test suite              → Synapse Tester
Coverage too low (<80%)          → Synapse Tester
E2E test needs creation          → Synapse Tester

System too slow                  → Synapse Optimizer
Memory leak detected             → Synapse Optimizer
API response >500ms              → Synapse Optimizer
Rendering FPS <60                → Synapse Optimizer

Major technical decision         → Synapse Architect
New service needed               → Synapse Architect
Database technology choice       → Synapse Architect
Architecture conflict            → Synapse Architect
```

---

## Coordination Quick Start

### Simple Task (1-2 agents)
```javascript
[Single Message]:
  Task("Slack Agent", "Track in #synapse-dev", "general-purpose")
  Task("Plane PM", "Create SYNAP-XX", "planner")
  Task("Specialist", "Do the work", "agent-type")
```

### Medium Task (4-6 agents)
```javascript
[Single Message]:
  Task("Slack Agent", "...", "general-purpose")
  Task("Plane PM", "...", "planner")
  Task("Agent Organizer", "Coordinate", "agent-organizer")
  Task("Backend Specialist", "API work", "backend-dev")
  Task("Frontend Specialist", "UI work", "coder")
  Task("Tester", "Tests", "tester")
```

### Complex Task (8-10 agents)
```javascript
[Single Message]:
  Task("Slack Agent", "...", "general-purpose")
  Task("Plane PM", "...", "planner")
  Task("Multi-Agent Coordinator", "Orchestrate", "multi-agent-coordinator")
  Task("Agent Organizer", "Distribute", "agent-organizer")
  Task("Specialists 1-6", "Parallel work", "types")
  Task("Optimizer", "Optimize", "perf-analyzer")
```

---

## Agent Capabilities Matrix

```
Agent                     | Cortex | UI | Neural | Neo4j | Qdrant | API | Debug
──────────────────────────────────────────────────────────────────────────────
Cortex Specialist         |  ✓✓✓   | -  |   ✓    |   ✓   |   -    |  ✓  |  ✓
NeuroGarden Specialist    |   -    | ✓✓✓|   -    |   -   |   -    |  ✓  |  ✓
Neural Processing         |   ✓    | -  |  ✓✓✓   |   ✓   |   ✓    |  -  |  ✓
Knowledge Graph           |   ✓    | -  |   ✓    |  ✓✓✓  |   -    |  -  |  ✓
Vector Search             |   ✓    | -  |   ✓    |   -   |  ✓✓✓   |  -  |  ✓
API Integration           |   ✓    | ✓  |   ✓    |   ✓   |   ✓    | ✓✓✓ |  ✓
Synapse Debugger          |   ✓    | ✓  |   ✓    |   ✓   |   ✓    |  ✓  | ✓✓✓
Synapse Tester            |   ✓    | ✓  |   ✓    |   ✓   |   ✓    |  ✓  |  ✓
Synapse Optimizer         |   ✓    | ✓  |   ✓    |   ✓   |   ✓    |  ✓  |  ✓
Synapse Architect         |   ✓    | ✓  |   ✓    |   ✓   |   ✓    |  ✓  |  ✓

Legend: ✓✓✓ = Expert, ✓ = Competent, - = Not applicable
```

---

## Performance Targets

```yaml
Processing:        <30s for 10-page document (M2 pipeline)
API Response:      <500ms p95 for all endpoints
Rendering:         60 FPS for visualizations
Memory:            <50MB increase per session
Search:            <200ms for semantic queries (Qdrant)
Database:          <100ms for most queries (PostgreSQL, Neo4j)
Coordination:      <5% overhead (Multi-Agent Coordinator)
Test Coverage:     >80% minimum (90% ideal)
```

---

## Key Files Reference

### Domain Specialists
```
Cortex:           src/cortex/services/ingestion.py (618 lines)
                  src/cortex/services/knowledge_graph.py (647 lines)

NeuroGarden:      src/neurogarden/src/views/
                  src/neurogarden/src/components/
                  src/neurogarden/src/stores/

Neural:           src/neural-processor/core/neural_engine.py
                  src/neural-processor/core/pathway_manager.py
                  reference/second-brain-2.0/ (M2 pipeline reference)

Knowledge Graph:  src/cortex/services/knowledge_graph.py
                  src/cortex/api/routes/knowledge_graph.py

Vector Search:    src/cortex/services/search_service.py
                  src/cortex/api/routes/search.py

API Integration:  src/cortex/api/routes/
                  src/neurogarden/src/services/api.js
                  .shared-memory/context/api-contracts.json
```

### System Files
```
Architecture:     .shared-memory/context/architectural-decisions.json
API Contracts:    .shared-memory/context/api-contracts.json
Dependencies:     .shared-memory/context/component-dependencies.json
Tests:            tests/ (unit, integration, e2e, accessibility)
Coordination:     src/coordination/multi-agent-coordinator.js
```

---

## Serena MCP Pattern (Recommended)

```javascript
// 1. Get overview
mcp__serena__get_symbols_overview({
  relative_path: "src/cortex/services/ingestion.py"
})

// 2. Find specific method
mcp__serena__find_symbol({
  name_path: "IngestionService/process_file",
  relative_path: "src/cortex/services/ingestion.py",
  include_body: true
})

// 3. Surgical edit (PREFERRED over full file rewrites)
mcp__serena__replace_symbol_body({
  name_path: "IngestionService/process_file",
  relative_path: "src/cortex/services/ingestion.py",
  body: `async def process_file(self, file_path: str) -> Document:
    """Improved file processing with better error handling."""
    # New implementation
    return document`
})
```

---

## Communication Protocol

### Before Work
```bash
# 1. MANDATORY: Slack + Plane FIRST
Task("Slack Agent", "...", "general-purpose")
Task("Plane PM", "...", "planner")

# 2. Read context
Read .shared-memory/context/architectural-decisions.json
Read .shared-memory/context/api-contracts.json
```

### During Work
```bash
# Progress updates
npx claude-flow@alpha hooks post-edit --file "file.py"
mcp__plane__add_issue_comment --issue-id SYNAP-XX
mcp__slack-block-mcp__update_progress
```

### After Work
```bash
# Finalize
npx claude-flow@alpha hooks post-task --task-id "id"
mcp__plane__update_issue --state "done"
mcp__slack-block-mcp__post_interactive_message --channel "#synapse-wins"
```

---

## Common Workflows

### Add New File Format (Cortex)
```javascript
Task("Cortex Specialist",
  "Add DOCX support: " +
  "1. Use mcp__serena__find_symbol to locate _extract_text_from_file " +
  "2. Add DOCX detection and extraction (python-docx) " +
  "3. Test with sample .docx file " +
  "4. Update API documentation",
  "backend-dev")
```

### Build Search UI (Multi-Component)
```javascript
Task("Agent Organizer", "Coordinate search UI implementation", "agent-organizer")
Task("Vector Search Specialist", "Implement Qdrant semantic search", "code-analyzer")
Task("API Integration Specialist", "Create /search/semantic endpoint", "backend-dev")
Task("NeuroGarden Specialist", "Build SearchView.vue with toggle", "coder")
Task("Synapse Tester", "Create comprehensive test suite", "tester")
```

### Optimize Performance (System-Wide)
```javascript
Task("Multi-Agent Coordinator", "Orchestrate optimization", "multi-agent-coordinator")
Task("Synapse Optimizer", "Profile and identify bottlenecks", "perf-analyzer")
Task("Neural Processing Specialist", "Optimize M2 pipeline stages", "ml-developer")
Task("Knowledge Graph Specialist", "Optimize Cypher queries + indexes", "code-analyzer")
Task("Vector Search Specialist", "Optimize Qdrant embedding ops", "code-analyzer")
Task("Synapse Tester", "Create performance regression tests", "tester")
```

---

## Troubleshooting

```
Issue                                  → Solution
──────────────────────────────────────────────────────────────────
Agent not found                        → Check .claude/agents/*.json exists
Coordination overhead high (>5%)       → Simplify workflow, reduce agents
Agent selection unclear                → Use decision tree (Section 1)
Performance targets not met            → Use Synapse Optimizer to profile
Integration fails                      → Check Multi-Agent Coordinator logs
Serena MCP not working                 → Verify Serena server running
Slack/Plane not posting                → Check .env credentials
Tests failing after agent work         → Run Synapse Tester for validation
```

---

## Documentation Links

**Full Specification**: `/home/chris/dev/projects/claude/synapse/docs/workflow-optimization/custom-agents.md`

**Agent Definitions**: `/home/chris/dev/projects/claude/synapse/.claude/agents/*.json`

**Summary**: `/home/chris/dev/projects/claude/synapse/docs/workflow-optimization/CUSTOM_AGENTS_SUMMARY.md`

**Architecture Context**: `/home/chris/dev/projects/claude/synapse/.shared-memory/context/`

**Project Context**: `/home/chris/dev/projects/claude/synapse/PROJECT_CONTEXT.md`

---

**Print this card for quick reference during agent work!**

**Version**: 1.0.0 | **Status**: ✅ Ready | **Updated**: 2025-10-02
