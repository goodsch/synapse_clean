# Phase 1 Implementation Guide: Foundation Setup

**Duration**: Weeks 2-3 (36 hours)
**Status**: In Progress
**Started**: 2025-10-02

---

## Overview

Phase 1 establishes the foundational tools for the optimized workflow:
1. **Task Master MCP** - Persistent task context across sessions
2. **Cognee Memory** - Semantic knowledge graph for project understanding
3. **Integration Testing** - Validate both systems work together

---

## Part A: Task Master MCP Integration (16 hours)

### Step 1: Configure MCP Server (10 minutes)

**Add Task Master to Claude Desktop MCP configuration:**

```bash
# Option 1: Using Claude CLI (recommended)
claude mcp add task-master npx -y task-master-ai

# Option 2: Manual configuration
# Edit: ~/.config/claude/config.json (Linux/Mac)
# Or: %APPDATA%\Claude\config.json (Windows)
```

**Manual config.json addition:**
```json
{
  "mcpServers": {
    "task-master": {
      "command": "npx",
      "args": ["-y", "task-master-ai"]
    }
  }
}
```

**Verify MCP server:**
```bash
# Restart Claude Desktop after config change
# Check MCP servers list in Claude Desktop settings
```

---

### Step 2: Initialize Task Master in Synapse (15 minutes)

```bash
cd ~/dev/projects/claude/synapse

# Initialize Task Master
task-master init

# Expected output: Creates .taskmaster/ directory with:
# - config.json (AI model settings)
# - tasks/ (task storage)
# - tags/ (git branch tags)
```

**What gets created:**
```
.taskmaster/
├── config.json          # AI model configuration
├── tasks/
│   ├── backlog/        # Unstarted tasks
│   ├── in-progress/    # Active work
│   ├── completed/      # Done tasks
│   └── blocked/        # Blocked tasks
└── tags/
    └── main.json       # Main branch task list
```

---

### Step 3: Configure AI Models (10 minutes)

**View current configuration:**
```bash
task-master models
```

**Set main generation model (Anthropic Claude):**
```bash
task-master models set-main \
  --provider anthropic \
  --model claude-3-5-sonnet-20241022

# Requires: ANTHROPIC_API_KEY in .env
```

**Set research model (Perplexity for web research):**
```bash
task-master models set-research \
  --provider perplexity \
  --model llama-3.1-sonar-large-128k-online

# Requires: PERPLEXITY_API_KEY in .env
```

**Update .env file:**
```bash
# Add to ~/dev/projects/claude/synapse/.env
echo "ANTHROPIC_API_KEY=your_key_here" >> .env
echo "PERPLEXITY_API_KEY=your_key_here" >> .env
```

**Verify configuration:**
```bash
task-master models
# Should show configured providers and models
```

---

### Step 4: Create First Test PRD (30 minutes)

**Create a simple test PRD:**
```bash
cat > docs/prds/test-feature-prd.md << 'EOF'
# Test Feature: Enhanced Search Functionality

## Overview
Improve the search experience in NeuroGarden by adding fuzzy matching and result highlighting.

## Requirements
1. Implement fuzzy search algorithm (Fuse.js)
2. Add result highlighting in UI
3. Add search suggestions
4. Track search analytics

## Acceptance Criteria
- Search returns results with <10 typos
- Highlighting shows matched terms
- Suggestions appear within 300ms
- Analytics logged to database

## Technical Notes
- Frontend: Vue 3 + Pinia
- Backend: FastAPI endpoint /api/search
- Database: PostgreSQL full-text search
EOF
```

**Parse PRD into tasks:**
```bash
task-master parse-prd docs/prds/test-feature-prd.md

# Expected: Creates 4-6 tasks in .taskmaster/tasks/backlog/
```

**View generated tasks:**
```bash
task-master list

# Should show:
# 1. [backlog] Implement fuzzy search algorithm
# 2. [backlog] Add result highlighting in UI
# 3. [backlog] Implement search suggestions
# 4. [backlog] Set up search analytics logging
```

**Get next task:**
```bash
task-master next

# Returns the first unblocked task with full context
```

**Expand a task into subtasks:**
```bash
task-master expand --id=1

# AI breaks task into smaller subtasks
# Example:
# 1.1 Install and configure Fuse.js
# 1.2 Create search service wrapper
# 1.3 Add unit tests for fuzzy matching
# 1.4 Integrate with existing search component
```

---

### Step 5: Test Task Master MCP Tools (45 minutes)

**In a new Claude Code session, test MCP integration:**

```javascript
// Claude should now have access to Task Master tools
// Test by asking Claude to:

"Use Task Master to show me all tasks"
// Expected: Claude uses mcp__task-master__get_tasks

"Get details on task 1"
// Expected: Claude uses mcp__task-master__get_task

"Mark task 1 as in-progress"
// Expected: Claude uses mcp__task-master__set_task_status

"What should I work on next?"
// Expected: Claude uses mcp__task-master__next_task
```

**Test PRD parsing from Claude:**
```javascript
"Parse this PRD and create tasks: [provide PRD text]"
// Expected: Claude uses mcp__task-master__parse_prd
```

**Test task expansion:**
```javascript
"Expand task 1 into subtasks"
// Expected: Claude uses mcp__task-master__expand_task
```

---

### Step 6: Integrate with Git Branch Tags (30 minutes)

**Task Master supports per-branch task isolation:**

```bash
# Create feature branch
git checkout -b feature/enhanced-search

# Create branch-specific tag
task-master add-tag feature-enhanced-search
task-master use-tag feature-enhanced-search

# Now tasks are isolated to this branch
task-master list
# Shows only tasks for this feature

# When you merge, tasks can be moved:
git checkout main
task-master use-tag main
task-master move-task --from=feature-enhanced-search --id=1
```

**Benefits:**
- No task.json merge conflicts
- Clean task separation per feature
- Easy task migration between branches

---

### Step 7: Validate Task Master Integration (1 hour)

**Success Criteria:**
- [ ] MCP server appears in Claude Desktop
- [ ] `task-master init` creates .taskmaster/ directory
- [ ] AI models configured (Anthropic + Perplexity)
- [ ] PRD parsing generates sensible tasks
- [ ] Task expansion creates logical subtasks
- [ ] MCP tools work from Claude Code session
- [ ] Git branch tags isolate tasks correctly

**If issues occur:**
- Check `~/.config/claude/config.json` (or Windows equivalent)
- Verify API keys in .env file
- Check Task Master logs: `task-master --debug list`
- Restart Claude Desktop after config changes

---

## Part B: Cognee Memory System (20 hours)

### Step 1: Install Cognee (30 minutes)

```bash
# Install Cognee Python package
pip install cognee

# Install optional dependencies for enhanced features
pip install cognee[graph]  # Neo4j support
pip install cognee[vector] # Enhanced vector search
```

**Verify installation:**
```bash
python -c "import cognee; print(cognee.__version__)"
```

---

### Step 2: Set Up Weaviate Vector Store (1 hour)

**Create docker-compose.cognee.yml:**
```yaml
version: '3.8'

services:
  weaviate:
    image: semitechnologies/weaviate:1.24.4
    ports:
      - "8080:8080"
    environment:
      QUERY_DEFAULTS_LIMIT: 25
      AUTHENTICATION_ANONYMOUS_ACCESS_ENABLED: 'true'
      PERSISTENCE_DATA_PATH: '/var/lib/weaviate'
      DEFAULT_VECTORIZER_MODULE: 'none'
      CLUSTER_HOSTNAME: 'node1'
    volumes:
      - ./data/weaviate:/var/lib/weaviate
    restart: unless-stopped

  cognee-api:
    build: ./src/mcp/memory-server
    ports:
      - "8001:8001"
    environment:
      - WEAVIATE_URL=http://weaviate:8080
      - NEO4J_URI=bolt://neo4j:7687
      - NEO4J_USER=neo4j
      - NEO4J_PASSWORD=${NEO4J_PASSWORD}
    depends_on:
      - weaviate
    restart: unless-stopped
```

**Start Weaviate:**
```bash
docker-compose -f docker-compose.cognee.yml up -d weaviate

# Verify Weaviate is running
curl http://localhost:8080/v1/meta
```

---

### Step 3: Configure Cognee (45 minutes)

**Create Cognee configuration:**
```python
# src/integrations/cognee_config.py

from cognee import Cognee
import os

# Initialize Cognee with Synapse-specific settings
cognee = Cognee(
    # Vector store (Weaviate)
    vector_store_url="http://localhost:8080",

    # Graph store (existing Neo4j)
    graph_store_url=os.getenv("NEO4J_URI", "bolt://localhost:7687"),
    graph_store_user=os.getenv("NEO4J_USER", "neo4j"),
    graph_store_password=os.getenv("NEO4J_PASSWORD"),

    # Embedding model
    embedding_model="text-embedding-3-small",  # OpenAI

    # ECL pipeline settings
    chunk_size=512,
    chunk_overlap=50,

    # Knowledge graph settings
    enable_entity_extraction=True,
    enable_relationship_extraction=True,
    enable_temporal_tracking=True
)
```

**Test Cognee connection:**
```python
# test_cognee.py
from src.integrations.cognee_config import cognee

# Test vector store connection
print("Testing Weaviate connection...")
assert cognee.vector_store.is_ready()

# Test graph store connection
print("Testing Neo4j connection...")
assert cognee.graph_store.is_ready()

print("✅ Cognee configured successfully!")
```

---

### Step 4: Create MCP Memory Server (4 hours)

**Scaffold the MCP server:**
```bash
mkdir -p src/mcp/memory-server
cd src/mcp/memory-server
npm init -y
npm install @modelcontextprotocol/sdk
npm install --save-dev typescript @types/node
```

**Create src/mcp/memory-server/index.ts:**
```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { spawn } from "child_process";

// Create MCP server
const server = new Server(
  {
    name: "synapse-memory",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Tool: Store memory in Cognee
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "store_memory") {
    const { content, metadata } = request.params.arguments;

    // Call Python Cognee wrapper
    const result = await callPython("store_memory", { content, metadata });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result),
        },
      ],
    };
  }

  if (request.params.name === "search_memory") {
    const { query, limit = 5 } = request.params.arguments;

    const results = await callPython("search_memory", { query, limit });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(results),
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${request.params.name}`);
});

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "store_memory",
        description: "Store information in Cognee knowledge graph",
        inputSchema: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "Content to store",
            },
            metadata: {
              type: "object",
              description: "Metadata (tags, source, timestamp)",
            },
          },
          required: ["content"],
        },
      },
      {
        name: "search_memory",
        description: "Semantic search across stored memories",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search query",
            },
            limit: {
              type: "number",
              description: "Max results (default: 5)",
            },
          },
          required: ["query"],
        },
      },
    ],
  };
});

// Helper: Call Python Cognee functions
async function callPython(func: string, args: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const python = spawn("python", [
      "-c",
      `
import json
import sys
from src.integrations.cognee_wrapper import ${func}

args = json.loads(sys.argv[1])
result = ${func}(**args)
print(json.dumps(result))
      `,
      JSON.stringify(args),
    ]);

    let output = "";
    python.stdout.on("data", (data) => (output += data));
    python.on("close", (code) => {
      if (code === 0) {
        resolve(JSON.parse(output));
      } else {
        reject(new Error(`Python process exited with code ${code}`));
      }
    });
  });
}

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Synapse Memory MCP Server running");
}

main().catch(console.error);
```

---

### Step 5: Create Python Cognee Wrapper (2 hours)

**Create src/integrations/cognee_wrapper.py:**
```python
"""
Cognee wrapper for Synapse memory management.
Provides functions called by MCP memory server.
"""

from typing import Dict, List, Any
from src.integrations.cognee_config import cognee
import logging

logger = logging.getLogger(__name__)

def store_memory(content: str, metadata: Dict[str, Any] = None) -> Dict[str, Any]:
    """
    Store content in Cognee knowledge graph.

    Args:
        content: Text content to store
        metadata: Optional metadata (tags, source, timestamp)

    Returns:
        Dict with status and document ID
    """
    try:
        # Add content to Cognee
        doc_id = cognee.add(
            content=content,
            metadata=metadata or {},
            process=True  # Run ECL pipeline
        )

        logger.info(f"Stored memory: {doc_id}")

        return {
            "success": True,
            "document_id": doc_id,
            "message": "Memory stored successfully"
        }

    except Exception as e:
        logger.error(f"Failed to store memory: {e}")
        return {
            "success": False,
            "error": str(e)
        }


def search_memory(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    """
    Semantic search across stored memories.

    Args:
        query: Search query
        limit: Max results to return

    Returns:
        List of search results with content and metadata
    """
    try:
        # Semantic search with Cognee
        results = cognee.search(
            query=query,
            limit=limit,
            include_entities=True,  # Include extracted entities
            include_relationships=True  # Include relationships
        )

        logger.info(f"Search '{query}' returned {len(results)} results")

        return [
            {
                "content": result.content,
                "score": result.score,
                "metadata": result.metadata,
                "entities": result.entities,
                "relationships": result.relationships
            }
            for result in results
        ]

    except Exception as e:
        logger.error(f"Search failed: {e}")
        return []


def get_related_concepts(concept: str, max_hops: int = 2) -> Dict[str, Any]:
    """
    Multi-hop reasoning: Find concepts related to the given concept.

    Args:
        concept: Starting concept
        max_hops: Maximum graph traversal hops

    Returns:
        Dict with related concepts and relationship paths
    """
    try:
        # Graph traversal for multi-hop reasoning
        graph = cognee.get_knowledge_graph()

        related = graph.traverse(
            start_concept=concept,
            max_hops=max_hops,
            relationship_types=["RELATED_TO", "DEPENDS_ON", "PART_OF"]
        )

        return {
            "concept": concept,
            "related_concepts": related.concepts,
            "paths": related.paths,
            "confidence": related.confidence
        }

    except Exception as e:
        logger.error(f"Failed to get related concepts: {e}")
        return {"concept": concept, "related_concepts": [], "paths": []}
```

---

### Step 6: Configure MCP Server in Claude Desktop (15 minutes)

**Add memory server to Claude Desktop config:**

```json
{
  "mcpServers": {
    "task-master": {
      "command": "npx",
      "args": ["-y", "task-master-ai"]
    },
    "synapse-memory": {
      "command": "node",
      "args": ["src/mcp/memory-server/dist/index.js"],
      "cwd": "/home/chris/dev/projects/claude/synapse"
    }
  }
}
```

**Build and test memory server:**
```bash
cd src/mcp/memory-server
npx tsc  # Compile TypeScript
node dist/index.js  # Test server starts
```

---

### Step 7: Test Cognee Integration (2 hours)

**Test from Python:**
```python
# test_memory_integration.py

from src.integrations.cognee_wrapper import store_memory, search_memory

# Store some test memories
store_memory(
    "The Cortex module processes PDFs and EPUBs using FastAPI",
    metadata={"component": "cortex", "type": "architecture"}
)

store_memory(
    "NeuroGarden uses Vue 3, Pinia, and D3.js for visualizations",
    metadata={"component": "neurogarden", "type": "tech-stack"}
)

# Semantic search
results = search_memory("How does Synapse process documents?")
print(f"Found {len(results)} results:")
for r in results:
    print(f"  - {r['content'][:100]}... (score: {r['score']})")
```

**Test from Claude Code session:**
```javascript
"Use the memory system to store this: Neural decay in Synapse uses biological-inspired temporal decay with 4 types: engagement, reinforcement, novelty, and temporal."

// Claude should use: mcp__synapse-memory__store_memory

"Search memory for information about neural decay"

// Claude should use: mcp__synapse-memory__search_memory
```

---

## Success Criteria Checklist

### Task Master (Part A)
- [ ] MCP server configured in Claude Desktop
- [ ] `.taskmaster/` directory created
- [ ] AI models configured (Anthropic + Perplexity)
- [ ] Test PRD parsed into tasks
- [ ] Task expansion generates subtasks
- [ ] MCP tools accessible from Claude Code
- [ ] Git branch tags isolate tasks

### Cognee Memory (Part B)
- [ ] Cognee installed and configured
- [ ] Weaviate running (port 8080)
- [ ] Neo4j integration confirmed
- [ ] MCP memory server built and running
- [ ] Python wrapper functional
- [ ] Semantic search returns relevant results
- [ ] Claude Code can store/retrieve memories

---

## Next Steps

After Phase 1 completion:
- **Test integrated workflow**: Use Task Master + Cognee together
- **Validate improvements**: Measure context preservation
- **Begin Phase 2**: Deploy custom agents and slash commands
- **Document learnings**: Update workflow patterns

---

## Troubleshooting

### Task Master Issues
- **MCP not showing**: Restart Claude Desktop, verify config.json
- **No API key**: Check .env file, verify keys are valid
- **Tasks not persisting**: Check .taskmaster/ directory permissions

### Cognee Issues
- **Weaviate not starting**: Check Docker, port 8080 available
- **Neo4j connection failed**: Verify NEO4J_PASSWORD in .env
- **Import errors**: Check Python virtual environment activated

---

## Support Resources

- Task Master docs: `docs/workflow-optimization/task-master-integration.md`
- Cognee docs: `docs/workflow-optimization/memory-management-research.md`
- Master plan: `docs/workflow-optimization/IMPLEMENTATION_PLAN.md`
