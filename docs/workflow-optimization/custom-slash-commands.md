# Synapse Custom Slash Commands

**Version**: 1.0.0
**Created**: 2025-10-02
**Purpose**: Automate common Synapse operations and enforce best practices

## Overview

Custom slash commands for Claude Code that streamline Synapse development workflows. Each command integrates with Plane project management, Slack notifications, and the existing architecture.

---

## 📋 Command Index

| Command | Purpose | Complexity | Priority |
|---------|---------|------------|----------|
| `/synapse:analyze` | Quick component analysis | Simple | High |
| `/synapse:test` | Run component tests | Simple | High |
| `/synapse:optimize` | Create optimization PRD | Medium | Medium |
| `/synapse:refactor` | Plan and execute refactoring | Complex | Medium |
| `/synapse:deploy` | Deployment procedures | Medium | High |
| `/synapse:debug` | Systematic debugging | Complex | High |
| `/synapse:context` | Reload full context | Simple | High |
| `/synapse:cleanup` | Identify and remove bloat | Medium | Low |
| `/synapse:memory` | Manage project memory | Simple | Medium |
| `/synapse:workflow` | Execute standard workflows | Complex | High |

---

## 1. `/synapse:analyze [component]`

**Purpose**: Quick analysis of Synapse components (cortex/neurogarden/neural).

### Usage

```bash
# Analyze specific component
/synapse:analyze cortex

# Analyze with depth
/synapse:analyze neurogarden --depth full

# Analyze multiple components
/synapse:analyze cortex neurogarden neural
```

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `component` | string | Yes | Component name(s): cortex, neurogarden, neural, database |
| `--depth` | enum | No | Analysis depth: quick, standard, full (default: standard) |
| `--output` | string | No | Output format: console, markdown, json (default: console) |

### What It Does

1. **Code Analysis** (using Serena MCP)
   - File structure overview
   - Symbol dependencies
   - Complexity metrics
   - Test coverage stats

2. **Architecture Review**
   - Component boundaries
   - Integration points
   - Data flow patterns
   - Performance bottlenecks

3. **Health Check**
   - Code quality score
   - Technical debt indicators
   - Security vulnerabilities
   - Outdated dependencies

4. **Recommendations**
   - Refactoring opportunities
   - Performance improvements
   - Architecture suggestions

### Implementation

```json
{
  "name": "synapse:analyze",
  "description": "Quick component analysis with Serena MCP",
  "prompt": "Analyze Synapse component: {{component}}. Depth: {{depth}}. Output: {{output}}.\n\nExecute in parallel:\n\n**Analysis Tasks**:\n\n1. **Code Structure** (Serena MCP):\n   - Use mcp__serena__get_symbols_overview for component files\n   - Map dependencies with mcp__serena__find_referencing_symbols\n   - Calculate complexity metrics\n\n2. **Architecture Review**:\n   - Identify integration points\n   - Document data flows\n   - Check component boundaries\n\n3. **Health Metrics**:\n   - Run tests: npm test src/{{component}}/\n   - Check coverage: jest --coverage --testPathPattern={{component}}\n   - Scan dependencies: npm outdated\n\n4. **Generate Report**:\n   - Create analysis report in docs/analysis/{{component}}-{{timestamp}}.md\n   - Post summary to #synapse-dev Slack channel\n   - Update Plane issue if component has active work\n\n**Spawn Agents** (single message):\n\n```javascript\nTask(\"Slack Agent\", \"Post analysis start to #synapse-dev\", \"general-purpose\")\nTask(\"Code Analyzer\", \"Use Serena to analyze component structure\", \"code-analyzer\")\nTask(\"Architecture Reviewer\", \"Review component architecture\", \"system-architect\")\nTask(\"Health Checker\", \"Run tests and check dependencies\", \"tester\")\nTask(\"Report Generator\", \"Generate comprehensive report\", \"documentation-engineer\")\n```\n\n**Output Locations**:\n- Report: `docs/analysis/{{component}}-{{timestamp}}.md`\n- Metrics: `.shared-memory/context/component-health.json`\n- Slack: `#synapse-dev` channel",
  "params": [
    {
      "name": "component",
      "description": "Component to analyze: cortex, neurogarden, neural, database",
      "required": true
    },
    {
      "name": "depth",
      "description": "Analysis depth: quick, standard, full",
      "required": false,
      "default": "standard"
    },
    {
      "name": "output",
      "description": "Output format: console, markdown, json",
      "required": false,
      "default": "console"
    }
  ]
}
```

### Example Output

```
🔍 Analyzing Synapse Component: cortex
────────────────────────────────────────────────────────────

📊 Code Structure
  Files:              47
  Lines of Code:      12,450
  Classes:            18
  Functions:          156
  Complexity Avg:     4.2

🏗️ Architecture
  Integration Points: 8
  External Deps:      23
  Internal Deps:      12
  API Endpoints:      15

✅ Health Metrics
  Test Coverage:      87%
  Tests Passing:      142/145
  Security Issues:    0 critical
  Outdated Deps:      3 minor

💡 Recommendations
  1. Refactor ingestion.py (complexity: 12)
  2. Update pydantic to v2.x
  3. Add integration tests for knowledge_graph.py

📝 Report: docs/analysis/cortex-20251002-0930.md
```

---

## 2. `/synapse:test [component]`

**Purpose**: Run tests for specific Synapse components with intelligent selection.

### Usage

```bash
# Test specific component
/synapse:test cortex

# Test with coverage
/synapse:test neurogarden --coverage

# Test multiple types
/synapse:test neural --types unit,integration,e2e

# Watch mode
/synapse:test cortex --watch
```

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `component` | string | Yes | Component to test: cortex, neurogarden, neural, database, all |
| `--types` | string | No | Test types: unit, integration, e2e, accessibility, performance |
| `--coverage` | boolean | No | Generate coverage report |
| `--watch` | boolean | No | Run in watch mode |
| `--bail` | boolean | No | Stop on first failure |

### Implementation

```json
{
  "name": "synapse:test",
  "description": "Run component tests with intelligent selection",
  "prompt": "Run tests for: {{component}}. Types: {{types}}. Coverage: {{coverage}}.\n\n**Test Execution Strategy**:\n\n1. **Determine Test Scope**:\n   - Component: {{component}}\n   - Types: {{types}}\n   - Pattern: tests/**/*{{component}}*.test.js\n\n2. **Run Tests** (parallel by type):\n   - Unit: `jest tests/unit/{{component}}/ {{coverage_flag}}`\n   - Integration: `jest tests/integration/{{component}}/ {{coverage_flag}}`\n   - E2E: `playwright test tests/e2e/*{{component}}*.spec.js`\n   - Accessibility: `jest tests/accessibility/*{{component}}*.test.js`\n   - Performance: `jest tests/performance/*{{component}}*.test.js`\n\n3. **Collect Results**:\n   - Parse test output\n   - Calculate coverage metrics\n   - Identify failures and flaky tests\n   - Generate summary report\n\n4. **Update Tracking**:\n   - Post results to #synapse-testing Slack\n   - Update Plane issue test status\n   - Store metrics in .shared-memory/context/test-results.json\n\n**Spawn Agents**:\n\n```javascript\nTask(\"Slack Agent\", \"Post test start to #synapse-testing\", \"general-purpose\")\nTask(\"Test Runner\", \"Execute test suites in parallel\", \"tester\")\nTask(\"Coverage Analyzer\", \"Calculate coverage metrics\", \"code-analyzer\")\nTask(\"Report Generator\", \"Generate test summary\", \"documentation-engineer\")\n```",
  "params": [
    {
      "name": "component",
      "description": "Component to test",
      "required": true
    },
    {
      "name": "types",
      "description": "Test types (comma-separated)",
      "required": false,
      "default": "unit,integration"
    },
    {
      "name": "coverage",
      "description": "Generate coverage report",
      "required": false,
      "default": false
    },
    {
      "name": "watch",
      "description": "Run in watch mode",
      "required": false,
      "default": false
    },
    {
      "name": "bail",
      "description": "Stop on first failure",
      "required": false,
      "default": false
    }
  ]
}
```

---

## 3. `/synapse:optimize [feature]`

**Purpose**: Create optimization PRD and execution plan.

### Usage

```bash
# Optimize specific feature
/synapse:optimize "PDF upload processing"

# With performance targets
/synapse:optimize "search query" --target "50ms response time"

# Full optimization cycle
/synapse:optimize "neural pathways" --cycle full
```

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `feature` | string | Yes | Feature to optimize |
| `--target` | string | No | Performance target (e.g., "50ms", "1000 items/sec") |
| `--cycle` | enum | No | Optimization cycle: quick, standard, full |

### Implementation Strategy

1. **Baseline Analysis**
   - Current performance metrics
   - Bottleneck identification
   - Resource utilization

2. **Create PRD**
   - Performance requirements
   - Success criteria
   - Implementation approach

3. **Execute Optimization**
   - Profile code paths
   - Apply optimizations
   - Verify improvements

4. **Validation**
   - Run performance tests
   - Compare before/after
   - Document results

---

## 4. `/synapse:refactor [module]`

**Purpose**: Plan and execute safe refactoring with comprehensive testing.

### Usage

```bash
# Refactor specific module
/synapse:refactor "src/cortex/services/ingestion.py"

# With strategy
/synapse:refactor "knowledge_graph" --strategy extract-service

# Dry run first
/synapse:refactor "neural-processor" --dry-run
```

### Key Features

- Automated test generation before refactoring
- Incremental commits with rollback safety
- Code quality verification at each step
- Integration test validation

---

## 5. `/synapse:deploy [env]`

**Purpose**: Execute deployment procedures for different environments.

### Usage

```bash
# Deploy to staging
/synapse:deploy staging

# Production deployment with checks
/synapse:deploy production --checks full

# Deploy specific services
/synapse:deploy production --services cortex,neurogarden
```

### Deployment Steps

1. **Pre-deployment Checks**
   - Run full test suite
   - Check git status
   - Verify environment configs

2. **Build & Package**
   - Build Docker images
   - Run security scans
   - Create deployment manifest

3. **Deploy**
   - Update services
   - Run health checks
   - Verify endpoints

4. **Post-deployment**
   - Monitor metrics
   - Run smoke tests
   - Notify team

---

## 6. `/synapse:debug [issue]`

**Purpose**: Systematic debugging workflow with trace collection.

### Usage

```bash
# Debug specific issue
/synapse:debug "SYNAP-54 document viewer crash"

# With verbose logging
/synapse:debug "search timeout" --verbose

# Interactive debugging
/synapse:debug "neural processing error" --interactive
```

### Debug Workflow

1. **Issue Analysis**
   - Parse error logs
   - Identify stack traces
   - Review recent changes

2. **Reproduction**
   - Create minimal test case
   - Document steps to reproduce
   - Capture state snapshots

3. **Root Cause**
   - Trace execution flow
   - Identify failure point
   - Analyze dependencies

4. **Fix & Validate**
   - Implement fix
   - Add regression test
   - Verify resolution

---

## 7. `/synapse:context`

**Purpose**: Reload full project context from all sources.

### Usage

```bash
# Reload context
/synapse:context

# Force refresh all caches
/synapse:context --force-refresh

# Specific context types
/synapse:context --types architectural,api,dependencies
```

### Context Sources

1. `PROJECT_CONTEXT.md`
2. `.shared-memory/context/*.json`
3. Claude-Flow memory namespaces
4. Recent Plane issues
5. Git commit history

---

## 8. `/synapse:cleanup`

**Purpose**: Identify and remove project bloat.

### Usage

```bash
# Full cleanup scan
/synapse:cleanup

# Safe mode (report only)
/synapse:cleanup --safe

# Specific cleanup types
/synapse:cleanup --types deps,temp,logs
```

### Cleanup Categories

1. **Dependencies**
   - Unused packages
   - Outdated versions
   - Duplicate dependencies

2. **Temporary Files**
   - Old test artifacts
   - Build caches
   - Log files

3. **Code**
   - Dead code
   - Unused imports
   - Deprecated APIs

---

## 9. `/synapse:memory`

**Purpose**: Manage Claude-Flow project memory.

### Usage

```bash
# List all memory
/synapse:memory list

# Search memory
/synapse:memory search "neural decay"

# Export memory
/synapse:memory export --format json

# Clean old entries
/synapse:memory clean --older-than 30d
```

---

## 10. `/synapse:workflow [task-type]`

**Purpose**: Execute standard workflows (TDD, feature, bugfix).

### Usage

```bash
# Start TDD workflow
/synapse:workflow tdd "Add PDF thumbnail generation"

# Feature development workflow
/synapse:workflow feature "Knowledge graph filtering" --ticket SYNAP-65

# Bugfix workflow
/synapse:workflow bugfix "Fix search timeout" --ticket SYNAP-66
```

### Workflow Types

#### TDD Workflow
1. Create failing test
2. Implement minimum code
3. Refactor and optimize
4. Document changes

#### Feature Workflow
1. Create Plane issue
2. Design architecture
3. Implement with tests
4. Review and validate
5. Update documentation

#### Bugfix Workflow
1. Reproduce issue
2. Add regression test
3. Implement fix
4. Verify all tests pass
5. Update changelog

---

## Installation

### Method 1: Automatic Setup

```bash
# Run installation script
./scripts/install-slash-commands.sh

# Verify installation
ls -la .claude/commands/synapse/
```

### Method 2: Manual Setup

```bash
# Create command directory
mkdir -p .claude/commands/synapse

# Copy command definitions
cp docs/workflow-optimization/commands/*.json .claude/commands/synapse/

# Make scripts executable
chmod +x scripts/synapse-*.sh
```

---

## Command Structure

Each command follows this structure:

```json
{
  "name": "synapse:command-name",
  "description": "Brief description",
  "prompt": "Detailed instructions with agent spawning pattern",
  "params": [
    {
      "name": "param1",
      "description": "Parameter description",
      "required": true,
      "default": "default-value"
    }
  ]
}
```

---

## Best Practices

### 1. Always Spawn Communication Agents First

```javascript
// Every command MUST start with:
Task("Slack Agent", "Post to #synapse-dev", "general-purpose")
Task("Plane PM", "Track in SYNAP project", "planner")
// Then work agents...
```

### 2. Use Serena for Code Operations

```javascript
// Prefer Serena for surgical code changes
mcp__serena__find_symbol(...)
mcp__serena__replace_symbol_body(...)
```

### 3. Batch Operations

```javascript
// Single message, all operations
Task("Agent1", "...", "type")
Task("Agent2", "...", "type")
TodoWrite { todos: [...] }
Bash "cmd1 && cmd2"
```

### 4. Store Context

```javascript
// Always update context after decisions
mcp__serena__write_memory({
  memory_name: "optimization-decision",
  content: "Changed algorithm X to Y for 50% speedup"
})
```

---

## Integration with Task Master

All commands integrate with the existing workflow:

1. **Pre-execution**: Check PROJECT_CONTEXT.md
2. **During execution**: Use Task Master agents
3. **Post-execution**: Update context and notify team

---

## Testing Commands

```bash
# Test command execution (dry run)
/synapse:analyze cortex --dry-run

# Verify Plane integration
/synapse:test cortex --verify-plane

# Check Slack notifications
/synapse:optimize "test" --verify-slack
```

---

## Troubleshooting

### Command Not Found

```bash
# Reload Claude configuration
claude mcp restart

# Verify command files exist
ls .claude/commands/synapse/
```

### Serena MCP Not Working

```bash
# Check Serena status
claude mcp status

# Restart Serena server
claude mcp restart serena
```

### Slack/Plane Integration Issues

```bash
# Verify MCP servers
claude mcp list

# Check credentials
echo $PLANE_API_KEY
echo $SLACK_BOT_TOKEN
```

---

## Future Enhancements

1. **Visual Progress Tracking**
   - Real-time command execution visualization
   - Progress bars for long-running operations

2. **Smart Suggestions**
   - Context-aware command recommendations
   - Auto-complete for parameters

3. **Command Chaining**
   - Execute multiple commands in sequence
   - Conditional execution based on results

4. **Custom Workflows**
   - User-defined workflow templates
   - Project-specific commands

---

## Related Documentation

- [Task Master Integration](../task-master/README.md)
- [Workflow Optimization Guide](./workflow-optimization-guide.md)
- [Agent Coordination Patterns](../coordination/agent-patterns.md)
- [Serena MCP Usage](../mcp/serena-guide.md)

---

**Version**: 1.0.0
**Last Updated**: 2025-10-02
**Status**: Production Ready

All commands follow Synapse best practices and integrate seamlessly with existing workflows.
