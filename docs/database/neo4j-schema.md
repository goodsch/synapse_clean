# Neo4j Knowledge Graph Schema

**Synapse Neural Text Processing System**

## Overview

The Neo4j graph database stores Synapse's knowledge graph with biological-inspired neural pathways. It implements a 4-level concept hierarchy and 11 semantic relationship types for rich knowledge representation.

## Connection Details

- **URL**: `bolt://localhost:7687`
- **Username**: `neo4j`
- **Password**: From `NEO4J_PASSWORD` environment variable
- **Database**: Default (`neo4j`)

## Initialization

```bash
# Initialize schema using Node.js script (recommended)
node scripts/init-neo4j.js

# Or verify existing schema
node scripts/verify-neo4j.js

# Or use Cypher directly
cypher-shell -u neo4j -p $NEO4J_PASSWORD < /tmp/neo4j-init.cypher
```

## Node Types

### 1. Document
Represents source documents ingested into the system.

**Properties:**
- `id` (String, UNIQUE) - Document identifier
- `title` (String) - Document title
- `source` (String, INDEXED) - Source origin
- `content` (String) - Full text content
- `created_at` (DateTime, INDEXED) - Creation timestamp
- `metadata` (String) - JSON metadata

**Example:**
```cypher
CREATE (d:Document {
  id: 'doc-123',
  title: 'Neural Processing Paper',
  source: 'arxiv',
  content: 'Full text content...',
  created_at: datetime(),
  metadata: '{"author": "John Doe"}'
})
```

### 2. Chunk
Text segments extracted from documents for processing.

**Properties:**
- `id` (String, UNIQUE) - Chunk identifier
- `document_id` (String, INDEXED) - Parent document ID
- `text` (String) - Text content
- `position` (Integer, INDEXED) - Position in document
- `embedding_id` (String) - Reference to vector embedding in Qdrant

**Example:**
```cypher
CREATE (c:Chunk {
  id: 'chunk-456',
  document_id: 'doc-123',
  text: 'Neural networks process information...',
  position: 0,
  embedding_id: 'emb-456'
})
```

### 3. Concept
Knowledge entities organized in 4-level hierarchy: domain → category → topic → entity.

**Properties:**
- `id` (String) - Concept identifier
- `label` (String, UNIQUE) - Human-readable label
- `type` (String, INDEXED) - Hierarchy level: 'domain', 'category', 'topic', 'entity'
- `level` (Integer, INDEXED) - Numeric hierarchy level (0-3)
- `description` (String) - Concept description

**Hierarchy Levels:**
- **Level 0 - Domain**: Broadest category (e.g., "Machine Learning")
- **Level 1 - Category**: Major subcategory (e.g., "Neural Networks")
- **Level 2 - Topic**: Specific topic (e.g., "Convolutional Networks")
- **Level 3 - Entity**: Concrete implementation (e.g., "ResNet-50")

**Example:**
```cypher
CREATE (domain:Concept {
  id: 'concept-ml',
  label: 'Machine Learning',
  type: 'domain',
  level: 0,
  description: 'Domain of ML algorithms and techniques'
})
CREATE (category:Concept {
  id: 'concept-nn',
  label: 'Neural Networks',
  type: 'category',
  level: 1,
  description: 'Artificial neural network architectures'
})
CREATE (category)-[:PART_OF {hierarchy_level: 1}]->(domain)
```

### 4. Entity
Named entities extracted from text (people, organizations, technologies, etc.).

**Properties:**
- `id` (String, UNIQUE) - Entity identifier
- `name` (String) - Entity name
- `type` (String, INDEXED) - Entity type (person, organization, technology, etc.)
- `description` (String) - Entity description
- `mentions` (Integer) - Count of mentions across corpus

**Example:**
```cypher
CREATE (e:Entity {
  id: 'entity-pytorch',
  name: 'PyTorch',
  type: 'technology',
  description: 'Deep learning framework',
  mentions: 42
})
```

### 5. Topic
Hierarchical topic structure for content organization.

**Properties:**
- `id` (String, UNIQUE) - Topic identifier
- `label` (String) - Topic label
- `level` (Integer, INDEXED) - Hierarchy level
- `description` (String) - Topic description

**Example:**
```cypher
CREATE (t:Topic {
  id: 'topic-nlp',
  label: 'Natural Language Processing',
  level: 1,
  description: 'Processing and understanding of natural language'
})
```

## Relationship Types

### 1. CONTAINS
Document contains chunks.

**Properties:**
- `position` (Integer) - Ordinal position of chunk in document

**Example:**
```cypher
MATCH (d:Document {id: 'doc-123'})
MATCH (c:Chunk {id: 'chunk-456'})
CREATE (d)-[:CONTAINS {position: 0}]->(c)
```

### 2. MENTIONS
Chunk mentions a concept.

**Properties:**
- `confidence` (Float) - Confidence score (0.0-1.0)
- `context` (String) - Contextual information

**Example:**
```cypher
MATCH (c:Chunk {id: 'chunk-456'})
MATCH (concept:Concept {label: 'Neural Networks'})
CREATE (c)-[:MENTIONS {confidence: 0.95, context: 'technical discussion'}]->(concept)
```

### 3. RELATED_TO
Semantic relationships between concepts (11 types).

**Properties:**
- `type` (String) - Relationship subtype (see below)
- `strength` (Float) - Relationship strength (0.0-1.0)
- `description` (String) - Relationship description
- Additional type-specific properties

**11 Semantic Relationship Types:**

#### 1. Causal
Cause-and-effect relationships.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'causal',
  direction: 'forward',
  strength: 0.85,
  description: 'A causes B'
}]->(b:Concept)
```

#### 2. Definitional
Defining relationships.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'definitional',
  strength: 1.0,
  description: 'A is defined as B'
}]->(b:Concept)
```

#### 3. Temporal
Time-based relationships.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'temporal',
  sequence: 'precedes',
  strength: 0.75,
  description: 'A precedes B in time'
}]->(b:Concept)
```

#### 4. Comparative
Comparison relationships.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'comparative',
  aspect: 'performance',
  strength: 0.70,
  description: 'A compared to B'
}]->(b:Concept)
```

#### 5. Hierarchical
Conceptual hierarchy (different from PART_OF).
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'hierarchical',
  relation: 'specialization',
  strength: 0.90,
  description: 'A is a specialization of B'
}]->(b:Concept)
```

#### 6. Associative
General association.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'associative',
  context: 'commonly_used_together',
  strength: 0.65,
  description: 'A commonly associated with B'
}]->(b:Concept)
```

#### 7. Contradictory
Opposing concepts.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'contradictory',
  aspect: 'approach',
  strength: 0.80,
  description: 'A contradicts B'
}]->(b:Concept)
```

#### 8. Exemplifies
Example relationships.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'exemplifies',
  strength: 0.95,
  description: 'A is an example of B'
}]->(b:Concept)
```

#### 9. Prerequisite
Required knowledge.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'prerequisite',
  strength: 0.85,
  description: 'A is prerequisite for B'
}]->(b:Concept)
```

#### 10. Elaborates
Detailed expansion.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'elaborates',
  aspect: 'implementation',
  strength: 0.75,
  description: 'A elaborates on B'
}]->(b:Concept)
```

#### 11. References
Citation or reference.
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'references',
  source: 'literature',
  strength: 0.90,
  description: 'A references B'
}]->(b:Concept)
```

### 4. PART_OF
Hierarchical structural relationships.

**Properties:**
- `hierarchy_level` (Integer) - Level in hierarchy

**Example:**
```cypher
MATCH (child:Concept {level: 1})
MATCH (parent:Concept {level: 0})
CREATE (child)-[:PART_OF {hierarchy_level: 1}]->(parent)
```

### 5. HAS_ENTITY
Links concepts to named entities.

**Properties:**
- `confidence` (Float) - Confidence score

**Example:**
```cypher
MATCH (c:Concept {label: 'PyTorch'})
MATCH (e:Entity {name: 'PyTorch'})
CREATE (c)-[:HAS_ENTITY {confidence: 1.0}]->(e)
```

## Indexes and Constraints

### Unique Constraints
- `Document.id` - Ensures unique document identifiers
- `Chunk.id` - Ensures unique chunk identifiers
- `Concept.label` - Ensures unique concept labels
- `Entity.id` - Ensures unique entity identifiers
- `Topic.id` - Ensures unique topic identifiers

### Range Indexes (Performance)
- `Concept.type` - Filter by concept hierarchy level
- `Concept.level` - Numeric hierarchy queries
- `Document.source` - Filter by document source
- `Document.created_at` - Time-based queries
- `Chunk.document_id` - Find chunks by document
- `Chunk.position` - Order chunks in document
- `Entity.type` - Filter by entity type
- `Topic.level` - Topic hierarchy queries

### Full-Text Search Indexes
- `concept_fulltext` - Search `Concept.label` and `Concept.description`
- `chunk_fulltext` - Search `Chunk.text`
- `document_fulltext` - Search `Document.title` and `Document.content`
- `entity_fulltext` - Search `Entity.name` and `Entity.description`

**Full-Text Search Example:**
```cypher
// Search concepts
CALL db.index.fulltext.queryNodes('concept_fulltext', 'neural network*')
YIELD node, score
RETURN node.label, node.description, score
ORDER BY score DESC

// Search chunks
CALL db.index.fulltext.queryNodes('chunk_fulltext', 'machine learning')
YIELD node, score
RETURN node.text, score
ORDER BY score DESC
LIMIT 10
```

## Common Query Patterns

### 1. Traverse Concept Hierarchy
```cypher
// Bottom-up: Entity to Domain
MATCH path = (entity:Concept {type: 'entity'})-[:PART_OF*]->(domain:Concept {type: 'domain'})
RETURN [node IN nodes(path) | {label: node.label, level: node.level}] as hierarchy

// Top-down: Domain to all descendants
MATCH path = (domain:Concept {type: 'domain'})<-[:PART_OF*]-(descendant:Concept)
RETURN descendant.label, descendant.type, descendant.level
ORDER BY descendant.level
```

### 2. Find Related Concepts
```cypher
// Direct semantic relationships
MATCH (c1:Concept {label: 'Neural Networks'})-[r:RELATED_TO]->(c2:Concept)
RETURN c2.label, r.type, r.strength, r.description
ORDER BY r.strength DESC

// Bidirectional relationships
MATCH (c1:Concept {label: 'Neural Networks'})-[r:RELATED_TO]-(c2:Concept)
RETURN c2.label, r.type, r.strength
ORDER BY r.strength DESC
```

### 3. Document-Chunk-Concept Traversal
```cypher
// Find all concepts in a document
MATCH (d:Document {id: 'doc-123'})-[:CONTAINS]->(c:Chunk)-[:MENTIONS]->(concept:Concept)
RETURN concept.label, concept.type, count(c) as mention_count
ORDER BY mention_count DESC

// Find documents mentioning a concept
MATCH (d:Document)-[:CONTAINS]->(c:Chunk)-[:MENTIONS]->(concept:Concept {label: 'Machine Learning'})
RETURN DISTINCT d.title, d.source, count(c) as chunk_count
ORDER BY chunk_count DESC
```

### 4. Entity Co-occurrence
```cypher
// Find entities that co-occur in chunks
MATCH (e1:Entity)<-[:HAS_ENTITY]-(c1:Concept)<-[:MENTIONS]-(chunk:Chunk)-[:MENTIONS]->(c2:Concept)-[:HAS_ENTITY]->(e2:Entity)
WHERE e1.id < e2.id
RETURN e1.name, e2.name, count(DISTINCT chunk) as co_occurrence
ORDER BY co_occurrence DESC
LIMIT 10
```

### 5. Knowledge Graph Statistics
```cypher
// Node counts by type
MATCH (n)
RETURN labels(n)[0] as node_type, count(n) as count
ORDER BY count DESC

// Relationship counts by type
MATCH ()-[r]->()
RETURN type(r) as relationship_type, count(r) as count
ORDER BY count DESC

// Semantic relationship breakdown
MATCH ()-[r:RELATED_TO]->()
RETURN r.type as semantic_type, count(r) as count, avg(r.strength) as avg_strength
ORDER BY count DESC
```

## Schema Validation

After initialization, verify the schema:

```bash
node scripts/verify-neo4j.js
```

Expected output:
- 5 unique constraints
- 19 total indexes (8 range + 4 full-text + 5 constraint-owned + 2 composite)
- Example nodes: 1 Document, 2 Chunks, 4 Concepts, 1 Entity, 2 Topics
- Example relationships: 2 CONTAINS, 2 MENTIONS, 4 PART_OF, 11 RELATED_TO, 1 HAS_ENTITY

## Integration with Synapse

The Neo4j graph database integrates with:

1. **PostgreSQL** - Stores document metadata and processing state
2. **Qdrant** - Stores vector embeddings (referenced via `embedding_id`)
3. **Redis** - Caches frequent queries and graph traversals

**Example Integration Query:**
```javascript
// JavaScript with Neo4j driver
const session = driver.session();

// 1. Store document in PostgreSQL (get document_id)
// 2. Create Neo4j document node
const result = await session.run(`
  CREATE (d:Document {
    id: $document_id,
    title: $title,
    source: $source,
    created_at: datetime()
  })
  RETURN d
`, { document_id, title, source });

// 3. Create chunks and store embeddings in Qdrant
// 4. Link chunks to document in Neo4j
await session.run(`
  MATCH (d:Document {id: $document_id})
  UNWIND $chunks as chunk
  CREATE (c:Chunk {
    id: chunk.id,
    document_id: $document_id,
    text: chunk.text,
    position: chunk.position,
    embedding_id: chunk.embedding_id
  })
  CREATE (d)-[:CONTAINS {position: chunk.position}]->(c)
`, { document_id, chunks });
```

## Performance Considerations

1. **Use Indexes**: Always filter on indexed properties
2. **Limit Depth**: Graph traversals with `*` should have max depth
3. **Cache Results**: Use Redis for frequent queries
4. **Batch Operations**: Use `UNWIND` for bulk inserts
5. **Profile Queries**: Use `PROFILE` to analyze query performance

**Example Query Profiling:**
```cypher
PROFILE
MATCH path = (entity:Concept {type: 'entity'})-[:PART_OF*]->(domain:Concept {type: 'domain'})
RETURN path
LIMIT 1
```

## Backup and Maintenance

```bash
# Backup database
docker exec synapse-neo4j neo4j-admin dump --database=neo4j --to=/backups/neo4j-backup.dump

# Restore database
docker exec synapse-neo4j neo4j-admin load --from=/backups/neo4j-backup.dump --database=neo4j --force
```

## Resources

- **Neo4j Documentation**: https://neo4j.com/docs/
- **Cypher Query Language**: https://neo4j.com/docs/cypher-manual/
- **Neo4j Driver (Node.js)**: https://neo4j.com/docs/javascript-manual/
- **Graph Data Science**: https://neo4j.com/docs/graph-data-science/

---

**Last Updated**: 2025-09-29
**Schema Version**: 1.0.0
**Maintained By**: Synapse Development Team