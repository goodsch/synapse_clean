# Neo4j Relationship Storage Patterns

**Document**: Neo4j Storage Architecture
**Version**: 1.0.0
**Last Updated**: 2025-09-30

## Overview

Neo4j stores Synapse's knowledge graph with **11 semantic relationship types** that enable rich, brain-like knowledge representation. This document describes the storage patterns, schemas, and query strategies for the 15-layer pipeline integration.

## 11 Semantic Relationship Types

### 1. Causal Relationships

**Purpose**: Represent cause-and-effect connections

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'causal',
  direction: 'forward',      // forward|reverse|bidirectional
  strength: 0.85,
  confidence: 0.89,
  evidence_chunks: ['uuid1', 'uuid2'],
  source_layer: 10,          // Relationship Inference Layer
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Climate change causes rising sea levels"
(climate_change:Concept)-[:RELATED_TO {
  type: 'causal',
  direction: 'forward',
  strength: 0.92,
  confidence: 0.88
}]->(rising_sea_levels:Concept)
```

**Query Pattern**:
```cypher
// Find all causes of a concept
MATCH (cause:Concept)-[r:RELATED_TO {type: 'causal'}]->(effect:Concept {label: 'Rising Sea Levels'})
WHERE r.direction IN ['forward', 'bidirectional']
RETURN cause, r.strength, r.confidence
ORDER BY r.strength DESC
```

---

### 2. Definitional Relationships

**Purpose**: Represent defining or identifying relationships

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'definitional',
  definition_type: 'is_a|defined_as|equivalent_to',
  strength: 1.0,
  confidence: 0.95,
  source: 'explicit|inferred',
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "A neural network is a machine learning model"
(neural_network:Concept)-[:RELATED_TO {
  type: 'definitional',
  definition_type: 'is_a',
  strength: 1.0,
  confidence: 0.97
}]->(ml_model:Concept)
```

---

### 3. Temporal Relationships

**Purpose**: Represent time-based sequences and precedence

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'temporal',
  sequence: 'precedes|follows|simultaneous',
  temporal_distance: 'immediate|short|medium|long',
  strength: 0.75,
  confidence: 0.82,
  temporal_metadata: {...},
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Data preprocessing precedes model training"
(preprocessing:Concept)-[:RELATED_TO {
  type: 'temporal',
  sequence: 'precedes',
  temporal_distance: 'immediate',
  strength: 0.90,
  confidence: 0.85
}]->(training:Concept)
```

---

### 4. Comparative Relationships

**Purpose**: Represent comparisons between concepts

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'comparative',
  aspect: 'performance|cost|complexity|speed',
  comparison: 'better|worse|equal|different',
  magnitude: 'slight|moderate|significant',
  strength: 0.70,
  confidence: 0.78,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "CNNs outperform traditional algorithms for image recognition"
(cnn:Concept)-[:RELATED_TO {
  type: 'comparative',
  aspect: 'performance',
  comparison: 'better',
  magnitude: 'significant',
  strength: 0.88,
  confidence: 0.85
}]->(traditional_algos:Concept)
```

---

### 5. Hierarchical Relationships

**Purpose**: Represent conceptual hierarchy (specialization/generalization)

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'hierarchical',
  relation: 'specialization|generalization|instance',
  hierarchy_level: 1,
  strength: 0.90,
  confidence: 0.92,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Convolutional Neural Networks are a type of Neural Networks"
(cnn:Concept)-[:RELATED_TO {
  type: 'hierarchical',
  relation: 'specialization',
  hierarchy_level: 1,
  strength: 0.95,
  confidence: 0.93
}]->(neural_networks:Concept)
```

**Note**: Different from `PART_OF` which represents structural hierarchy.

---

### 6. Associative Relationships

**Purpose**: General associations and co-occurrence

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'associative',
  context: 'commonly_used_together|related_topics|similar_context',
  strength: 0.65,
  confidence: 0.70,
  co_occurrence_count: 15,
  mi_score: 0.72,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "PyTorch commonly associated with GPU computing"
(pytorch:Concept)-[:RELATED_TO {
  type: 'associative',
  context: 'commonly_used_together',
  strength: 0.82,
  confidence: 0.75,
  co_occurrence_count: 23
}]->(gpu:Concept)
```

---

### 7. Contradictory Relationships

**Purpose**: Represent opposing or conflicting concepts

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'contradictory',
  aspect: 'approach|methodology|philosophy',
  contradiction_level: 'partial|complete',
  strength: 0.80,
  confidence: 0.85,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Supervised learning contradicts unsupervised learning in approach"
(supervised:Concept)-[:RELATED_TO {
  type: 'contradictory',
  aspect: 'approach',
  contradiction_level: 'partial',
  strength: 0.75,
  confidence: 0.80
}]->(unsupervised:Concept)
```

---

### 8. Exemplifies Relationships

**Purpose**: Represent example-category relationships

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'exemplifies',
  example_type: 'concrete|prototypical|edge_case',
  strength: 0.95,
  confidence: 0.90,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "ResNet is an example of Convolutional Neural Networks"
(resnet:Concept)-[:RELATED_TO {
  type: 'exemplifies',
  example_type: 'prototypical',
  strength: 0.92,
  confidence: 0.90
}]->(cnn:Concept)
```

---

### 9. Prerequisite Relationships

**Purpose**: Represent required knowledge dependencies

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'prerequisite',
  necessity: 'required|recommended|optional',
  strength: 0.85,
  confidence: 0.88,
  learning_path: true,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Linear algebra is prerequisite for neural networks"
(linear_algebra:Concept)-[:RELATED_TO {
  type: 'prerequisite',
  necessity: 'required',
  strength: 0.90,
  confidence: 0.92,
  learning_path: true
}]->(neural_networks:Concept)
```

---

### 10. Elaborates Relationships

**Purpose**: Represent detailed expansion or explanation

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'elaborates',
  aspect: 'implementation|theory|application',
  detail_level: 'surface|moderate|deep',
  strength: 0.75,
  confidence: 0.80,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "Backpropagation elaborates on neural network training"
(backprop:Concept)-[:RELATED_TO {
  type: 'elaborates',
  aspect: 'implementation',
  detail_level: 'deep',
  strength: 0.87,
  confidence: 0.83
}]->(training:Concept)
```

---

### 11. References Relationships

**Purpose**: Represent citations and bibliographic references

**Schema**:
```cypher
CREATE (a:Concept)-[:RELATED_TO {
  type: 'references',
  source: 'literature|documentation|citation',
  reference_type: 'paper|book|documentation',
  strength: 0.90,
  confidence: 0.95,
  citation_count: 150,
  created_at: datetime()
}]->(b:Concept)
```

**Example**:
```cypher
// "AlexNet references the ImageNet dataset"
(alexnet:Concept)-[:RELATED_TO {
  type: 'references',
  source: 'literature',
  reference_type: 'paper',
  strength: 0.95,
  confidence: 0.97,
  citation_count: 42
}]->(imagenet:Concept)
```

---

## Neo4j Schema Architecture

### Core Node Types

**Document Node**:
```cypher
CREATE (d:Document {
  id: $uuid,
  title: $title,
  source_type: $source_type,
  created_at: datetime(),
  processed: true,
  chunk_count: 67
})
```

**Chunk Node**:
```cypher
CREATE (c:Chunk {
  id: $uuid,
  chunk_index: 0,
  token_count: 250,
  start_char: 0,
  end_char: 1200,
  created_at: datetime()
})
```

**Concept Node** (with cognee metadata):
```cypher
CREATE (concept:Concept {
  id: $uuid,
  label: $label,
  cognee_id: $cognee_id,
  concept_type: $type,
  level: $level,
  confidence: $confidence,
  abstraction_level: $abstraction,
  cognitive_complexity: $complexity,
  frequency: $frequency,
  created_at: datetime()
})
```

**Entity Node**:
```cypher
CREATE (e:Entity {
  id: $uuid,
  name: $name,
  type: $entity_type,
  wiki_id: $wiki_id,
  wikidata_id: $wikidata_id,
  mentions: $mention_count
})
```

### Structural Relationships

**CONTAINS** (Document → Chunk):
```cypher
CREATE (d:Document)-[:CONTAINS {position: 0}]->(c:Chunk)
```

**MENTIONS** (Chunk → Concept):
```cypher
CREATE (c:Chunk)-[:MENTIONS {
  confidence: 0.92,
  positions: [12, 45, 89],
  created_at: datetime()
}]->(concept:Concept)
```

**PART_OF** (Structural hierarchy):
```cypher
CREATE (child:Concept)-[:PART_OF {hierarchy_level: 1}]->(parent:Concept)
```

**HAS_ENTITY** (Concept → Entity):
```cypher
CREATE (c:Concept)-[:HAS_ENTITY {confidence: 1.0}]->(e:Entity)
```

---

## Indexes and Performance

### Unique Constraints
```cypher
CREATE CONSTRAINT document_id_unique ON (d:Document) ASSERT d.id IS UNIQUE;
CREATE CONSTRAINT chunk_id_unique ON (c:Chunk) ASSERT c.id IS UNIQUE;
CREATE CONSTRAINT concept_label_unique ON (c:Concept) ASSERT c.label IS UNIQUE;
CREATE CONSTRAINT entity_id_unique ON (e:Entity) ASSERT e.id IS UNIQUE;
```

### Range Indexes
```cypher
CREATE INDEX concept_type_idx FOR (c:Concept) ON (c.concept_type);
CREATE INDEX concept_level_idx FOR (c:Concept) ON (c.level);
CREATE INDEX document_source_idx FOR (d:Document) ON (d.source_type);
CREATE INDEX chunk_document_idx FOR (c:Chunk) ON (c.document_id);
```

### Full-Text Search Indexes
```cypher
CREATE FULLTEXT INDEX concept_fulltext FOR (c:Concept) ON EACH [c.label, c.description];
CREATE FULLTEXT INDEX chunk_fulltext FOR (c:Chunk) ON EACH [c.text];
CREATE FULLTEXT INDEX document_fulltext FOR (d:Document) ON EACH [d.title, d.content];
```

---

## Query Patterns for 15-Layer Integration

### Layer 11: Create Nodes and Relationships

**Batch Node Creation**:
```cypher
UNWIND $concepts AS concept
CREATE (c:Concept {
  id: concept.id,
  label: concept.label,
  cognee_id: concept.cognee_id,
  concept_type: concept.concept_type,
  level: concept.level,
  confidence: concept.confidence,
  abstraction_level: concept.abstraction_level,
  cognitive_complexity: concept.cognitive_complexity,
  frequency: concept.frequency
})
```

**Batch Relationship Creation** (with 11 types):
```cypher
UNWIND $relationships AS rel
MATCH (source:Concept {id: rel.source_id})
MATCH (target:Concept {id: rel.target_id})
CREATE (source)-[:RELATED_TO {
  type: rel.type,
  strength: rel.strength,
  confidence: rel.confidence,
  evidence_chunks: rel.evidence,
  source_layer: rel.source_layer,
  created_at: datetime()
}]->(target)
```

### Layer 12: Query for Neural Pathway Creation

**Get All Relationships for Pathway Creation**:
```cypher
MATCH (source:Concept)-[r:RELATED_TO]->(target:Concept)
WHERE r.confidence >= 0.7
RETURN
  source.id AS source_id,
  source.label AS source_label,
  target.id AS target_id,
  target.label AS target_label,
  r.type AS relationship_type,
  r.strength AS strength,
  r.confidence AS confidence,
  r.source_layer AS source_layer
ORDER BY r.confidence DESC, r.strength DESC
```

### Layer 13: Update Relationship Strengths from Decay

**Update Strengths After Decay**:
```cypher
UNWIND $pathway_updates AS update
MATCH (source:Concept {id: update.source_id})-[r:RELATED_TO]->(target:Concept {id: update.target_id})
WHERE r.type = update.relationship_type
SET r.strength = update.new_strength,
    r.last_updated = datetime()
```

### Layer 14: Update Strengths After Consolidation

**Update Strengths After Consolidation**:
```cypher
UNWIND $consolidation_updates AS update
MATCH (source:Concept {id: update.source_id})-[r:RELATED_TO]->(target:Concept {id: update.target_id})
WHERE r.type = update.relationship_type
SET r.strength = update.consolidated_strength,
    r.consolidation_count = coalesce(r.consolidation_count, 0) + 1,
    r.last_consolidated = datetime()
```

### Common Knowledge Graph Queries

**Find Related Concepts (Multi-hop)**:
```cypher
MATCH path = (start:Concept {label: $label})-[r:RELATED_TO*1..3]-(related:Concept)
WHERE ALL(rel IN relationships(path) WHERE rel.confidence >= 0.7)
RETURN
  related.label,
  [rel IN relationships(path) | rel.type] AS relationship_types,
  length(path) AS distance,
  [rel IN relationships(path) | rel.strength] AS strengths
ORDER BY distance, related.confidence DESC
LIMIT 20
```

**Find Shortest Path Between Concepts**:
```cypher
MATCH path = shortestPath(
  (start:Concept {label: $start_label})-[*1..5]-(end:Concept {label: $end_label})
)
RETURN
  [node IN nodes(path) | node.label] AS concept_path,
  [rel IN relationships(path) | {type: type(rel), semantic_type: rel.type}] AS relationships,
  length(path) AS path_length
```

**Get Concept Network for Visualization**:
```cypher
MATCH (center:Concept {label: $label})
OPTIONAL MATCH (center)-[r1:RELATED_TO]-(neighbor:Concept)
WHERE r1.confidence >= 0.7
OPTIONAL MATCH (neighbor)-[r2:RELATED_TO]-(second_degree:Concept)
WHERE r2.confidence >= 0.7
  AND second_degree.id <> center.id
  AND NOT (center)-[:RELATED_TO]-(second_degree)
RETURN center, neighbor, second_degree, r1, r2
LIMIT 100
```

---

## Performance Optimization

### Query Performance Targets
- **Single concept lookup**: <10ms
- **Related concepts (1-hop)**: <50ms
- **Related concepts (2-3 hops)**: <200ms
- **Shortest path**: <100ms
- **Full network query**: <500ms

### Optimization Strategies

1. **Use Indexes Consistently**:
```cypher
// Always filter on indexed properties
MATCH (c:Concept {label: $label})  // Uses index
MATCH (c:Concept) WHERE c.label = $label  // Also uses index
```

2. **Limit Relationship Traversal Depth**:
```cypher
// Bad: Unbounded traversal
MATCH path = (a)-[*]-(b)

// Good: Limited depth
MATCH path = (a)-[*1..3]-(b)
```

3. **Filter Early**:
```cypher
// Good: Filter before traversal
MATCH (start:Concept {label: $label})
MATCH (start)-[r:RELATED_TO]->(related)
WHERE r.confidence >= 0.7

// Bad: Filter after traversal
MATCH (start:Concept)-[r:RELATED_TO]->(related)
WHERE start.label = $label AND r.confidence >= 0.7
```

4. **Use UNWIND for Batch Operations**:
```cypher
// Good: Batch insert with UNWIND
UNWIND $concepts AS concept
CREATE (c:Concept {...})

// Bad: Individual inserts in loop
```

---

## Integration with Other Databases

### PostgreSQL Sync (Layer 15)

**Store Concept Metadata in PostgreSQL**:
```sql
INSERT INTO concepts (id, label, concept_type, level, confidence, neo4j_synced, created_at)
VALUES ($1, $2, $3, $4, $5, true, NOW())
ON CONFLICT (label) DO UPDATE
SET frequency = concepts.frequency + 1,
    confidence = GREATEST(concepts.confidence, EXCLUDED.confidence),
    neo4j_synced = true,
    updated_at = NOW();
```

**Store Relationship Metadata in PostgreSQL**:
```sql
INSERT INTO relationships (id, source_id, target_id, relationship_type, strength, confidence, neo4j_synced)
VALUES ($1, $2, $3, $4, $5, $6, true)
ON CONFLICT (source_id, target_id, relationship_type) DO UPDATE
SET strength = GREATEST(relationships.strength, EXCLUDED.strength),
    confidence = GREATEST(relationships.confidence, EXCLUDED.confidence),
    neo4j_synced = true,
    updated_at = NOW();
```

### Qdrant Integration

**Store Concept Embeddings with Neo4j Reference**:
```python
# Store in Qdrant with Neo4j ID
qdrant_client.upsert(
    collection_name="synapse_concepts",
    points=[
        {
            "id": str(concept.id),
            "vector": concept.embedding,
            "payload": {
                "label": concept.label,
                "neo4j_id": concept.id,
                "concept_type": concept.concept_type,
                "level": concept.level
            }
        }
    ]
)
```

**Query Qdrant and Enrich from Neo4j**:
```python
# Search Qdrant for similar concepts
similar = qdrant_client.search(
    collection_name="synapse_concepts",
    query_vector=query_embedding,
    limit=20
)

# Enrich with Neo4j relationships
neo4j_ids = [hit.payload["neo4j_id"] for hit in similar]
query = """
MATCH (c:Concept)
WHERE c.id IN $ids
OPTIONAL MATCH (c)-[r:RELATED_TO]-(related)
RETURN c, collect(related) as relationships
"""
```

---

## Backup and Maintenance

**Backup Graph Database**:
```bash
docker exec synapse-neo4j neo4j-admin dump \
  --database=neo4j \
  --to=/backups/neo4j-$(date +%Y%m%d).dump
```

**Restore Graph Database**:
```bash
docker exec synapse-neo4j neo4j-admin load \
  --from=/backups/neo4j-20250930.dump \
  --database=neo4j \
  --force
```

**Graph Statistics**:
```cypher
// Node counts
MATCH (n)
RETURN labels(n)[0] AS node_type, count(n) AS count
ORDER BY count DESC;

// Relationship counts by type
MATCH ()-[r]->()
RETURN type(r) AS relationship_type, count(r) AS count
ORDER BY count DESC;

// Semantic relationship breakdown
MATCH ()-[r:RELATED_TO]->()
RETURN r.type AS semantic_type, count(r) AS count, avg(r.strength) AS avg_strength
ORDER BY count DESC;
```

---

**Document Status**: Complete v1.0
**Implementation Status**: Schema ready, queries optimized
**Performance Validated**: Pending production benchmarks
