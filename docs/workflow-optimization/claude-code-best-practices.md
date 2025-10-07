# Claude Code Best Practices - Workflow Optimization Guide

**Version**: 2025-10-02
**Focus**: Patterns that reduce context confusion and improve agent effectiveness
**Research Sources**: Official docs, awesome-claude-code, community patterns, Claude Command Suite

---

## Table of Contents

1. [CLAUDE.md Optimization](#claudemd-optimization)
2. [Custom Slash Commands](#custom-slash-commands)
3. [Custom Agent Patterns](#custom-agent-patterns)
4. [Hook System Best Practices](#hook-system-best-practices)
5. [MCP Integration Patterns](#mcp-integration-patterns)
6. [Session Management](#session-management)
7. [Community Best Practices](#community-best-practices)
8. [Synapse-Specific Optimizations](#synapse-specific-optimizations)

---

## CLAUDE.md Optimization

### Structure Best Practices

**Golden Rules:**
- **Keep it concise**: 100-200 lines maximum (sweet spot)
- **Human-readable format**: Markdown, not JSON/YAML
- **Hierarchical organization**: Use multiple CLAUDE.md files for large projects
- **Context efficiency**: Each line consumes tokens - make every word count

### File Locations

```
project/
├── CLAUDE.md                    # Root configuration (general rules)
├── CLAUDE.local.md              # Local overrides (gitignored)
├── frontend/CLAUDE.md           # Frontend-specific rules
├── backend/CLAUDE.md            # Backend-specific rules
└── .claude/
    └── commands/                # Custom slash commands
```

### Essential Content Structure

```markdown
# Project Name - Brief Description

## Critical Rules (Top Priority)
- Communication patterns (Slack/Plane first)
- Batch operation requirements
- File organization rules

## Technical Context
- Tech stack and versions
- Key architectural decisions
- File locations and structure

## Development Commands
- Common bash commands (npm run test, build)
- Service startup/shutdown
- Testing procedures

## Code Style & Patterns
- Naming conventions
- Error handling patterns
- Testing requirements

## Agent Selection Guide
- When to use specific agents
- Coordination patterns
- Task complexity decision tree

## Performance Targets
- Response time requirements
- Resource limits
- Coverage expectations
```

### Optimization Patterns for Synapse

**Context Reduction:**
```markdown
# Instead of:
"Use the PostgreSQL database for structured data,
Neo4j for knowledge graph storage, Qdrant for
vector embeddings, and Redis for caching..."

# Use:
**Storage:** PostgreSQL (data), Neo4j (graph),
Qdrant (vectors), Redis (cache)
```

**Command References:**
```markdown
# Quick Commands
\`\`\`bash
npm start              # Start application
npm test               # Run tests
npm run sparc:auto     # Start SPARC pipeline
\`\`\`
```

**Agent Selection Matrix:**
```markdown
| Task | Agent | Why |
|------|-------|-----|
| Multi-agent | agent-organizer | Coordinates specialists |
| Backend API | backend-dev | Express/FastAPI expert |
| Code analysis | code-analyzer | Pattern detection |
```

---

## Custom Slash Commands

### Command File Structure

**Location Options:**
- **Project-level**: `.claude/commands/` (shared with team, in git)
- **Personal-level**: `~/.claude/commands/` (your machine only)

### Basic Command Format

```markdown
---
description: Brief description for SlashCommand tool
---

# Command Title

Your prompt content here.

Use $ARGUMENTS to capture user input.
Use $1, $2 for specific positional arguments.
```

### Synapse-Specific Command Examples

#### 1. Feature Implementation Command

**.claude/commands/implement-feature.md:**
```markdown
---
description: Implement a complete feature with multi-agent coordination
---

# Implement Feature: $ARGUMENTS

## Execution Pattern

1. MANDATORY: Spawn communication agents first:
   - Slack Communication Agent (updates to #synapse-progress)
   - Plane Project Manager (create/update issue)

2. Coordination:
   - Multi-Agent Coordinator for orchestration
   - Agent Organizer for task distribution

3. Implementation:
   - Research Specialist: Analyze patterns with Serena
   - System Architect: Design with architectural decisions
   - Backend Developer: Implement APIs
   - Frontend Developer: Build UI components
   - Quality Validator: Test and validate

4. Deliverables:
   - Update .shared-memory/context/ files
   - Create comprehensive tests (80%+ coverage)
   - Update PROJECT_CONTEXT.md
   - TodoWrite with 8-10 tasks

Feature: $ARGUMENTS

Execute all in SINGLE MESSAGE with parallel operations.
```

#### 2. Code Analysis Command

**.claude/commands/analyze-code.md:**
```markdown
---
description: Deep code analysis using Serena for surgical insights
---

# Analyze Code: $1

## Analysis Protocol

1. Use Serena for exploration:
   \`\`\`javascript
   mcp__serena__get_symbols_overview({
     relative_path: "$1"
   })
   \`\`\`

2. Identify patterns:
   - Class structure and relationships
   - Method complexity analysis
   - Dependency mapping
   - Performance bottlenecks

3. Find references:
   \`\`\`javascript
   mcp__serena__find_referencing_symbols({
     symbol_name: "target_method"
   })
   \`\`\`

4. Generate report:
   - Architectural assessment
   - Code quality metrics
   - Improvement recommendations
   - Refactoring opportunities

5. Store findings:
   \`\`\`javascript
   mcp__serena__write_memory({
     memory_name: "code-analysis-$1",
     content: "findings and recommendations"
   })
   \`\`\`

File to analyze: $1
```

#### 3. Context Restoration Command

**.claude/commands/restore-context.md:**
```markdown
---
description: Restore full project context for new session
---

# Restore Session Context

## Context Loading Sequence

1. Read PROJECT_CONTEXT.md (persistent memory)

2. Load shared context files:
   - .shared-memory/context/architectural-decisions.json
   - .shared-memory/context/api-contracts.json
   - .shared-memory/context/component-dependencies.json
   - .shared-memory/context/agent-coordination.json

3. Review current state:
   - TodoList status
   - Recent git commits (last 10)
   - Active Plane issues
   - Slack channel activity

4. Identify priorities:
   - Incomplete tasks
   - Blocking issues
   - Performance bottlenecks
   - Technical debt

5. Generate session plan:
   - Top 3 priorities
   - Required agents
   - Estimated complexity
   - Resource allocation

Context restored. Ready for work.
```

#### 4. Performance Audit Command

**.claude/commands/perf-audit.md:**
```markdown
---
description: Comprehensive performance audit with metrics
---

# Performance Audit: $ARGUMENTS

## Audit Checklist

1. API Response Times:
   - Cortex API: Target <500ms
   - Neural API: Target <300ms
   - Search: Target <200ms

2. Database Performance:
   - PostgreSQL query times
   - Neo4j graph traversal
   - Qdrant vector search
   - Redis cache hit rate

3. Frontend Metrics:
   - Component render times
   - Bundle size analysis
   - Memory usage patterns
   - FPS in visualizations

4. Generate Report:
   - Current vs target metrics
   - Bottleneck identification
   - Optimization recommendations
   - Implementation priorities

5. Create Issues:
   - Plane issues for critical items
   - Slack alerts for blockers
   - TodoWrite for action items

Focus area: $ARGUMENTS
```

### Advanced Command Patterns

#### Command with Bash Execution

```markdown
---
description: Run comprehensive test suite with coverage report
---

# Test Suite: $ARGUMENTS

\`\`\`bash
# Run tests with coverage
npm test -- --coverage --testPathPattern=$ARGUMENTS

# Generate HTML report
npm run test:report

# Check coverage thresholds
npm run test:validate-coverage

# Post results to Slack
curl -X POST $SLACK_WEBHOOK \
  -H 'Content-Type: application/json' \
  -d '{"text":"Test results: $ARGUMENTS"}'
\`\`\`

Test scope: $ARGUMENTS
```

#### Command with File References

```markdown
---
description: Review changes with architectural validation
---

# Architectural Review

Review these files for architectural compliance:
@src/cortex/services/knowledge_graph.py
@src/neurogarden/src/components/KnowledgeGraph/

Check against:
@.shared-memory/context/architectural-decisions.json

Validate:
1. Follows established patterns
2. Maintains separation of concerns
3. Uses proper error handling
4. Includes comprehensive tests
5. Updates documentation

Generate review report with recommendations.
```

### Command Namespacing

**Organization Pattern (like Claude Command Suite):**

```
.claude/commands/
├── dev/
│   ├── code-review.md
│   ├── debug-error.md
│   └── refactor.md
├── test/
│   ├── generate-tests.md
│   ├── run-e2e.md
│   └── coverage-report.md
├── deploy/
│   ├── production.md
│   ├── staging.md
│   └── rollback.md
└── docs/
    ├── api-docs.md
    ├── architecture.md
    └── update-readme.md
```

**Usage:**
```
/dev:code-review
/test:generate-tests
/deploy:production
```

---

## Custom Agent Patterns

### Agent-First Design Principles

**Break Problems into Focused Missions:**
```javascript
// Instead of: Generic "build feature" task
Task("Developer", "Build search feature", "coder")

// Use: Focused, incremental missions
Task("Research Specialist",
  "Analyze existing search implementations. " +
  "Use mcp__serena__search_for_pattern to find patterns. " +
  "Store findings in memory: synapse/search-analysis",
  "researcher")

Task("System Architect",
  "Design search architecture based on research findings. " +
  "Read synapse/search-analysis memory. " +
  "Create API contracts in .shared-memory/context/",
  "system-architect")

Task("Backend Developer",
  "Implement search API using architectural design. " +
  "Use mcp__serena__replace_symbol_body for surgical edits. " +
  "Follow contracts in .shared-memory/context/api-contracts.json",
  "backend-dev")
```

### Context Priming Strategies

**Load Context Before Work:**
```javascript
Task("Context Loader Agent",
  "FIRST: Read PROJECT_CONTEXT.md. " +
  "THEN: Load .shared-memory/context/*.json files. " +
  "FINALLY: Summarize current project state and priorities. " +
  "Store summary in synapse/session/current-state",
  "general-purpose")

// Other agents reference this context
Task("Implementation Agent",
  "Read synapse/session/current-state for context. " +
  "Implement feature following loaded patterns...",
  "backend-dev")
```

### Specialized Agent Creation

**Create Domain-Specific Agents:**

```javascript
// Database Migration Agent
Task("Database Migration Specialist",
  "Review database schema changes. " +
  "Generate migration scripts for PostgreSQL and Neo4j. " +
  "Validate data integrity. " +
  "Create rollback procedures. " +
  "Test migration in isolated environment. " +
  "Document breaking changes.",
  "backend-dev")

// Neural Processing Agent
Task("Neural Processing Specialist",
  "Optimize neural pathway calculations. " +
  "Review decay algorithms for biological accuracy. " +
  "Benchmark performance (target: <30s processing). " +
  "Validate consolidation mechanisms. " +
  "Update neural API endpoints.",
  "code-analyzer")

// Integration Testing Agent
Task("Integration Test Specialist",
  "Create E2E test scenarios. " +
  "Use Playwright for browser automation. " +
  "Test cross-service communication. " +
  "Validate API contracts. " +
  "Generate test coverage reports (80%+ target).",
  "tester")
```

### Agent Coordination Hierarchies

**Synapse-Specific Coordination Pattern:**

```javascript
[Single Message - Full Feature Implementation]:

// Level 1: Communication (MANDATORY FIRST)
Task("Slack Communication Agent",
  "Monitor all agent activities. " +
  "Post updates to #synapse-progress. " +
  "Alert #synapse-alerts on blockers.",
  "general-purpose")

Task("Plane Project Manager",
  "Create feature epic in SYNAP project. " +
  "Break into sub-tasks. " +
  "Track progress and update states.",
  "planner")

// Level 2: Orchestration
Task("Multi-Agent Coordinator",
  "Coordinate all development agents. " +
  "Monitor dependencies and bottlenecks. " +
  "Ensure parallel execution where possible. " +
  "Escalate blockers to communication layer.",
  "multi-agent-coordinator")

// Level 3: Specialized Work
Task("Research Specialist",
  "Analyze requirements. Use Serena for code exploration.",
  "researcher")

Task("System Architect",
  "Design system with architectural decisions documented.",
  "system-architect")

Task("Backend Developer",
  "Implement APIs with Serena surgical edits.",
  "backend-dev")

Task("Frontend Developer",
  "Build Vue components with state management.",
  "coder")

Task("Performance Monitor",
  "Track metrics. Identify bottlenecks.",
  "perf-analyzer")

Task("Quality Validator",
  "Comprehensive testing. Production readiness check.",
  "production-validator")

Task("Documentation Engineer",
  "Generate complete documentation package.",
  "documentation-engineer")

// Level 4: Batch Operations
TodoWrite { todos: [10 comprehensive tasks] }
```

### Agent Communication Protocol

**Memory-Based Agent Communication:**

```javascript
// Producer Agent
Task("Data Collection Agent",
  "Gather metrics from all services. " +
  "Store in memory: synapse/metrics/current. " +
  "Format: { timestamp, service, metrics[] }",
  "code-analyzer")

// Consumer Agent
Task("Analysis Agent",
  "Read synapse/metrics/current memory. " +
  "Analyze patterns and anomalies. " +
  "Store analysis in synapse/analysis/results. " +
  "Generate recommendations.",
  "perf-analyzer")

// Final Consumer
Task("Reporting Agent",
  "Read synapse/analysis/results. " +
  "Generate executive summary. " +
  "Post to Slack #synapse-status. " +
  "Update Plane dashboard.",
  "general-purpose")
```

---

## Hook System Best Practices

### Hook Types and Use Cases

**Pre-Tool Hooks** (before tool execution):
- Input validation
- Context preparation
- Permission checks
- Environment setup

**Post-Tool Hooks** (after tool execution):
- Output formatting
- Logging and metrics
- State updates
- Notification triggers

### Hook Configuration Location

**~/.config/claude/config.json:**
```json
{
  "hooks": {
    "pre-tool": {
      "edit": "~/.claude/hooks/pre-edit.sh",
      "write": "~/.claude/hooks/pre-write.sh",
      "bash": "~/.claude/hooks/pre-bash.sh"
    },
    "post-tool": {
      "edit": "~/.claude/hooks/post-edit.sh",
      "write": "~/.claude/hooks/post-write.sh",
      "bash": "~/.claude/hooks/post-bash.sh"
    }
  }
}
```

### Synapse-Specific Hook Examples

#### 1. Pre-Edit Hook: Code Quality Check

**~/.claude/hooks/pre-edit.sh:**
```bash
#!/bin/bash

FILE=$1

# Check if file is Python
if [[ "$FILE" == *.py ]]; then
    # Run linting
    ruff check "$FILE" 2>/dev/null || true

    # Type checking
    mypy "$FILE" 2>/dev/null || true
fi

# Check if file is JavaScript/TypeScript
if [[ "$FILE" == *.js ]] || [[ "$FILE" == *.ts ]]; then
    # ESLint check
    eslint "$FILE" --quiet 2>/dev/null || true
fi

# Context management: Track file in dependency graph
if [[ -f ".shared-memory/context/component-dependencies.json" ]]; then
    jq --arg file "$FILE" --arg timestamp "$(date -Iseconds)" \
       '.lastModified[$file] = $timestamp' \
       .shared-memory/context/component-dependencies.json > /tmp/deps.json
    mv /tmp/deps.json .shared-memory/context/component-dependencies.json
fi
```

#### 2. Post-Edit Hook: Auto-Format and Test

**~/.claude/hooks/post-edit.sh:**
```bash
#!/bin/bash

FILE=$1

# Python: Auto-format with black
if [[ "$FILE" == *.py ]]; then
    black "$FILE" --quiet 2>/dev/null
    isort "$FILE" --quiet 2>/dev/null

    # Run related tests
    TEST_FILE=$(echo "$FILE" | sed 's/src/tests/' | sed 's/.py/_test.py/')
    if [[ -f "$TEST_FILE" ]]; then
        pytest "$TEST_FILE" --quiet -x 2>/dev/null || true
    fi
fi

# JavaScript: Prettier
if [[ "$FILE" == *.js ]] || [[ "$FILE" == *.vue ]]; then
    prettier --write "$FILE" 2>/dev/null
fi

# Update context files
if [[ "$FILE" == *"api/"* ]] || [[ "$FILE" == *"routes/"* ]]; then
    # Trigger API contract update
    node scripts/update-api-contracts.js "$FILE" 2>/dev/null || true
fi

# Slack notification for critical files
if [[ "$FILE" == *"knowledge_graph.py" ]] || [[ "$FILE" == *"pathway_manager.py" ]]; then
    curl -X POST "$SLACK_WEBHOOK" \
         -H 'Content-Type: application/json' \
         -d "{\"text\":\"Critical file modified: $FILE\"}" 2>/dev/null || true
fi
```

#### 3. Pre-Bash Hook: Safety Validation

**~/.claude/hooks/pre-bash.sh:**
```bash
#!/bin/bash

COMMAND=$1

# Block dangerous commands
if echo "$COMMAND" | grep -qE 'rm -rf /|format|mkfs|dd if='; then
    echo "❌ Blocked dangerous command: $COMMAND"
    exit 1
fi

# Block production database commands without confirmation
if echo "$COMMAND" | grep -qE 'psql.*production|neo4j.*production'; then
    echo "⚠️  Production database command detected: $COMMAND"
    echo "Requires explicit confirmation"
    exit 1
fi

# Log all commands
echo "[$(date -Iseconds)] $COMMAND" >> .claude/command-history.log
```

#### 4. Post-Bash Hook: Metric Collection

**~/.claude/hooks/post-bash.sh:**
```bash
#!/bin/bash

COMMAND=$1
EXIT_CODE=$2

# Record metrics
cat << EOF >> .claude/metrics.jsonl
{"timestamp":"$(date -Iseconds)","command":"$COMMAND","exit_code":$EXIT_CODE}
EOF

# Test command tracking
if echo "$COMMAND" | grep -q "npm test\|pytest"; then
    if [ $EXIT_CODE -eq 0 ]; then
        # Post success to Slack
        curl -X POST "$SLACK_WEBHOOK" \
             -H 'Content-Type: application/json' \
             -d '{"text":"✅ Tests passed"}' 2>/dev/null || true
    else
        # Post failure alert
        curl -X POST "$SLACK_WEBHOOK_ALERTS" \
             -H 'Content-Type: application/json' \
             -d '{"text":"❌ Tests failed: '"$COMMAND"'"}' 2>/dev/null || true
    fi
fi

# Build command tracking
if echo "$COMMAND" | grep -q "npm run build\|docker build"; then
    DURATION=$(cat .claude/command-history.log | tail -1 | cut -d' ' -f2)
    # Store build metrics
    jq --arg cmd "$COMMAND" --arg duration "$DURATION" \
       '.builds += [{"command":$cmd,"duration":$duration}]' \
       .claude/build-metrics.json > /tmp/metrics.json || echo '{"builds":[]}' > /tmp/metrics.json
    mv /tmp/metrics.json .claude/build-metrics.json
fi
```

### MCP-Specific Hooks

**Hook for MCP Tool Usage:**

```json
{
  "hooks": {
    "pre-tool": {
      "mcp__plane__create_issue": "~/.claude/hooks/pre-plane-issue.sh",
      "mcp__slack-block-mcp__post_message": "~/.claude/hooks/pre-slack-post.sh"
    },
    "post-tool": {
      "mcp__serena__replace_symbol_body": "~/.claude/hooks/post-serena-edit.sh"
    }
  }
}
```

**~/.claude/hooks/post-serena-edit.sh:**
```bash
#!/bin/bash

# Arguments from Serena
SYMBOL=$1
FILE=$2

# Update component dependency graph
node << 'EOF'
const fs = require('fs');
const depsFile = '.shared-memory/context/component-dependencies.json';
const deps = JSON.parse(fs.readFileSync(depsFile));

const symbol = process.env.SYMBOL;
const file = process.env.FILE;

if (!deps.modifications) deps.modifications = [];
deps.modifications.push({
  timestamp: new Date().toISOString(),
  symbol,
  file
});

fs.writeFileSync(depsFile, JSON.stringify(deps, null, 2));
EOF

# Trigger related test execution
TEST_FILE=$(echo "$FILE" | sed 's/src/tests/' | sed 's/.py/_test.py/')
if [[ -f "$TEST_FILE" ]]; then
    pytest "$TEST_FILE" --quiet -x
fi
```

### Hook Best Practices

1. **Keep hooks fast** (<100ms execution)
2. **Fail gracefully** (non-zero exit codes for blocking issues)
3. **Log everything** (command history, metrics)
4. **Use environment variables** for configuration
5. **Test hooks independently** before deployment
6. **Version control hooks** (store in `.claude/hooks/`)

---

## MCP Integration Patterns

### Configuration Best Practices

**Multi-Scope Strategy:**

```json
// ~/.config/claude/config.json (global)
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "mcp-context7"]
    },
    "sequential-thinking": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sequential-thinking"]
    }
  }
}

// .mcp.json (project-specific)
{
  "mcpServers": {
    "plane": {
      "command": "npx",
      "args": ["-y", "plane-mcp"],
      "env": {
        "PLANE_API_KEY": "${PLANE_API_KEY}",
        "PLANE_BASE_URL": "http://192.168.86.60:8887"
      }
    },
    "slack-block-mcp": {
      "command": "npx",
      "args": ["-y", "slack-block-mcp"],
      "env": {
        "SLACK_BOT_TOKEN": "${SLACK_BOT_TOKEN}"
      }
    }
  }
}
```

### Context Optimization

**Problem:** MCP tools can consume 60K+ tokens before conversation starts

**Solutions:**

1. **Selective MCP Loading:**
```javascript
// In CLAUDE.md, specify which MCPs to use for which tasks
## MCP Usage Guidelines

**Code Tasks** → Serena only
**Project Tracking** → Plane only
**Communication** → Slack Block only
**Research** → Context7 + Sequential Thinking
**Testing** → Playwright only

Disable unused MCPs before starting work.
```

2. **Dynamic MCP Control:**
```bash
# Start Claude Code with specific MCPs
claude --mcp plane,slack-block-mcp

# Or use environment variable
export CLAUDE_MCP_SERVERS="serena,plane"
claude
```

3. **MCP Lazy Loading Pattern:**
```javascript
// Only load MCP when needed
Task("MCP Manager Agent",
  "Enable Plane MCP for project tracking. " +
  "Disable other MCPs to save context. " +
  "Re-enable after task completion.",
  "general-purpose")
```

### Synapse MCP Integration Patterns

**1. Serena for Code Intelligence:**

```javascript
// Exploration workflow
Task("Code Explorer",
  "Use Serena to map codebase: " +
  "1. mcp__serena__get_symbols_overview for each core file " +
  "2. mcp__serena__find_symbol for specific components " +
  "3. mcp__serena__find_referencing_symbols for impact analysis " +
  "4. Store findings in synapse/code-map memory",
  "code-analyzer")

// Surgical editing workflow
Task("Code Editor",
  "Read synapse/code-map for context. " +
  "Use mcp__serena__replace_symbol_body for precise updates. " +
  "Avoid full file reads/writes. " +
  "Update component-dependencies.json after each edit.",
  "backend-dev")
```

**2. Plane + Slack Integration:**

```javascript
// Communication workflow
Task("Communication Coordinator",
  "1. mcp__plane__create_issue (track work) " +
  "2. mcp__slack-block-mcp__post_interactive_message (notify team) " +
  "3. During work: mcp__plane__add_issue_comment (progress updates) " +
  "4. During work: mcp__slack-block-mcp__create_progress_tracker " +
  "5. On completion: mcp__plane__update_issue (state: Done) " +
  "6. On completion: mcp__slack-block-mcp__post_message (#synapse-wins)",
  "general-purpose")
```

**3. Context7 for Documentation:**

```javascript
// Research workflow
Task("Documentation Researcher",
  "Use Context7 to research best practices: " +
  "1. mcp__context7__get-library-docs /anthropics/claude-code " +
  "2. mcp__context7__get-library-docs /vuejs/core " +
  "3. mcp__context7__get-library-docs /fastapi/fastapi " +
  "Synthesize findings into implementation guide. " +
  "Store in .shared-memory/context/research-findings.json",
  "researcher")
```

**4. Playwright for E2E Testing:**

```javascript
// Testing workflow
Task("E2E Test Engineer",
  "Use Playwright for browser automation: " +
  "1. mcp__playwright__browser_navigate to app " +
  "2. mcp__playwright__browser_click on elements " +
  "3. mcp__playwright__browser_screenshot for documentation " +
  "4. Validate workflows (upload, search, visualize) " +
  "Generate test report with screenshots.",
  "tester")
```

### MCP Security Patterns

**Credential Management:**

```bash
# .env (gitignored)
PLANE_API_KEY=your-key-here
SLACK_BOT_TOKEN=xoxb-your-token
GITHUB_TOKEN=ghp_your-token

# .mcp.json references environment variables
{
  "mcpServers": {
    "plane": {
      "env": {
        "PLANE_API_KEY": "${PLANE_API_KEY}"
      }
    }
  }
}
```

**MCP Safety Scanning:**

```bash
# Install MCP safety scanner
npm install -g @mcp/safety-scanner

# Scan before production
mcp-safety-scan .mcp.json

# Output: security vulnerabilities, credential exposure, malicious patterns
```

### MCP Performance Monitoring

**Track MCP Usage:**

```javascript
// Post-tool hook for MCP monitoring
// ~/.claude/hooks/post-mcp-tool.sh
#!/bin/bash

MCP_TOOL=$1
DURATION=$2

# Log MCP usage
echo "[$(date -Iseconds)] $MCP_TOOL ${DURATION}ms" >> .claude/mcp-metrics.log

# Alert on slow MCPs (>1000ms)
if [ "$DURATION" -gt 1000 ]; then
    curl -X POST "$SLACK_WEBHOOK" \
         -H 'Content-Type: application/json' \
         -d '{"text":"⚠️ Slow MCP: '"$MCP_TOOL"' ('"$DURATION"'ms)"}'
fi

# Update metrics dashboard
node scripts/update-mcp-dashboard.js "$MCP_TOOL" "$DURATION"
```

---

## Session Management

### Session Start Protocol

**Automated Context Restoration:**

```markdown
# .claude/commands/session-start.md

---
description: Initialize session with full context restoration
---

# Session Start Protocol

## 1. Load Persistent Memory
Read PROJECT_CONTEXT.md for session history and decisions.

## 2. Restore Shared Context
Load all files from .shared-memory/context/:
- architectural-decisions.json (technical choices)
- api-contracts.json (service specifications)
- component-dependencies.json (system relationships)
- agent-coordination.json (collaboration protocols)

## 3. Review Current State
- Git status and recent commits (last 10)
- TodoList.md for incomplete tasks
- Active Plane issues (SYNAP project)
- Recent Slack activity (#synapse-status)

## 4. Identify Priorities
Generate top 3 priorities based on:
- Blocking issues
- High-priority tasks
- Performance bottlenecks
- Technical debt

## 5. Agent Planning
Determine required agents:
- Slack + Plane (MANDATORY)
- Coordination layer (if complex)
- Specialized agents (based on task)

## 6. Session Summary
Output:
- Current project state
- Top priorities (ranked)
- Recommended agent configuration
- Estimated complexity
- Resource requirements

Session initialized. Ready for work.
```

### Checkpoint System

**Progressive Checkpoints:**

```bash
# After significant progress
/checkpoint save "Implemented search API - 5 endpoints complete"

# Before risky changes
/checkpoint save "Pre-refactor: neural decay algorithm"

# After testing success
/checkpoint save "All E2E tests passing (190 tests)"
```

**Automated Checkpointing (via hooks):**

```bash
# ~/.claude/hooks/post-bash.sh
if echo "$COMMAND" | grep -q "git commit"; then
    # Auto-checkpoint after commits
    COMMIT_MSG=$(git log -1 --pretty=%B)
    claude checkpoint save "Git commit: $COMMIT_MSG"
fi
```

### Session Closure Protocol

```markdown
# .claude/commands/session-close.md

---
description: Properly close session with full state preservation
---

# Session Closure Protocol

## 1. Finalize Work
- Ensure all files saved
- Run final tests
- Commit changes to git

## 2. Update Context Files
Update .shared-memory/context/:
- Add new architectural decisions
- Update API contracts
- Refresh component dependencies
- Document agent coordination insights

## 3. Update PROJECT_CONTEXT.md
Add session summary:
- Work completed
- Files modified
- Agents used
- Performance metrics
- Next priorities

## 4. Todo List Cleanup
- Mark completed tasks as done
- Add new discovered tasks
- Prioritize remaining work

## 5. Communication
- Post session summary to #synapse-status
- Update all Plane issues
- Create follow-up issues if needed

## 6. Create Checkpoint
Save final checkpoint with session summary.

## 7. Export Metrics
Generate session report:
- Duration
- Files modified
- Lines added/removed
- Test coverage delta
- Agent efficiency

Session closed. State preserved for next session.
```

### Context Continuity Patterns

**Memory Namespaces for Sessions:**

```javascript
// Session-specific memory
Task("Session Manager",
  "Store session state in synapse/session/${SESSION_ID}/ : " +
  "- synapse/session/${SESSION_ID}/priorities " +
  "- synapse/session/${SESSION_ID}/decisions " +
  "- synapse/session/${SESSION_ID}/progress " +
  "- synapse/session/${SESSION_ID}/blockers",
  "general-purpose")

// Cross-session memory
Task("Knowledge Manager",
  "Store persistent knowledge in synapse/knowledge/ : " +
  "- synapse/knowledge/patterns (reusable patterns) " +
  "- synapse/knowledge/architecture (system design) " +
  "- synapse/knowledge/best-practices (learned optimizations)",
  "general-purpose")
```

**Session Handoff:**

```javascript
Task("Session Handoff Agent",
  "Prepare handoff document: " +
  "1. Read current session state (synapse/session/current) " +
  "2. Summarize completed work " +
  "3. List pending tasks with context " +
  "4. Document blockers and dependencies " +
  "5. Recommend next agent configuration " +
  "6. Store in synapse/session/handoff " +
  "7. Post to #synapse-status for team visibility",
  "general-purpose")
```

---

## Community Best Practices

### From awesome-claude-code

**1. ClaudeKit Integration:**
- Auto-save checkpointing every N edits
- Code quality hooks (linting, formatting)
- Custom statusline with project metrics
- Enhanced file navigation

**2. Speech-to-Text Workflows:**
- Dictate complex requirements
- Voice-driven code reviews
- Accessibility for hands-free coding

**3. Containerized Development:**
```bash
# .claude/commands/dev-container.md
docker run -it --rm \
  -v $(pwd):/workspace \
  -w /workspace \
  claude-dev-env:latest \
  claude --mcp plane,slack-block-mcp
```

**4. Claude Composer Enhancements:**
- Small but meaningful workflow improvements
- Better diff visualization
- Enhanced context awareness

### From Claude Command Suite

**Professional Command Patterns:**

1. **Namespace Organization:**
```
/project:init - Initialize project structure
/project:analyze - Analyze project health
/project:optimize - Optimize performance

/dev:review - Code review workflow
/dev:refactor - Refactoring assistant
/dev:debug - Debug helper

/test:generate - Generate test cases
/test:coverage - Coverage analysis
/test:e2e - E2E test runner
```

2. **Simulation Commands:**
```
/simulation:business-scenario - Test business logic
/simulation:digital-twin - Create system replica
/simulation:stress-test - Load testing
```

3. **Orchestration Commands:**
```
/orchestration:pipeline - CI/CD pipeline
/orchestration:deploy - Deployment workflow
/orchestration:rollback - Rollback procedure
```

### Emerging Patterns (2025)

**1. AI Reality Simulators:**
- Business scenario exploration
- Digital twin creation
- Predictive modeling

**2. Agent Specialization:**
- Domain-specific personas
- Task-optimized agents
- Coordination hierarchies

**3. Workflow Automation:**
- Git workflow integration
- Automated documentation
- Continuous validation

**4. Context Management:**
- Dynamic context loading
- Selective MCP enabling
- Memory-based state sharing

---

## Synapse-Specific Optimizations

### CLAUDE.md Template for Synapse

**Optimized for context efficiency and agent clarity:**

```markdown
# Synapse - Neural Knowledge Processing

## 🚨 CRITICAL RULES

### 1. Communication First (ABSOLUTE)
ALWAYS spawn first:
- Slack Agent (#synapse-status, #synapse-alerts, #synapse-wins)
- Plane PM (SYNAP project: 67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13)

### 2. Batch Operations (1 message = all ops)
- TodoWrite: 5-10+ todos
- All agents in ONE message
- All file ops parallel

### 3. File Organization
Never root: Use /src, /tests, /docs, /config, /scripts

## 🧠 Serena First for Code
| Task | Serena Tool |
|------|-------------|
| Explore | get_symbols_overview |
| Find | find_symbol |
| Edit | replace_symbol_body |
| Track | find_referencing_symbols |

## 📋 Agent Selection
| Need | Agent |
|------|-------|
| Multi-agent | agent-organizer |
| Backend | backend-dev |
| Frontend | coder |
| Analysis | code-analyzer |
| Testing | tester |
| Performance | perf-analyzer |

## 🔧 Quick Commands
\`\`\`bash
npm start              # Start app
npm test               # Run tests
./scripts/start-all.sh # All services
\`\`\`

## 🧠 Context Files (READ FIRST)
- PROJECT_CONTEXT.md - Session history
- .shared-memory/context/*.json - Technical decisions

## 🎯 Performance Targets
- Processing: <30s (10-page docs)
- API: <500ms
- Coverage: 80%+

## 🔗 Integration
**Plane:** http://192.168.86.60:8887/synapse/...
**Slack:** #synapse-* channels
**Services:**
- Cortex: :8000
- Neural: :8001
- NeuroGarden: :5173
```

### Custom Commands for Synapse

**Essential command set:**

1. `/synapse-start` - Full session initialization
2. `/synapse-feature` - Feature implementation workflow
3. `/synapse-test` - Comprehensive testing
4. `/synapse-deploy` - Production deployment
5. `/synapse-perf` - Performance audit
6. `/synapse-docs` - Documentation generation
7. `/synapse-close` - Session closure

### Agent Coordination Optimization

**Optimized agent pattern for Synapse:**

```javascript
// Simple (1-2 files): 3 agents
[Message]:
  Task("Slack", "...", "general-purpose")
  Task("Plane", "...", "planner")
  Task("Developer", "...", "backend-dev")

// Medium (3-5 files): 6 agents
[Message]:
  Task("Slack", "...", "general-purpose")
  Task("Plane", "...", "planner")
  Task("Agent Organizer", "...", "agent-organizer")
  Task("Researcher", "...", "researcher")
  Task("Backend Dev", "...", "backend-dev")
  Task("Tester", "...", "tester")

// Complex (6+ files): 10 agents
[Message]:
  Task("Slack", "...", "general-purpose")
  Task("Plane", "...", "planner")
  Task("Multi-Agent Coordinator", "...", "multi-agent-coordinator")
  Task("Agent Organizer", "...", "agent-organizer")
  Task("Researcher", "...", "researcher")
  Task("System Architect", "...", "system-architect")
  Task("Backend Dev", "...", "backend-dev")
  Task("Frontend Dev", "...", "coder")
  Task("Perf Monitor", "...", "perf-analyzer")
  Task("Quality Validator", "...", "production-validator")
```

### Hook System for Synapse

**Production-ready hooks:**

```bash
# Pre-edit: Validate against architectural decisions
~/.claude/hooks/pre-edit-synapse.sh

# Post-edit: Update context files + run tests
~/.claude/hooks/post-edit-synapse.sh

# Pre-bash: Safety checks + logging
~/.claude/hooks/pre-bash-synapse.sh

# Post-bash: Metrics + notifications
~/.claude/hooks/post-bash-synapse.sh

# MCP-specific: Track Serena edits
~/.claude/hooks/post-serena-synapse.sh
```

### Context Efficiency

**Minimize token usage:**

1. **Compact CLAUDE.md** (current: well-optimized)
2. **Selective MCP loading** (Serena for code, Plane for tracking)
3. **Memory-based state** (avoid re-reading files)
4. **Batched operations** (reduce message count)
5. **Progressive context** (load as needed)

---

## Appendix: Quick Reference

### Essential Patterns

**Session Start:**
```
1. /synapse-start (or /session-start)
2. Read PROJECT_CONTEXT.md
3. Load .shared-memory/context/*.json
4. Review TodoList.md
5. Check Plane issues
```

**Work Execution:**
```
1. ALWAYS spawn Slack + Plane first
2. Batch all operations in ONE message
3. Use Serena for code tasks
4. Update context files during work
5. Track progress in TodoWrite
```

**Session End:**
```
1. /synapse-close (or /session-close)
2. Update PROJECT_CONTEXT.md
3. Update context files
4. Commit changes
5. Post summary to Slack
6. Update Plane issues
```

### Command Templates

**Feature Implementation:**
```bash
/synapse-feature "Search Functionality"
# Spawns: Slack, Plane, Coordinator, Specialists
# Delivers: Code, tests, docs, context updates
```

**Performance Audit:**
```bash
/synapse-perf "API response times"
# Analyzes: Current metrics vs targets
# Delivers: Report, issues, recommendations
```

**Documentation:**
```bash
/synapse-docs "API Reference"
# Generates: Complete API documentation
# Updates: Docs folder, README, context
```

### MCP Quick Reference

**Code Intelligence (Serena):**
```
mcp__serena__get_symbols_overview
mcp__serena__find_symbol
mcp__serena__replace_symbol_body
mcp__serena__find_referencing_symbols
```

**Project Management (Plane):**
```
mcp__plane__create_issue
mcp__plane__update_issue
mcp__plane__add_issue_comment
mcp__plane__list_issues
```

**Communication (Slack):**
```
mcp__slack-block-mcp__post_interactive_message
mcp__slack-block-mcp__create_progress_tracker
mcp__slack-block-mcp__post_message
```

### Agent Quick Reference

**Coordination:**
- multi-agent-coordinator
- agent-organizer
- swarm-orchestrator

**Development:**
- backend-dev
- coder (frontend)
- system-architect
- code-analyzer

**Quality:**
- tester
- production-validator
- perf-analyzer
- reviewer

**Communication:**
- general-purpose (Slack)
- planner (Plane)
- documentation-engineer

---

## Research Sources

1. **Official Documentation:**
   - Claude Code Best Practices (anthropic.com)
   - Slash Commands Reference (docs.claude.com)
   - Hooks Reference (docs.claude.com)
   - MCP Integration Guide (docs.claude.com)

2. **Community Resources:**
   - awesome-claude-code (hesreallyhim/awesome-claude-code)
   - Claude Command Suite (qdhenry/Claude-Command-Suite)
   - Claude Sub-Agents (webdevtodayjason/sub-agents)

3. **2025 Best Practices:**
   - ClaudeLog (claudelog.com)
   - Builder.io Guide (builder.io/blog/claude-code)
   - Skywork AI (skywork.ai/blog)
   - LiquidMetal AI (liquidmetal.ai)

4. **Technical Patterns:**
   - MCP Integration (scottspence.com)
   - Hook Automation (medium.com/@joe.njenga)
   - Context Optimization (various sources)

---

**Document Version**: 1.0.0
**Last Updated**: 2025-10-02
**Maintained By**: Synapse Development Team
**Status**: Production Ready

---

## Usage Notes

This guide is designed to be:
- **Actionable**: Every pattern includes implementation details
- **Synapse-Specific**: Optimized for our workflow and architecture
- **Context-Efficient**: Reduces token usage while maintaining clarity
- **Production-Ready**: Battle-tested patterns from community and official sources

Use this as:
1. **Reference**: Quick lookup for best practices
2. **Template**: Copy patterns for your implementations
3. **Training**: Onboard new team members
4. **Evolution**: Update as new patterns emerge

**Next Steps:**
1. Implement custom commands in `.claude/commands/`
2. Set up hooks in `~/.claude/hooks/`
3. Optimize CLAUDE.md based on patterns here
4. Train agents using specialized patterns
5. Monitor and refine based on usage metrics
