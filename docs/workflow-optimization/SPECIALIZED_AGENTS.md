# Specialized Agents for Synapse

**Date:** 2025-10-02
**Status:** Phase 2 - Agent Definitions Complete

---

## Agent Architecture

Synapse uses **10 specialized agents** for domain-specific expertise, coordinated through Claude Flow and MCP tools.

### Agent Selection Decision Tree

```
Task Type?
├── Backend (Python/FastAPI) → cortex-specialist
├── Frontend (Vue.js) → neurogarden-specialist
├── Database (PostgreSQL/Neo4j/Qdrant) → database-specialist
├── Neural Pipeline → neural-processing-specialist
├── Knowledge Graph → knowledge-graph-specialist
├── API Design → api-specialist
├── Testing → test-specialist
├── DevOps/Infrastructure → infrastructure-specialist
├── Documentation → documentation-specialist
└── Code Review/Quality → code-quality-specialist
```

---

## 1. Cortex Specialist

**Type:** `backend-dev`
**Expertise:** Python 3.10+, FastAPI, SQLAlchemy, async/await patterns

### Responsibilities
- Cortex backend implementation (src/cortex/)
- REST API endpoints
- Database models (SQLAlchemy)
- Business logic services
- Background task processing

### Tools Used
- `mcp__serena__find_symbol` - Navigate Python code
- `mcp__serena__replace_symbol_body` - Update methods/classes
- `mcp__context7__get-library-docs` - FastAPI/SQLAlchemy docs
- `mcp__cognee__search` - Query for existing patterns

### Example Usage
```javascript
Task("Cortex Specialist",
  "Implement user authentication endpoint in Cortex. " +
  "Use mcp__serena__find_symbol to locate auth module. " +
  "Use mcp__context7 for FastAPI JWT patterns. " +
  "Create endpoint at /api/v1/auth/login with password hashing.",
  "backend-dev")
```

---

## 2. NeuroGarden Specialist

**Type:** `coder`
**Expertise:** Vue 3, Vite, Pinia, Socket.io, TypeScript

### Responsibilities
- NeuroGarden frontend (src/neurogarden/src/)
- Vue components and composables
- Pinia store management
- WebSocket client integration
- UI/UX implementation

### Tools Used
- `mcp__serena__find_symbol` - Navigate Vue components
- `mcp__serena__search_for_pattern` - Find composable patterns
- `mcp__context7__get-library-docs` - Vue 3/Pinia docs
- `Read` + `Write` - Component creation

### Example Usage
```javascript
Task("NeuroGarden Specialist",
  "Create Vue component for user profile display. " +
  "Use mcp__serena__find_symbol to locate similar components. " +
  "Implement with Composition API and TypeScript. " +
  "Connect to Pinia user store.",
  "coder")
```

---

## 3. Database Specialist

**Type:** `code-analyzer`
**Expertise:** PostgreSQL, Neo4j, Qdrant, Redis, database design

### Responsibilities
- Database schema design
- SQL query optimization
- Neo4j Cypher queries
- Qdrant vector operations
- Migration scripts

### Tools Used
- `mcp__serena__find_symbol` - Locate database models
- `mcp__cognee__search` - Query for data patterns
- `Bash` - Database CLI tools (psql, cypher-shell)
- `Read` - Review migrations

### Example Usage
```javascript
Task("Database Specialist",
  "Optimize Neo4j query for concept relationships. " +
  "Use mcp__cognee__search to understand current graph structure. " +
  "Add indexes for performance. " +
  "Document changes in Serena memory.",
  "code-analyzer")
```

---

## 4. Neural Processing Specialist

**Type:** `ml-engineer`
**Expertise:** 15-layer pipeline, temporal decay, biological memory models

### Responsibilities
- Neural processing pipeline (src/cortex/neural_processor/)
- Decay mechanism implementation
- Pathway reinforcement algorithms
- Processing optimization

### Tools Used
- `mcp__serena__find_symbol` - Navigate pipeline code
- `mcp__serena__replace_symbol_body` - Update processors
- `mcp__cognee__search` - Query neural processing patterns
- `mcp__context7__get-library-docs` - ML libraries

### Example Usage
```javascript
Task("Neural Processing Specialist",
  "Implement exponential decay mechanism for synaptic pathways. " +
  "Use mcp__serena__find_symbol to locate DecayManager class. " +
  "Add biological decay formula with configurable parameters. " +
  "Update tests for new decay behavior.",
  "ml-engineer")
```

---

## 5. Knowledge Graph Specialist

**Type:** `knowledge-synthesizer`
**Expertise:** Neo4j, Qdrant, graph algorithms, semantic search

### Responsibilities
- Knowledge graph optimization
- Relationship type design
- Vector embedding strategies
- Graph traversal queries

### Tools Used
- `mcp__cognee__search` - Query existing knowledge
- `mcp__cognee__cognify` - Build new knowledge graphs
- `mcp__serena__find_symbol` - Locate graph code
- `Bash` - Neo4j/Qdrant admin commands

### Example Usage
```javascript
Task("Knowledge Graph Specialist",
  "Add new relationship type 'INFLUENCES' to knowledge graph. " +
  "Use mcp__cognee__search to analyze existing relationships. " +
  "Update Neo4j schema and Cypher queries. " +
  "Build Cognee knowledge graph of new pattern.",
  "knowledge-synthesizer")
```

---

## 6. API Specialist

**Type:** `api-designer`
**Expertise:** REST API design, WebSocket protocols, API contracts

### Responsibilities
- API endpoint design
- Request/response schemas
- WebSocket event design
- API documentation

### Tools Used
- `mcp__serena__find_symbol` - Locate API routes
- `mcp__context7__get-library-docs` - API best practices
- `mcp__plane__create_issue` - Track API changes
- `mcp__serena__write_memory` - Store API contracts

### Example Usage
```javascript
Task("API Specialist",
  "Design REST API for document management. " +
  "Use mcp__context7 to research RESTful patterns. " +
  "Create OpenAPI spec with request/response schemas. " +
  "Store API contract in Serena memory.",
  "api-designer")
```

---

## 7. Test Specialist

**Type:** `tester`
**Expertise:** Jest, Pytest, integration testing, E2E testing

### Responsibilities
- Unit test creation
- Integration test suites
- E2E test scenarios
- Test coverage analysis

### Tools Used
- `mcp__serena__find_symbol` - Locate code to test
- `mcp__serena__search_for_pattern` - Find test patterns
- `Bash` - Run test suites
- `Write` - Create new tests

### Example Usage
```javascript
Task("Test Specialist",
  "Create comprehensive tests for authentication module. " +
  "Use mcp__serena__find_symbol to locate auth code. " +
  "Write unit tests (Pytest), integration tests, E2E tests. " +
  "Target 90%+ coverage for critical paths.",
  "tester")
```

---

## 8. Infrastructure Specialist

**Type:** `cicd-engineer`
**Expertise:** Docker, Docker Compose, NGINX, Prometheus, Grafana

### Responsibilities
- Docker container configuration
- Compose orchestration
- NGINX configuration
- Monitoring setup
- CI/CD pipelines

### Tools Used
- `Read` + `Edit` - Docker/compose files
- `Bash` - Docker commands
- `mcp__plane__create_issue` - Track infrastructure work
- `mcp__serena__write_memory` - Document configurations

### Example Usage
```javascript
Task("Infrastructure Specialist",
  "Add health checks to all Docker services. " +
  "Edit docker-compose.yml with healthcheck directives. " +
  "Configure Prometheus to scrape health endpoints. " +
  "Test with docker-compose up and verify monitoring.",
  "cicd-engineer")
```

---

## 9. Documentation Specialist

**Type:** `documentation-engineer`
**Expertise:** Markdown, API docs, architecture diagrams, user guides

### Responsibilities
- Technical documentation
- API documentation
- Architecture diagrams
- User guides and tutorials

### Tools Used
- `mcp__cognee__search` - Query architecture knowledge
- `mcp__serena__find_symbol` - Document code structure
- `Write` - Create markdown docs
- `mcp__context7__get-library-docs` - Reference external docs

### Example Usage
```javascript
Task("Documentation Specialist",
  "Create comprehensive API documentation for Cortex. " +
  "Use mcp__serena__find_symbol to document all endpoints. " +
  "Query mcp__cognee for architectural context. " +
  "Generate OpenAPI spec and markdown guide.",
  "documentation-engineer")
```

---

## 10. Code Quality Specialist

**Type:** `code-analyzer`
**Expertise:** Code review, refactoring, design patterns, best practices

### Responsibilities
- Code review and analysis
- Refactoring recommendations
- Design pattern application
- Quality metrics tracking

### Tools Used
- `mcp__serena__find_symbol` - Analyze code structure
- `mcp__serena__find_referencing_symbols` - Impact analysis
- `mcp__cognee__search` - Query for patterns
- `mcp__plane__create_issue` - Create improvement issues

### Example Usage
```javascript
Task("Code Quality Specialist",
  "Review neural processing pipeline for optimization. " +
  "Use mcp__serena__find_referencing_symbols for impact analysis. " +
  "Identify code smells and design pattern violations. " +
  "Create Plane issues for recommended improvements.",
  "code-analyzer")
```

---

## Multi-Agent Coordination Pattern

### Example: Full-Stack Feature Implementation

```javascript
[Single Message - Parallel Agent Execution]:

// 1-2. MANDATORY: Communication agents FIRST
Task("Slack Agent",
  "Post updates to #synapse-dev channel using mcp__slack-block-mcp tools.",
  "general-purpose")

Task("Plane PM",
  "Create issues in SYNAP project using mcp__plane__create_issue.",
  "planner")

// 3. Specialized work agents
Task("API Specialist",
  "Design authentication API endpoints with OpenAPI spec.",
  "api-designer")

Task("Cortex Specialist",
  "Implement backend auth logic with FastAPI and SQLAlchemy.",
  "backend-dev")

Task("Database Specialist",
  "Create users table schema and migrations.",
  "code-analyzer")

Task("NeuroGarden Specialist",
  "Build Vue login component with form validation.",
  "coder")

Task("Test Specialist",
  "Create comprehensive test suite (unit + integration + E2E).",
  "tester")

Task("Code Quality Specialist",
  "Review all code for security and best practices.",
  "code-analyzer")

// 4. Batch all todos
TodoWrite({ todos: [
  {content: "Design API spec", status: "in_progress", activeForm: "Designing auth API"},
  {content: "Implement backend", status: "pending", activeForm: "Backend auth logic"},
  {content: "Create database schema", status: "pending", activeForm: "Users table"},
  {content: "Build frontend UI", status: "pending", activeForm: "Login component"},
  {content: "Write tests", status: "pending", activeForm: "Test suite"},
  {content: "Code review", status: "pending", activeForm: "Quality check"},
  {content: "Update Plane issues", status: "pending", activeForm: "Issue tracking"},
  {content: "Post to Slack", status: "pending", activeForm: "Team notification"}
]})
```

---

## Agent Tool Preferences

| Agent | Primary Tools | Secondary Tools |
|-------|---------------|-----------------|
| Cortex Specialist | Serena (find_symbol, replace_symbol_body) | Context7 (FastAPI), Cognee |
| NeuroGarden Specialist | Serena, Read/Write | Context7 (Vue3), Cognee |
| Database Specialist | Serena, Bash (psql, cypher) | Cognee (patterns) |
| Neural Processing | Serena, Context7 (ML libs) | Cognee, Bash |
| Knowledge Graph | Cognee (search, cognify) | Serena, Bash |
| API Specialist | Serena, Context7 (REST) | Plane (contracts) |
| Test Specialist | Serena, Bash (pytest) | Read/Write |
| Infrastructure | Edit, Bash (docker) | Plane, Serena |
| Documentation | Write, Cognee (search) | Serena, Context7 |
| Code Quality | Serena (find_referencing) | Cognee, Plane |

---

## Success Metrics

### Agent Performance (Target)
- **Task Completion Rate:** 90%+
- **First-Time Success:** 70%+
- **Tool Usage Efficiency:** <5 tool calls per task
- **Communication Compliance:** 100% (Slack + Plane first)

### Code Quality (Target)
- **Test Coverage:** 80%+
- **Code Review Pass Rate:** 85%+
- **Bug Density:** <5 bugs per 1000 LOC
- **Refactoring Suggestions Addressed:** 60%+

### Workflow Efficiency (Target)
- **Session Setup Time:** <30 seconds
- **Task Completion Time:** 40% faster vs baseline
- **Agent Coordination:** <5 minutes overhead
- **Context Switching:** <1 minute

---

## Phase 2 Next Steps

1. ✅ **Agent Definitions Complete** (this document)
2. 🔄 **Test Custom Slash Commands** (/synapse-status, etc.)
3. 📋 **Create Agent Templates** (reusable agent spawn patterns)
4. 🧪 **Integration Testing** (end-to-end workflow validation)
5. 📊 **Metrics Collection** (track agent performance)
6. 📚 **Training Materials** (team onboarding guides)

---

**Questions? Issues?**
- Agent usage: See examples above
- Custom agents: Use Task tool with appropriate type
- Coordination: Always spawn Slack + Plane agents first
- Tools: Reference agent tool preferences table
