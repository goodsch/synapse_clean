# MCP Optimization System - Architecture Design

## Executive Summary

A task-based MCP enablement system that intelligently analyzes task requirements and generates minimal MCP configurations, reducing token overhead from 85k+ to 2k-15k tokens on average (70-98% reduction).

**Key Benefits:**
- **Token Savings**: 70-98% reduction in startup overhead
- **Faster Initialization**: Fewer MCPs = faster Claude Code startup
- **Task-Optimized**: Only load what's needed for the specific task
- **Backward Compatible**: Enhances existing workflows without breaking changes

---

## Problem Statement

**Current State:**
- All MCPs load at startup (85,093 tokens overhead)
- Most tasks only need 2-5 MCPs, not all 10+
- Wasted tokens reduce context available for actual work

**Examples of Waste:**
- Bug fix in neural code → needs only serena (2k tokens) but loads all (85k)
- Frontend testing → needs playwright + serena (15k) but loads all (85k)
- Quick code review → needs only serena (2k) but loads all (85k)

**Goal:**
Intelligently analyze tasks and load only required MCPs, maximizing available context window for productive work.

---

## System Architecture

### Component Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     User Input Layer                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ /mcp-optimize│  │ CLI Tool    │  │ Auto-Detection      │ │
│  │ Slash Cmd   │  │ Interface   │  │ (/next integration) │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                  OptimizationAgent (Main)                   │
│  • Coordinates all components                               │
│  • Provides CLI and programmatic interfaces                 │
│  • Handles session management                               │
└─────────────────────────────────────────────────────────────┘
                            ↓
        ┌───────────────────┼───────────────────┐
        ↓                   ↓                   ↓
┌──────────────┐  ┌──────────────┐  ┌──────────────────┐
│ TaskAnalyzer │  │ MCPMatcher   │  │ ProfileManager   │
│              │  │              │  │                  │
│ • Tokenize   │  │ • Score MCPs │  │ • Pre-built      │
│ • Extract    │  │ • Apply rules│  │   profiles       │
│ • Patterns   │  │ • Rank       │  │ • Match tasks    │
└──────────────┘  └──────────────┘  └──────────────────┘
        ↓                   ↓                   ↓
        └───────────────────┼───────────────────┘
                            ↓
                  ┌──────────────────┐
                  │ ConfigGenerator  │
                  │                  │
                  │ • Create .mcp.json
                  │ • Validate config│
                  │ • Preserve env   │
                  └──────────────────┘
                            ↓
                  ┌──────────────────┐
                  │ .mcp.json output │
                  │ (optimized)      │
                  └──────────────────┘
```

---

## Core Components

### 1. TaskAnalyzer

**Location:** `scripts/mcp-optimizer/task-analyzer.js`

**Purpose:** Parse and analyze task descriptions to extract relevant features.

**Functionality:**
```javascript
class TaskAnalyzer {
  /**
   * Analyze task description and extract features
   * @param {string} taskDescription - Raw task description
   * @returns {Object} Analyzed task features
   */
  analyze(taskDescription) {
    return {
      keywords: extractKeywords(taskDescription),
      entities: extractEntities(taskDescription),
      domain: detectDomain(taskDescription),
      complexity: estimateComplexity(taskDescription),
      fileTypes: detectFileTypes(taskDescription),
      confidence: calculateConfidence()
    };
  }

  extractKeywords(text) {
    // Tokenize and extract relevant keywords
    // Remove stop words
    // Stem/lemmatize terms
    // Return weighted keyword list
  }

  extractEntities(text) {
    // Extract named entities:
    // - File paths (src/cortex/...)
    // - Issue IDs (SYNAP-123)
    // - Technology names (PostgreSQL, React)
    // - Action verbs (implement, fix, test)
  }

  detectDomain(text) {
    // Classify task domain:
    // - backend, frontend, database
    // - neural-processing, testing
    // - project-management, documentation
  }
}
```

**Algorithm Details:**

1. **Keyword Extraction:**
   - Tokenize by whitespace and punctuation
   - Remove stop words (the, a, is, etc.)
   - Apply Porter stemming algorithm
   - Weight by TF-IDF if corpus available

2. **Entity Recognition:**
   - Pattern matching for file paths: `/src/`, `tests/`, etc.
   - Issue ID patterns: `SYNAP-\d+`, `#\d+`
   - Technology keywords: case-insensitive matching
   - Action verbs: first word analysis

3. **Domain Detection:**
   - Rule-based classification using keyword presence
   - Weighted scoring for multiple domains
   - Confidence threshold for definitive classification

---

### 2. MCPMatcher

**Location:** `scripts/mcp-optimizer/mcp-matcher.js`

**Purpose:** Match analyzed tasks to required MCPs with scoring.

**Functionality:**
```javascript
class MCPMatcher {
  constructor() {
    this.mcpDatabase = loadMCPDatabase();
  }

  /**
   * Match task features to MCPs
   * @param {Object} taskFeatures - Output from TaskAnalyzer
   * @returns {Array} Ranked list of MCPs with scores
   */
  match(taskFeatures) {
    const scores = {};

    for (const [mcpId, mcpData] of Object.entries(this.mcpDatabase)) {
      scores[mcpId] = this.calculateScore(taskFeatures, mcpData);
    }

    return this.rankAndFilter(scores);
  }

  calculateScore(taskFeatures, mcpData) {
    let score = 0;

    // Keyword matching (0-5 points)
    score += this.scoreKeywordMatch(taskFeatures.keywords, mcpData.keywords);

    // Domain matching (0-3 points)
    score += this.scoreDomainMatch(taskFeatures.domain, mcpData.category);

    // File type matching (0-2 points)
    score += this.scoreFileTypeMatch(taskFeatures.fileTypes, mcpData.fileTypes);

    // Always include core MCPs
    if (mcpData.always_include) score = 10;

    return score;
  }

  rankAndFilter(scores, threshold = 5) {
    // Sort by score descending
    const ranked = Object.entries(scores)
      .sort((a, b) => b[1] - a[1]);

    // Filter by threshold
    const selected = ranked.filter(([id, score]) => score >= threshold);

    // Add dependencies
    return this.addDependencies(selected);
  }

  addDependencies(mcps) {
    // Recursively add required MCPs
    // Resolve conflicts
    // Optimize for minimal set
  }
}
```

**Scoring Algorithm:**

```
Total Score = Keyword Score + Domain Score + File Type Score + Rule Bonuses

Keyword Score (0-5):
  - 1 point per matching keyword (max 5)
  - Weighted by keyword importance

Domain Score (0-3):
  - 3 points: exact domain match
  - 2 points: related domain
  - 1 point: cross-domain utility

File Type Score (0-2):
  - 2 points: primary file type handler
  - 1 point: secondary support

Rule Bonuses:
  - +10: always_include flag
  - +2: dependency of selected MCP
  - +1: frequently co-occurring MCP

Threshold:
  - Default: 5 points
  - Core MCPs: always included (scored 10)
  - Optional MCPs: ≥5 points
```

---

### 3. MCP Capability Database

**Location:** `scripts/mcp-optimizer/mcp-database.json`

**Structure:**
```json
{
  "serena": {
    "name": "Serena MCP",
    "token_cost": 8500,
    "keywords": [
      "code", "refactor", "method", "class", "function", "symbol",
      "edit", "surgical", "navigate", "find", "replace", "insert",
      "memory", "pattern", "search", "analyze", "structure"
    ],
    "file_types": ["py", "js", "ts", "jsx", "tsx", "java", "cpp", "c", "cs"],
    "always_include": true,
    "category": "core",
    "dependencies": ["context7"],
    "description": "Semantic code intelligence and surgical editing"
  },

  "plane": {
    "name": "Plane Project Management",
    "token_cost": 34782,
    "keywords": [
      "issue", "track", "project", "manage", "epic", "backlog",
      "SYNAP", "ticket", "sprint", "workflow", "task", "assign",
      "milestone", "priority", "status"
    ],
    "always_include": false,
    "category": "communication",
    "dependencies": ["context7"],
    "optional_with": ["slack-block"],
    "description": "Project tracking and issue management"
  },

  "slack-block": {
    "name": "Slack Block MCP",
    "token_cost": 23145,
    "keywords": [
      "slack", "notify", "message", "channel", "communication",
      "team", "alert", "update", "status", "progress", "modal"
    ],
    "always_include": false,
    "category": "communication",
    "dependencies": ["context7"],
    "optional_with": ["plane"],
    "description": "Team communication with rich formatting"
  },

  "playwright": {
    "name": "Playwright Browser Automation",
    "token_cost": 13666,
    "keywords": [
      "browser", "test", "ui", "frontend", "click", "navigate",
      "screenshot", "automation", "e2e", "integration", "selenium",
      "web", "dom", "render"
    ],
    "file_types": ["html", "jsx", "tsx", "vue", "svelte"],
    "always_include": false,
    "category": "testing",
    "dependencies": ["context7"],
    "description": "Browser automation and UI testing"
  },

  "cognee": {
    "name": "Cognee Knowledge Graph",
    "token_cost": 5000,
    "keywords": [
      "neural", "cognify", "knowledge", "graph", "layer", "relationship",
      "entity", "concept", "theme", "pipeline", "processing", "embedding"
    ],
    "always_include": false,
    "category": "neural",
    "dependencies": ["context7"],
    "requires": ["neo4j"],
    "description": "Knowledge graph cognification (Layers 6-15)"
  },

  "sequential-thinking": {
    "name": "Sequential Thinking",
    "token_cost": 3200,
    "keywords": [
      "reasoning", "complex", "algorithm", "logic", "think",
      "analyze", "solve", "problem", "step", "chain"
    ],
    "always_include": false,
    "category": "reasoning",
    "dependencies": ["context7"],
    "description": "Complex reasoning and algorithm design"
  },

  "context7": {
    "name": "Context7 Documentation",
    "token_cost": 1709,
    "keywords": ["docs", "documentation", "api", "library", "reference"],
    "always_include": true,
    "category": "core",
    "description": "Library documentation lookup"
  },

  "task-master": {
    "name": "Task Master AI",
    "token_cost": 15000,
    "keywords": [
      "task", "taskmaster", "todo", "subtask", "parse-prd",
      "expand", "complexity", "dependency", "status"
    ],
    "always_include": false,
    "category": "planning",
    "dependencies": ["context7"],
    "description": "AI-powered task management and PRD parsing"
  },

  "claude-flow": {
    "name": "Claude Flow Orchestration",
    "token_cost": 8000,
    "keywords": [
      "swarm", "agent", "coordinate", "orchestrate", "workflow",
      "neural", "topology", "mesh", "hierarchy"
    ],
    "always_include": false,
    "category": "orchestration",
    "dependencies": ["context7"],
    "description": "Multi-agent coordination and orchestration"
  },

  "claude-code-exporter": {
    "name": "Claude Code Exporter",
    "token_cost": 2500,
    "keywords": [
      "export", "conversation", "session", "aggregate", "history",
      "prompts", "markdown", "json"
    ],
    "always_include": false,
    "category": "utilities",
    "dependencies": ["context7"],
    "description": "Export Claude Code conversations"
  }
}
```

---

### 4. ProfileManager

**Location:** `scripts/mcp-optimizer/profile-manager.js`

**Purpose:** Manage pre-defined MCP profiles for common scenarios.

**Pre-Defined Profiles:**

#### Profile 1: Minimal (Core Only)
```json
{
  "name": "minimal",
  "description": "Core tools only - Quick code reviews, simple edits",
  "token_cost": 5000,
  "mcps": ["serena", "context7"],
  "use_cases": [
    "Code review",
    "Quick bug fix",
    "Documentation reading",
    "Simple refactoring"
  ],
  "auto_select_keywords": ["review", "quick", "simple", "small", "read"]
}
```

#### Profile 2: Backend Development
```json
{
  "name": "backend",
  "description": "Backend API development and database work",
  "token_cost": 15000,
  "mcps": ["serena", "context7", "sequential-thinking"],
  "optional_mcps": ["postgres", "redis"],
  "use_cases": [
    "API endpoint implementation",
    "Database schema design",
    "Backend logic refactoring",
    "Server-side optimization"
  ],
  "auto_select_keywords": [
    "api", "endpoint", "server", "backend", "database",
    "schema", "migration", "query", "postgres", "redis"
  ]
}
```

#### Profile 3: Frontend Development
```json
{
  "name": "frontend",
  "description": "UI work and browser testing",
  "token_cost": 20000,
  "mcps": ["serena", "context7", "playwright"],
  "use_cases": [
    "React/Vue component development",
    "UI testing",
    "Browser automation",
    "E2E testing"
  ],
  "auto_select_keywords": [
    "ui", "frontend", "component", "react", "vue", "browser",
    "test", "e2e", "integration", "click", "render"
  ]
}
```

#### Profile 4: Neural Processing
```json
{
  "name": "neural",
  "description": "Neural pipeline and knowledge graph work",
  "token_cost": 25000,
  "mcps": ["serena", "context7", "cognee", "sequential-thinking"],
  "requires_external": ["neo4j"],
  "use_cases": [
    "15-layer pipeline development",
    "Knowledge graph operations",
    "Neural decay mechanisms",
    "Relationship processing"
  ],
  "auto_select_keywords": [
    "neural", "cognee", "cognify", "layer", "pipeline",
    "graph", "relationship", "decay", "pathway", "embedding"
  ]
}
```

#### Profile 5: Communication & PM
```json
{
  "name": "communication",
  "description": "Project management and team communication",
  "token_cost": 65000,
  "mcps": [
    "serena", "context7", "plane", "slack-block", "task-master"
  ],
  "use_cases": [
    "Issue tracking and management",
    "Team status updates",
    "Sprint planning",
    "Project coordination"
  ],
  "auto_select_keywords": [
    "issue", "track", "SYNAP", "slack", "notify", "team",
    "project", "manage", "task", "sprint", "epic"
  ]
}
```

#### Profile 6: Full (All MCPs)
```json
{
  "name": "full",
  "description": "All MCPs enabled - Complex multi-domain tasks",
  "token_cost": 85000,
  "mcps": "all",
  "use_cases": [
    "Complex multi-component features",
    "System-wide changes",
    "Cross-domain work",
    "Uncertain requirements"
  ],
  "auto_select_keywords": [
    "complex", "multi", "system", "architecture", "integrate",
    "full-stack", "comprehensive"
  ]
}
```

**Profile Selection Algorithm:**
```javascript
class ProfileManager {
  selectProfile(taskFeatures) {
    const scores = {};

    for (const profile of this.profiles) {
      scores[profile.name] = 0;

      // Keyword matching
      for (const keyword of profile.auto_select_keywords) {
        if (taskFeatures.keywords.includes(keyword)) {
          scores[profile.name] += 1;
        }
      }

      // Domain matching
      if (profile.domain === taskFeatures.domain) {
        scores[profile.name] += 3;
      }
    }

    // Select profile with highest score
    const selected = Object.entries(scores)
      .sort((a, b) => b[1] - a[1])[0];

    // Confidence threshold: require score ≥ 3
    if (selected[1] >= 3) {
      return selected[0];
    }

    return 'minimal'; // Default fallback
  }
}
```

---

### 5. ConfigGenerator

**Location:** `scripts/mcp-optimizer/config-generator.js`

**Purpose:** Generate optimized `.mcp.json` configurations.

**Functionality:**
```javascript
class ConfigGenerator {
  /**
   * Generate .mcp.json configuration
   * @param {Array} mcpList - List of MCP IDs to include
   * @param {Object} options - Additional options
   * @returns {Object} Complete .mcp.json structure
   */
  generate(mcpList, options = {}) {
    const config = {
      mcpServers: {}
    };

    for (const mcpId of mcpList) {
      const mcpData = this.getMCPConfig(mcpId);
      config.mcpServers[mcpId] = mcpData;
    }

    return config;
  }

  getMCPConfig(mcpId) {
    // Load from template database
    const templates = {
      'serena': {
        command: 'npx',
        args: ['-y', '@serenaai/serena'],
        env: {}
      },
      'plane': {
        command: 'npx',
        args: ['-y', 'plane-mcp'],
        env: {
          PLANE_API_KEY: process.env.PLANE_API_KEY,
          PLANE_BASE_URL: process.env.PLANE_BASE_URL
        }
      },
      // ... more templates
    };

    return templates[mcpId];
  }

  validate(config) {
    // Validate against schema
    // Check required env vars
    // Verify MCP dependencies
    // Return validation result
  }

  write(config, filePath = '.mcp.json') {
    // Write to file
    // Create backup of existing config
    // Apply permissions
  }
}
```

---

## User Interfaces

### 1. Slash Command Interface

**Location:** `.claude/commands/mcp-optimize.md`

**Usage:**
```
/mcp-optimize "Implement user authentication API endpoint with JWT"
```

**Implementation:**
```markdown
Analyze task requirements and optimize MCP configuration: $ARGUMENTS

Steps:
1. Call task analyzer to extract features from "$ARGUMENTS"
2. Run MCP matcher to score and rank MCPs
3. Display recommended MCPs with token savings
4. Show estimated token cost vs. default (85k)
5. Ask user to confirm or adjust recommendations
6. Generate `.mcp.json` in current directory
7. Provide restart instructions

Output format:
```
📊 MCP Optimization Analysis
━━━━━━━━━━━━━━━━━━━━━━━━━━

Task: "Implement user authentication API endpoint with JWT"
Domain: backend (confidence: 95%)
Complexity: medium

Recommended MCPs:
  ✅ serena          (8,500 tokens)  - Code editing and navigation
  ✅ context7        (1,709 tokens)  - Documentation lookup
  ✅ sequential-thinking (3,200 tokens)  - Algorithm design

Total Cost: 13,409 tokens
Baseline Cost: 85,093 tokens
💰 Savings: 71,684 tokens (84.2%)

Profile Match: backend (confidence: 85%)

Generate optimized .mcp.json? [y/N]
```
```

### 2. CLI Tool Interface

**Location:** `scripts/optimize-mcps.sh`

**Usage:**
```bash
# Analyze specific task
./scripts/optimize-mcps.sh --task "Fix neural decay calculation bug"

# Use pre-defined profile
./scripts/optimize-mcps.sh --profile backend

# Interactive wizard
./scripts/optimize-mcps.sh --interactive

# Analyze without applying
./scripts/optimize-mcps.sh --task "..." --analyze-only

# Auto-apply recommendations
./scripts/optimize-mcps.sh --task "..." --auto

# Show available profiles
./scripts/optimize-mcps.sh --list-profiles

# Show MCP database
./scripts/optimize-mcps.sh --list-mcps
```

**Example Output:**
```
🔍 MCP Optimization Tool
━━━━━━━━━━━━━━━━━━━━━━━━━━

Analyzing task: "Fix neural decay calculation bug"

✓ Task Analysis Complete
  - Keywords: fix, neural, decay, calculation, bug
  - Domain: neural-processing (confidence: 92%)
  - File types: py, js
  - Complexity: low

✓ MCP Matching Complete
  Ranked MCPs (score ≥ 5):
    1. serena (10) - always_include
    2. context7 (10) - always_include
    3. sequential-thinking (7) - keyword match + domain

✓ Profile Match: neural (confidence: 75%)
  Alternative: minimal (confidence: 40%)

Recommended Configuration:
┌────────────────────────┬────────┬──────────────────────┐
│ MCP                    │ Tokens │ Reason               │
├────────────────────────┼────────┼──────────────────────┤
│ serena                 │  8,500 │ Core + code editing  │
│ context7               │  1,709 │ Core + docs          │
│ sequential-thinking    │  3,200 │ Algorithm design     │
└────────────────────────┴────────┴──────────────────────┘

Total: 13,409 tokens (84.2% savings vs. 85,093)

Actions:
  [A] Apply configuration (generate .mcp.json)
  [E] Edit selection (add/remove MCPs)
  [P] Use profile instead
  [Q] Quit

Your choice:
```

### 3. Auto-Detection Mode

**Integration Point:** `.claude-meta/scripts/next-step-selector.sh`

**Flow:**
```bash
#!/bin/bash
# Enhanced next-step-selector.sh with MCP optimization

# 1. Identify next task (existing logic)
NEXT_TASK=$(identify_next_task)

# 2. Auto-optimize MCPs (NEW)
echo "🔍 Optimizing MCPs for task..."
MCP_CONFIG=$(node scripts/mcp-optimizer/agent.js \
  --task "$NEXT_TASK" \
  --auto \
  --output .mcp.json.optimized)

# 3. Display savings
echo "💰 Token savings: $SAVINGS (${SAVINGS_PCT}%)"

# 4. Launch session with optimized config
export CLAUDE_MCP_CONFIG=.mcp.json.optimized
tmux new-session -d -s "synapse-meta-${SESSION_ID}" \
  "cd $PWD && claude"

echo "✅ Launched optimized session: synapse-meta-${SESSION_ID}"
echo "   Attach with: tmux attach -t synapse-meta-${SESSION_ID}"
```

---

## Implementation Plan

### Phase 1: Core Components (Week 1)

**Goal:** Build foundational components for task analysis and MCP matching.

**Tasks:**
1. Create `scripts/mcp-optimizer/` directory structure
2. Implement `TaskAnalyzer` class
   - Keyword extraction with stemming
   - Entity recognition patterns
   - Domain classification rules
3. Create MCP capability database (`mcp-database.json`)
   - Define all 10+ MCPs with metadata
   - Add keyword mappings
   - Document dependencies
4. Implement `MCPMatcher` class
   - Scoring algorithm
   - Ranking and filtering
   - Dependency resolution
5. Build `ConfigGenerator` class
   - Template-based config generation
   - Validation logic
   - File I/O with backups

**Deliverables:**
- Working TaskAnalyzer with unit tests
- Complete MCP database (JSON)
- Functional MCPMatcher
- ConfigGenerator with validation

**Testing:**
```bash
# Test task analysis
node scripts/mcp-optimizer/task-analyzer.test.js

# Test MCP matching
node scripts/mcp-optimizer/mcp-matcher.test.js

# Test config generation
node scripts/mcp-optimizer/config-generator.test.js
```

---

### Phase 2: Profiles & CLI (Week 2)

**Goal:** Add profile management and command-line interface.

**Tasks:**
1. Implement `ProfileManager` class
   - Define 6 pre-built profiles
   - Profile selection algorithm
   - Custom profile creation
2. Create main CLI tool (`scripts/optimize-mcps.sh`)
   - Argument parsing
   - Interactive wizard mode
   - Output formatting
3. Build `OptimizationAgent` orchestrator
   - Coordinate all components
   - Handle user interactions
   - Session management
4. Add profile templates (`scripts/mcp-optimizer/profiles/`)
   - minimal.json
   - backend.json
   - frontend.json
   - neural.json
   - communication.json
   - full.json

**Deliverables:**
- ProfileManager with 6 profiles
- CLI tool with all modes
- OptimizationAgent orchestrator
- User documentation

**Testing:**
```bash
# Test profiles
./scripts/optimize-mcps.sh --list-profiles

# Test task analysis
./scripts/optimize-mcps.sh --task "Fix bug in API" --analyze-only

# Test profile application
./scripts/optimize-mcps.sh --profile backend

# Test interactive mode
./scripts/optimize-mcps.sh --interactive
```

---

### Phase 3: Integration (Week 3)

**Goal:** Integrate with existing workflows and create slash command.

**Tasks:**
1. Enhance `.claude-meta/scripts/meta-orchestrator.sh`
   - Replace keyword matching with sophisticated analyzer
   - Keep existing session management
   - Add token savings reporting
2. Integrate with `/next` command
   - Modify `next-step-selector.sh`
   - Auto-optimize before launching
   - Display optimization results
3. Create `/mcp-optimize` slash command
   - Command definition (`.claude/commands/mcp-optimize.md`)
   - Integration with OptimizationAgent
   - User-friendly output
4. Update `/meta-connect` slash command
   - Load MCP-optimized context
   - Display active MCPs
5. Documentation updates
   - Update `CLAUDE.md` with new workflows
   - Add examples to documentation
   - Create troubleshooting guide

**Deliverables:**
- Enhanced meta-orchestrator
- Integrated /next command
- /mcp-optimize slash command
- Updated documentation

**Testing:**
```bash
# Test meta-orchestrator integration
./.claude-meta/scripts/meta-orchestrator.sh quick "Test task"

# Test /next integration
./.claude-meta/scripts/next-step-selector.sh --launch

# Test in Claude Code
/mcp-optimize "Test task description"
/next
```

---

### Phase 4: Learning & Refinement (Week 4)

**Goal:** Add metrics tracking, feedback loops, and optimization.

**Tasks:**
1. Implement usage metrics tracking
   - Log MCP selections
   - Track accuracy (did we include all needed MCPs?)
   - Measure token savings
2. Create feedback loop system
   - Detect when missing MCPs cause failures
   - Update keyword database based on misses
   - Refine scoring algorithm
3. Build optimization reports
   - Session-level reports
   - Aggregate statistics
   - Trend analysis
4. Performance benchmarking
   - Analysis speed (<5s target)
   - Accuracy measurement (>90% target)
   - Token savings verification
5. Create admin tools
   - `scripts/mcp-optimizer/train.js` - Update database from metrics
   - `scripts/mcp-optimizer/report.js` - Generate reports
   - `scripts/mcp-optimizer/benchmark.js` - Run accuracy tests

**Deliverables:**
- Metrics tracking system
- Feedback loop implementation
- Optimization reports
- Admin tools

**Testing:**
```bash
# Generate usage report
node scripts/mcp-optimizer/report.js --period 30d

# Train from metrics
node scripts/mcp-optimizer/train.js --update-keywords

# Run accuracy benchmark
node scripts/mcp-optimizer/benchmark.js --test-cases 100
```

---

## Success Metrics

### Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Token Reduction** | 70%+ average | (85k - optimized) / 85k |
| **Analysis Speed** | <5 seconds | Time from input to recommendation |
| **Accuracy** | 90%+ | (Correct selections) / (Total selections) |
| **False Negatives** | <2% | Missing required MCPs |
| **User Satisfaction** | 4.5/5 | User feedback surveys |

### Token Savings by Task Type

| Task Type | Default | Optimized | Savings |
|-----------|---------|-----------|---------|
| **Simple bug fix** | 85k | 2k | 83k (98%) |
| **Backend API** | 85k | 13k | 72k (85%) |
| **Frontend testing** | 85k | 20k | 65k (76%) |
| **Neural processing** | 85k | 25k | 60k (71%) |
| **Project management** | 85k | 65k | 20k (24%) |
| **Complex multi-domain** | 85k | 85k | 0k (0%) |

**Average Expected Savings:** 70-80% across typical development tasks

---

## Example Scenarios

### Scenario 1: Simple Bug Fix

**Task:** "Fix null pointer exception in user authentication"

**Analysis:**
```
Keywords: fix, null, pointer, exception, authentication
Domain: backend (confidence: 80%)
Complexity: low
Files: likely src/auth/*.py or src/auth/*.js
```

**Recommended MCPs:**
- serena (8,500 tokens) - Code navigation and editing
- context7 (1,709 tokens) - Documentation

**Total:** 10,209 tokens
**Savings:** 74,884 tokens (88%)

**Reasoning:** Simple bug fix only needs code editing, no project management or testing infrastructure needed.

---

### Scenario 2: Implement New API Endpoint

**Task:** "Implement POST /api/v1/documents endpoint with validation and error handling"

**Analysis:**
```
Keywords: implement, POST, api, endpoint, validation, error, handling
Domain: backend (confidence: 95%)
Complexity: medium
Files: src/api/, src/validation/, tests/
```

**Recommended MCPs:**
- serena (8,500 tokens) - Code editing
- context7 (1,709 tokens) - Documentation
- sequential-thinking (3,200 tokens) - Algorithm design
- task-master (15,000 tokens) - Optional: if tracking in TaskMaster

**Total:** 13,409 tokens (or 28,409 with task-master)
**Savings:** 71,684 tokens (84%) or 56,684 (67%)

**Reasoning:** Backend work needs code editing and algorithm design, but not browser testing or knowledge graph operations.

---

### Scenario 3: UI Testing

**Task:** "Create E2E tests for document upload flow in NeuroGarden"

**Analysis:**
```
Keywords: create, E2E, test, document, upload, flow, NeuroGarden
Domain: frontend (confidence: 90%)
Complexity: medium
Files: tests/e2e/, src/neurogarden/
```

**Recommended MCPs:**
- serena (8,500 tokens) - Code editing
- context7 (1,709 tokens) - Documentation
- playwright (13,666 tokens) - Browser automation

**Total:** 23,875 tokens
**Savings:** 61,218 tokens (72%)

**Reasoning:** UI testing requires browser automation, but not project management or knowledge graph tools.

---

### Scenario 4: Neural Pipeline Development

**Task:** "Add new relationship type 'influences' to Layer 11 relationalization with decay rate 0.015"

**Analysis:**
```
Keywords: add, relationship, type, influences, Layer 11, relationalization, decay
Domain: neural-processing (confidence: 98%)
Complexity: high
Files: src/cortex/services/, src/neural-processor/
```

**Recommended MCPs:**
- serena (8,500 tokens) - Code editing
- context7 (1,709 tokens) - Documentation
- sequential-thinking (3,200 tokens) - Algorithm design
- cognee (5,000 tokens) - Knowledge graph integration

**Total:** 18,409 tokens
**Savings:** 66,684 tokens (78%)

**Reasoning:** Neural work needs code editing, reasoning, and cognee integration, but not project management or browser testing.

---

### Scenario 5: Project Management Task

**Task:** "Create SYNAP-150 epic for Q2 NeuroGarden redesign with 15 sub-issues and notify team"

**Analysis:**
```
Keywords: create, SYNAP, epic, Q2, redesign, issues, notify, team
Domain: project-management (confidence: 95%)
Complexity: low
Files: none (pure PM task)
```

**Recommended MCPs:**
- serena (8,500 tokens) - Core tool
- context7 (1,709 tokens) - Documentation
- plane (34,782 tokens) - Issue tracking
- slack-block (23,145 tokens) - Team notifications
- task-master (15,000 tokens) - Optional: task breakdown

**Total:** 68,136 tokens (or 83,136 with task-master)
**Savings:** 16,957 tokens (20%) or 1,957 (2%)

**Reasoning:** Project management requires heavy communication tools. This is one scenario where optimization savings are minimal, but still worthwhile.

---

## Advanced Features

### 1. Context-Aware Recommendations

**Feature:** Use project context to improve recommendations.

**Implementation:**
```javascript
class ContextAwareAnalyzer extends TaskAnalyzer {
  analyze(taskDescription, context = {}) {
    const features = super.analyze(taskDescription);

    // Enhance with project context
    if (context.recentFiles) {
      features.fileTypes = this.inferFromFiles(context.recentFiles);
    }

    if (context.gitBranch) {
      features.domain = this.inferFromBranch(context.gitBranch);
    }

    if (context.planeIssues) {
      features.keywords.push(...this.extractFromIssues(context.planeIssues));
    }

    return features;
  }
}
```

**Benefits:**
- More accurate domain detection
- Better file type inference
- Leverages existing project knowledge

---

### 2. Learning from Usage

**Feature:** Improve recommendations based on actual usage patterns.

**Implementation:**
```javascript
class UsageTracker {
  trackSession(sessionId, {
    recommendedMCPs,
    actuallyUsedMCPs,
    taskDescription,
    outcome
  }) {
    // Log to .claude-meta/mcp-optimization/usage-log.json
    this.logUsage({
      timestamp: Date.now(),
      sessionId,
      task: taskDescription,
      recommended: recommendedMCPs,
      used: actuallyUsedMCPs,
      missed: this.findMissedMCPs(recommendedMCPs, actuallyUsedMCPs),
      unnecessary: this.findUnnecessaryMCPs(recommendedMCPs, actuallyUsedMCPs),
      outcome
    });
  }

  generateInsights() {
    // Analyze usage logs
    // Identify patterns:
    // - Which keywords frequently lead to missing MCPs?
    // - Which MCPs are often recommended but unused?
    // - Which task types have low accuracy?

    return {
      keywordUpdates: [...],
      scoringAdjustments: [...],
      profileRefinements: [...]
    };
  }
}
```

**Benefits:**
- Continuously improving accuracy
- Adaptive to project-specific patterns
- Reduces false positives and negatives over time

---

### 3. Multi-Task Optimization

**Feature:** Optimize for multiple related tasks in a session.

**Use Case:** When user provides a list of tasks for a work session.

**Implementation:**
```javascript
class MultiTaskOptimizer {
  optimizeForTasks(tasks) {
    const allFeatures = tasks.map(task => this.analyzer.analyze(task));

    // Aggregate requirements
    const aggregateMCPs = new Set();
    for (const features of allFeatures) {
      const mcps = this.matcher.match(features);
      mcps.forEach(mcp => aggregateMCPs.add(mcp));
    }

    // Optimize for union of requirements
    return this.selectMinimalSet(Array.from(aggregateMCPs));
  }
}
```

**Example:**
```bash
./scripts/optimize-mcps.sh --tasks "
  1. Fix authentication bug
  2. Add user profile endpoint
  3. Write E2E tests for login flow
"

# Analyzes all 3 tasks
# Recommends: serena, context7, sequential-thinking, playwright
# Single config optimized for entire session
```

---

### 4. Cost-Benefit Analysis

**Feature:** Show detailed cost-benefit breakdown for each MCP.

**Output:**
```
📊 Detailed MCP Analysis
━━━━━━━━━━━━━━━━━━━━━━━

Task: "Implement user authentication with JWT"

┌────────────────────┬────────┬───────┬──────────────────┐
│ MCP                │ Cost   │ Score │ Justification    │
├────────────────────┼────────┼───────┼──────────────────┤
│ serena             │  8,500 │  10   │ Core (always)    │
│ context7           │  1,709 │  10   │ Core (always)    │
│ sequential-think   │  3,200 │   7   │ Algorithm design │
│ ─────────────────  │ ────── │ ───── │ ───────────────  │
│ plane              │ 34,782 │   3   │ Below threshold  │
│ playwright         │ 13,666 │   1   │ Not relevant     │
│ cognee             │  5,000 │   0   │ Not needed       │
└────────────────────┴────────┴───────┴──────────────────┘

Selected: serena + context7 + sequential-thinking
Total Cost: 13,409 tokens
Potential Maximum: 85,093 tokens (if all MCPs loaded)

Savings: 71,684 tokens (84.2%)
Context Available: 186,591 tokens for actual work
(Claude 3.5 Sonnet: 200k window)
```

---

## Integration with Existing Workflows

### 1. Meta-Orchestrator Enhancement

**Current Flow:**
```bash
./.claude-meta/scripts/meta-orchestrator.sh quick "task"
  → Basic keyword matching
  → Launches session
```

**Enhanced Flow:**
```bash
./.claude-meta/scripts/meta-orchestrator.sh quick "task"
  → Sophisticated task analysis
  → MCP scoring and ranking
  → Display token savings
  → Generate optimized .mcp.json
  → Launch session with minimal MCPs
```

**Implementation:**
```bash
#!/bin/bash
# Enhanced meta-orchestrator.sh

analyze_task() {
  local task="$1"

  # Call optimization agent
  OPTIMIZATION=$(node scripts/mcp-optimizer/agent.js \
    --task "$task" \
    --output .mcp.json.optimized \
    --format json)

  # Extract recommendations
  RECOMMENDED_MCPS=$(echo "$OPTIMIZATION" | jq -r '.mcps[]')
  TOKEN_COST=$(echo "$OPTIMIZATION" | jq -r '.total_cost')
  TOKEN_SAVINGS=$(echo "$OPTIMIZATION" | jq -r '.savings')

  # Display results
  echo "🔍 MCP Optimization Analysis"
  echo "   Recommended: $RECOMMENDED_MCPS"
  echo "   Cost: $TOKEN_COST tokens"
  echo "   💰 Savings: $TOKEN_SAVINGS tokens"
}
```

---

### 2. /next Command Integration

**Current Flow:**
```bash
/next
  → Identifies next task
  → Launches session with all MCPs
```

**Enhanced Flow:**
```bash
/next
  → Identifies next task
  → Auto-analyzes MCP requirements
  → Displays optimization results
  → Launches optimized session
  → User attaches to session
  → /meta-connect loads task context
```

**Implementation:**
```bash
#!/bin/bash
# Enhanced next-step-selector.sh

# 1. Find next task (existing)
NEXT_TASK=$(find_highest_priority_task)

# 2. Optimize MCPs (NEW)
echo "🔍 Optimizing MCPs for: $NEXT_TASK"
node scripts/mcp-optimizer/agent.js \
  --task "$NEXT_TASK" \
  --auto \
  --output .mcp.json.optimized

# 3. Display savings
echo "💰 Token savings: $SAVINGS (${PCT}%)"

# 4. Launch optimized session
export CLAUDE_MCP_CONFIG=.mcp.json.optimized
SESSION_ID=$(date +%s)
tmux new-session -d -s "synapse-meta-$SESSION_ID" \
  "cd $PWD && claude"

echo "✅ Optimized session: synapse-meta-$SESSION_ID"
```

---

### 3. /session-close Integration

**Enhancement:** Track MCP usage during session.

**Implementation:**
```javascript
// In session-closure-agent.js

async function closeSession(summary, nextSteps) {
  // ... existing closure logic ...

  // Track MCP usage (NEW)
  const mcpUsage = await trackMCPUsage();
  await storeMCPMetrics({
    sessionId: SESSION_ID,
    recommendedMCPs: loadRecommendedMCPs(),
    actuallyUsedMCPs: mcpUsage.used,
    taskDescription: summary,
    outcome: 'success'
  });

  // Update keyword database if needed
  if (mcpUsage.missed.length > 0) {
    await updateKeywordDatabase(mcpUsage.missed);
  }
}
```

---

## Troubleshooting

### Issue 1: Analysis Takes Too Long

**Symptoms:** Task analysis takes >10 seconds

**Solutions:**
1. Check keyword database size (should be <500 entries)
2. Optimize regex patterns in entity extraction
3. Enable caching for repeated analyses
4. Profile code with `node --prof`

---

### Issue 2: Inaccurate Recommendations

**Symptoms:** Missing required MCPs or including unnecessary ones

**Solutions:**
1. Check task description clarity
2. Review keyword database for gaps
3. Adjust scoring threshold (default: 5)
4. Use `--profile` flag for known task types
5. Manually add MCPs with `--include-mcp`

---

### Issue 3: Config Generation Fails

**Symptoms:** Error generating .mcp.json file

**Solutions:**
1. Check file permissions on target directory
2. Verify MCP templates are up to date
3. Check for required environment variables
4. Validate JSON syntax with `jq`

---

## Future Enhancements

### 1. Natural Language Task Input

**Feature:** Accept natural language task descriptions and extract structured requirements.

**Example:**
```
User: "I need to add a new user profile page with avatar upload"

System analyzes:
  - Action: add (create new)
  - Component: user profile page (frontend)
  - Features: avatar upload (file handling)

Recommended MCPs: serena, playwright, context7
```

---

### 2. Collaborative Filtering

**Feature:** Use usage patterns from similar projects to improve recommendations.

**Implementation:**
- Build database of task→MCP mappings across projects
- Recommend based on "users who did task X also used MCP Y"
- Privacy-preserving aggregation

---

### 3. Real-Time Optimization

**Feature:** Dynamically load/unload MCPs during session based on actual usage.

**Challenges:**
- MCP hot-swapping not currently supported by Claude Code
- Would require API changes
- Future consideration

---

### 4. Team Learning

**Feature:** Share optimization insights across team members.

**Implementation:**
- Central metrics database
- Team-wide keyword refinements
- Collaborative profile improvements

---

## Appendix

### A. Complete MCP Database Schema

```typescript
interface MCPEntry {
  name: string;
  token_cost: number;
  keywords: string[];
  file_types?: string[];
  always_include: boolean;
  category: 'core' | 'communication' | 'testing' | 'neural' |
            'reasoning' | 'planning' | 'orchestration' | 'utilities';
  dependencies: string[];
  optional_with?: string[];
  requires?: string[];
  description: string;
}

interface MCPDatabase {
  [mcpId: string]: MCPEntry;
}
```

### B. Task Features Schema

```typescript
interface TaskFeatures {
  keywords: string[];          // Extracted keywords
  entities: {                  // Named entities
    files: string[];
    issues: string[];
    technologies: string[];
    actions: string[];
  };
  domain: string;              // Primary domain
  complexity: 'low' | 'medium' | 'high';
  fileTypes: string[];         // Inferred file types
  confidence: number;          // Classification confidence (0-1)
}
```

### C. Optimization Result Schema

```typescript
interface OptimizationResult {
  task: string;
  selectedMCPs: string[];
  profile: string;
  totalCost: number;
  savings: number;
  savingsPercent: number;
  confidence: number;
  reasoning: {
    [mcpId: string]: {
      score: number;
      justification: string;
    };
  };
}
```

---

## Conclusion

This MCP optimization system provides intelligent, task-based MCP selection that dramatically reduces token overhead while maintaining full functionality. By analyzing task requirements and loading only necessary MCPs, we achieve 70-98% token savings on typical development tasks.

**Key Benefits:**
- **Massive token savings** for context-intensive work
- **Faster startup** with fewer MCPs to load
- **Task-optimized** configurations for maximum efficiency
- **Learning system** that improves over time
- **Seamless integration** with existing workflows

**Next Steps:**
1. Begin Phase 1 implementation (Core Components)
2. Create test suite with representative task examples
3. Gather baseline metrics from current all-MCP sessions
4. Deploy and gather user feedback
5. Iterate based on usage data

---

**Document Version:** 1.0
**Last Updated:** 2025-10-02
**Author:** System Architecture Designer
**Status:** Design Complete - Ready for Implementation
