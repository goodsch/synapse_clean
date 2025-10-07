# Database Seeding Guide

## Overview

The Synapse database seeding system populates demo data across three databases (PostgreSQL, Neo4j, and Qdrant) to support development, testing, and demonstrations. It creates a realistic knowledge graph environment with AI, neuroscience, and computer science domains.

**What's Included:**
- **PostgreSQL**: Demo users, projects, templates, file uploads, and audit logs
- **Neo4j**: Knowledge graph with 30+ concepts and 50+ relationships across 3 domains
- **Qdrant**: 35 vector embeddings (30 entities + 5 documents) for semantic search

## Prerequisites

### Required Services

All services must be running before seeding:

```bash
# Check service status
docker ps | grep -E 'postgres|neo4j|qdrant'

# Start all services (if using Docker Compose)
docker-compose up -d postgres neo4j qdrant
```

### Environment Setup

Ensure connection details are configured:

```bash
# PostgreSQL
export DATABASE_URL="postgresql://synapse:password@localhost:5432/synapse"

# Neo4j
export NEO4J_URI="bolt://localhost:7687"
export NEO4J_USER="neo4j"
export NEO4J_PASSWORD="password"

# Qdrant
export QDRANT_HOST="localhost"
export QDRANT_PORT="6333"
```

### Python Dependencies

Install required Python packages:

```bash
pip install qdrant-client
```

## Running the Seeder

### Full Database Seeding

Seed all three databases in sequence:

```bash
# 1. Seed PostgreSQL
psql $DATABASE_URL < demo/seed/seed-databases.sql

# 2. Seed Neo4j
cat demo/seed/seed-neo4j.cypher | cypher-shell -u neo4j -p password

# 3. Seed Qdrant
python demo/seed/seed-vectors.py
```

### Individual Database Seeding

**PostgreSQL Only:**
```bash
psql postgresql://synapse:password@localhost:5432/synapse \
  < demo/seed/seed-databases.sql
```

**Neo4j Only:**
```bash
cypher-shell -u neo4j -p password \
  < demo/seed/seed-neo4j.cypher
```

**Qdrant Only:**
```bash
cd demo/seed && python seed-vectors.py
```

## Seed Data Details

### PostgreSQL

**Demo User:**
- **Email**: `demo@synapse.local`
- **Password**: `demo123` (bcrypt hash: `$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5lPwWfZskgGaW`)
- **Username**: `demo_user`
- **User ID**: `demo-user-2025`

**Projects (3):**
1. **AI Research Knowledge Base** - AI/ML research papers
2. **Neuroscience Literature Review** - Memory and cognition research
3. **Knowledge Graph Theory** - Graph database research

**Templates (4):**
1. Neural Processing Dashboard - Real-time pipeline visualization
2. Knowledge Graph Explorer - Interactive graph filtering
3. Reading Interface with Neural Overlay - Enhanced reading experience
4. Memory Decay Visualization - Pathway decay analytics

**File Uploads (5):**
- `attention-is-all-you-need.pdf` (1024KB, 45 entities, 30 relationships)
- `bert-pretraining.pdf` (896KB, 50 entities, 35 relationships)
- `neuroscience-memory-consolidation.pdf` (1536KB, 60 entities, 40 relationships)
- `knowledge-graphs-survey.pdf` (1280KB, 40 entities, 25 relationships)
- `thinking-fast-and-slow.epub` (2048KB, 75 entities, 50 relationships)

**Audit Logs (4):**
- Document uploads
- Neural processing events
- Graph exploration sessions
- Reading sessions

### Neo4j Knowledge Graph

**Node Types:**
- `Concept`: Domain concepts with properties (name, type, domain, strength)
- `DemoEntity`: Label for all demo nodes (for easy cleanup)

**Domains (30 concepts):**

**1. AI/ML Domain (10 concepts):**
```cypher
// Examples
(Artificial Intelligence) -[:INCLUDES]-> (Machine Learning)
(Machine Learning) -[:INCLUDES]-> (Deep Learning)
(Transformer) -[:USES]-> (Attention Mechanism)
(BERT) <-[:ENABLES]- (Transformer)
```

**2. Neuroscience Domain (10 concepts):**
```cypher
// Examples
(Human Brain) -[:COMPOSED_OF]-> (Neuron)
(Neuron) -[:CONNECTED_BY]-> (Synapse)
(Hippocampus) -[:CRITICAL_FOR]-> (Memory)
(Memory) -[:INCLUDES]-> (Long-Term Memory)
```

**3. Knowledge Graphs Domain (10 concepts):**
```cypher
// Examples
(Knowledge Graph) -[:COMPOSED_OF]-> (Graph Node)
(Neo4j) -[:IMPLEMENTS]-> (Knowledge Graph)
(Neo4j) -[:USES]-> (Cypher)
```

**Relationship Types (11 types):**

| Type | Description | Example |
|------|-------------|---------|
| `INCLUDES` | Hierarchical containment | AI → ML → Deep Learning |
| `USES` | Functional usage | Deep Learning → Neural Networks |
| `ENABLES` | Causal enablement | Transformer → BERT |
| `APPLIED_TO` | Application domain | BERT → NLP |
| `COMPOSED_OF` | Compositional | Brain → Neurons |
| `CONNECTED_BY` | Structural connection | Neuron → Synapse |
| `CRITICAL_FOR` | Essential function | Hippocampus → Memory |
| `INSPIRED_BY` | Conceptual inspiration | Neural Networks → Brain |
| `ANALOGOUS_TO` | Analogical relationship | Memory Consolidation ≈ Attention |
| `MODELS` | Representational modeling | Knowledge Graph → Memory |
| `STRENGTHENS` | Enhancement | LTP → Synapse |

**Cross-Domain Relationships:**
```cypher
// AI ↔ Neuroscience
(Neural Networks) -[:INSPIRED_BY]-> (Human Brain)
(Neuroplasticity) -[:INSPIRED]-> (Deep Learning)

// AI ↔ Knowledge Graphs
(AI) -[:USES]-> (Knowledge Graph)
(NLP) -[:BUILDS]-> (Knowledge Graph)

// Neuroscience ↔ Knowledge Graphs
(Knowledge Graph) -[:MODELS]-> (Memory)
```

### Qdrant Vector Store

**Collection**: `synapse_demo`

**Configuration:**
- **Vector dimension**: 384 (sentence-transformers/all-MiniLM-L6-v2)
- **Distance metric**: Cosine similarity
- **Total vectors**: 35 (30 entities + 5 documents)

**Entity Vectors (30):**

```python
# AI/ML Entities (10)
"Artificial Intelligence", "Machine Learning", "Deep Learning",
"Neural Networks", "Transformer", "Attention Mechanism",
"BERT", "GPT", "Natural Language Processing", "Word Embeddings"

# Neuroscience Entities (10)
"Human Brain", "Neuron", "Synapse", "Hippocampus", "Neocortex",
"Memory", "Memory Consolidation", "Long-Term Potentiation",
"Neuroplasticity", "Cognitive Function"

# Knowledge Graph Entities (10)
"Knowledge Graph", "Graph Theory", "Graph Database", "Neo4j",
"Cypher Query Language", "Semantic Web", "Ontology",
"RDF Triple Store", "Entity Resolution", "Knowledge Representation"
```

**Document Vectors (5):**
- Attention Is All You Need (AI domain)
- BERT Pre-training (AI domain)
- Neuroscience of Memory Consolidation (Neuroscience domain)
- Knowledge Graphs: A Survey (CS domain)
- Thinking, Fast and Slow (Psychology domain)

**Payload Structure:**
```json
{
  "name": "Entity or document title",
  "type": "entity type or document type",
  "domain": "AI | Neuroscience | CS | Psychology",
  "category": "entity | document",
  "source": "demo_seed | demo_documents",
  "created_at": "ISO timestamp",
  "strength": 0.85-0.95,
  "access_count": 5-25
}
```

**Search Capabilities:**
```python
# Semantic similarity search
results = client.search(
    collection_name="synapse_demo",
    query_vector=query_embedding,
    limit=10
)

# Filtered search by domain
results = client.search(
    collection_name="synapse_demo",
    query_vector=query_embedding,
    query_filter={"domain": "AI"},
    limit=5
)
```

## Verification

### PostgreSQL Verification

```sql
-- Check demo user
SELECT email, username, is_active FROM users
WHERE email = 'demo@synapse.local';

-- Count projects
SELECT COUNT(*) as project_count FROM projects
WHERE user_id = 'demo-user-2025'::uuid;

-- List file uploads
SELECT filename, mime_type, size_bytes
FROM file_uploads
WHERE user_id = 'demo-user-2025'::uuid
ORDER BY created_at;

-- Check templates
SELECT name, category, usage_count FROM templates
WHERE 'demo' = ANY(tags)
ORDER BY usage_count DESC;
```

**Expected Output:**
- 1 demo user
- 3 projects
- 5 file uploads
- 4 templates

### Neo4j Verification

```cypher
// Count demo nodes
MATCH (n:DemoEntity)
RETURN count(n) as node_count;

// Count relationships
MATCH (n:DemoEntity)-[r]->(m:DemoEntity)
RETURN count(r) as relationship_count;

// List domains
MATCH (n:DemoEntity)
RETURN DISTINCT n.domain as domain, count(*) as count
ORDER BY count DESC;

// Show sample subgraph
MATCH path = (ai:Concept {name: 'Artificial Intelligence'})-[*1..2]->(related)
RETURN path
LIMIT 10;
```

**Expected Output:**
- 30 nodes
- 50+ relationships
- 3 domains (AI, Neuroscience, Computer Science)

### Qdrant Verification

```python
from qdrant_client import QdrantClient

client = QdrantClient(host="localhost", port=6333)

# Check collection
info = client.get_collection("synapse_demo")
print(f"Vectors: {info.points_count}")
print(f"Dimension: {info.config.params.vectors.size}")

# Test search
results = client.search(
    collection_name="synapse_demo",
    query_vector=[0.1] * 384,  # dummy vector
    limit=5
)
for result in results:
    print(f"{result.payload['name']} - {result.score:.4f}")
```

**Expected Output:**
- 35 vectors
- 384 dimensions
- Top 5 search results with similarity scores

## Troubleshooting

### PostgreSQL Issues

**Problem**: `ERROR: relation "users" does not exist`
```bash
# Run migrations first
npm run migrate:up
# Or apply schema manually
psql $DATABASE_URL < src/cortex/database/schema.sql
```

**Problem**: `ERROR: duplicate key value violates unique constraint`
```sql
-- Clean existing demo data first
DELETE FROM users WHERE email LIKE '%demo%';
-- Then re-run seed script
```

### Neo4j Issues

**Problem**: `Neo.ClientError.Statement.SyntaxError`
```bash
# Check cypher-shell is installed
which cypher-shell

# Use alternative method
cat demo/seed/seed-neo4j.cypher | \
  docker exec -i neo4j cypher-shell -u neo4j -p password
```

**Problem**: Nodes not appearing
```cypher
// Verify DemoEntity label exists
MATCH (n:DemoEntity)
RETURN count(n);

// Check node properties
MATCH (n:DemoEntity)
RETURN n
LIMIT 5;
```

### Qdrant Issues

**Problem**: `Connection refused` on port 6333
```bash
# Check Qdrant is running
curl http://localhost:6333/collections

# Restart Qdrant
docker restart qdrant
```

**Problem**: `ModuleNotFoundError: No module named 'qdrant_client'`
```bash
# Install in correct environment
pip install qdrant-client

# Or use system python
python3 -m pip install qdrant-client
```

**Problem**: Collection already exists
```python
# Delete existing collection first
from qdrant_client import QdrantClient
client = QdrantClient(host="localhost", port=6333)
client.delete_collection("synapse_demo")
# Then re-run seed script
```

## Extending Seed Data

### Adding PostgreSQL Data

Edit `demo/seed/seed-databases.sql`:

```sql
-- Add new project
INSERT INTO projects (id, user_id, name, description, config, is_public)
VALUES (
  'demo-project-4'::uuid,
  'demo-user-2025'::uuid,
  'My New Project',
  'Project description',
  '{"canvas": {"width": 1400, "height": 900}}',
  true
);

-- Add file upload
INSERT INTO file_uploads (id, user_id, project_id, filename, mime_type, size_bytes)
VALUES (
  uuid_generate_v4(),
  'demo-user-2025'::uuid,
  'demo-project-4'::uuid,
  'new-document.pdf',
  'application/pdf',
  1024000
);
```

### Adding Neo4j Nodes

Edit `demo/seed/seed-neo4j.cypher`:

```cypher
// Add new concept
CREATE (rl:Concept:DemoEntity {
  id: 'rl-1',
  name: 'Reinforcement Learning',
  type: 'technique',
  domain: 'AI',
  description: 'Learning through rewards and penalties',
  strength: 0.90,
  created_at: datetime()
});

// Create relationship to existing node
MATCH (ml:Concept {id: 'ml-1'}), (rl:Concept {id: 'rl-1'})
CREATE (ml)-[:INCLUDES {strength: 0.88, type: 'hierarchical'}]->(rl);
```

### Adding Qdrant Vectors

Edit `demo/seed/seed-vectors.py`:

```python
# Add to create_demo_entities() method
new_entities = [
    {
        "name": "Reinforcement Learning",
        "type": "technique",
        "domain": "AI",
        "seed": 110  # Unique seed for reproducibility
    }
]
ai_entities.extend(new_entities)
```

### Batch Import from CSV

```python
# PostgreSQL bulk import
import pandas as pd
df = pd.read_csv('new_projects.csv')
df.to_sql('projects', engine, if_exists='append', index=False)

# Neo4j bulk import
LOAD CSV WITH HEADERS FROM 'file:///concepts.csv' AS row
CREATE (c:Concept:DemoEntity {
  id: row.id,
  name: row.name,
  type: row.type,
  domain: row.domain
});

# Qdrant bulk import
import csv
with open('embeddings.csv') as f:
    reader = csv.DictReader(f)
    points = [PointStruct(
        id=row['id'],
        vector=json.loads(row['vector']),
        payload={'name': row['name'], 'domain': row['domain']}
    ) for row in reader]
    client.upsert(collection_name="synapse_demo", points=points)
```

## Cleanup

Remove all demo data:

```bash
# PostgreSQL
psql $DATABASE_URL -c "DELETE FROM users WHERE email LIKE '%demo%';"

# Neo4j
echo "MATCH (n:DemoEntity) DETACH DELETE n;" | \
  cypher-shell -u neo4j -p password

# Qdrant
curl -X DELETE http://localhost:6333/collections/synapse_demo
```

## See Also

- [15-Layer Neural Processing Pipeline](/home/chris/dev/projects/claude/synapse/docs/integration/cognee/README.md)
- [Neo4j Relationship Types](/home/chris/dev/projects/claude/synapse/src/cortex/services/neo4j_handlers/relationship_handler.py)
- [Qdrant Configuration](/home/chris/dev/projects/claude/synapse/config/qdrant.config.js)
- [Database Schema](/home/chris/dev/projects/claude/synapse/src/cortex/database/schema.sql)
