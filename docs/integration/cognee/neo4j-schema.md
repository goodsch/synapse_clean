# Neo4j Schema Guide - Knowledge Graph Structure

## Overview

This document provides a comprehensive guide to the Neo4j knowledge graph schema used in Synapse's 15-layer neural processing pipeline, including node types, relationship types, indexes, and query patterns.

## Node Types

### Concept

Primary node type for domain concepts, categories, themes, topics, and general knowledge.

**Labels:** `Concept`

**Properties:**
```cypher
{
    id: String (UUID),                    # Unique identifier
    name: String,                         # Concept name
    label: String,                        # Display label
    type: String,                         # DOMAIN, CATEGORY, TOPIC, ENTITY, THEME
    confidence: Float,                    # Confidence score (0-1)
    layer: Integer,                       # Processing layer (6-15)
    document_id: String (UUID),           # Source document
    created_at: DateTime,                 # Creation timestamp
    updated_at: DateTime,                 # Last update timestamp
    activation_level: Float,              # Current activation (0-1)
    metadata: Map                         # Additional metadata
}
```

**Example:**
```cypher
CREATE (c:Concept {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Machine Learning",
    label: "Machine Learning",
    type: "DOMAIN",
    confidence: 0.92,
    layer: 6,
    document_id: "doc-123",
    created_at: datetime(),
    updated_at: datetime(),
    activation_level: 0.75,
    metadata: {
        source: "cognee_conceptualization",
        extraction_method: "cognee_cognify"
    }
})
```

**Indexes and Constraints:**
```cypher
-- Unique constraint on ID
CREATE CONSTRAINT concept_id IF NOT EXISTS
FOR (c:Concept) REQUIRE c.id IS UNIQUE;

-- Index on name for fast lookups
CREATE INDEX concept_name IF NOT EXISTS
FOR (c:Concept) ON (c.name);

-- Index on type for filtering
CREATE INDEX concept_type IF NOT EXISTS
FOR (c:Concept) ON (c.type);

-- Index on document_id for document queries
CREATE INDEX concept_document IF NOT EXISTS
FOR (c:Concept) ON (c.document_id);

-- Composite index for common queries
CREATE INDEX concept_layer_type IF NOT EXISTS
FOR (c:Concept) ON (c.layer, c.type);
```

---

### Entity

Specialized node type for named entities (people, organizations, locations, dates).

**Labels:** `Entity`, `Concept`

**Additional Properties:**
```cypher
{
    entity_type: String,                  # PERSON, ORGANIZATION, LOCATION, DATE, GENERAL
    attributes: Map,                      # Entity-specific attributes
    related_topics: List<String>          # Linked topics from layer 9
}
```

**Example:**
```cypher
CREATE (e:Entity:Concept {
    id: "entity-123",
    name: "Geoffrey Hinton",
    entity_type: "PERSON",
    type: "ENTITY",
    confidence: 0.95,
    layer: 10,
    attributes: {
        role: "Computer Scientist",
        affiliation: "University of Toronto",
        field: "Deep Learning"
    },
    related_topics: ["Neural Networks", "Backpropagation"]
})
```

---

### Document

Source document node for tracking document origins.

**Labels:** `Document`

**Properties:**
```cypher
{
    id: String (UUID),
    title: String,
    content: Text,
    metadata: Map,
    created_at: DateTime,
    processed_at: DateTime,
    processing_status: String             # pending, processing, completed, failed
}
```

**Example:**
```cypher
CREATE (d:Document {
    id: "doc-123",
    title: "Introduction to Neural Networks",
    content: "...",
    metadata: {
        author: "John Doe",
        source: "academic_paper",
        page_count: 10
    },
    created_at: datetime(),
    processed_at: datetime(),
    processing_status: "completed"
})
```

**Indexes:**
```cypher
CREATE CONSTRAINT document_id IF NOT EXISTS
FOR (d:Document) REQUIRE d.id IS UNIQUE;

CREATE INDEX document_title IF NOT EXISTS
FOR (d:Document) ON (d.title);
```

---

## Relationship Types

### 1. KIND_OF (Hierarchical)

Taxonomy/is-a relationship.

**Properties:**
```cypher
{
    strength: Float,                      # Current strength (0-1)
    initial_strength: Float,              # Original strength
    confidence: Float,                    # Confidence score (0-1)
    decay_rate: Float,                    # 0.005/day (slow)
    activation_count: Integer,            # Number of activations
    created_at: DateTime,
    last_activated: DateTime,
    metadata: Map
}
```

**Example:**
```cypher
MATCH (specific:Concept {name: "Python"})
MATCH (general:Concept {name: "Programming Language"})
CREATE (specific)-[r:KIND_OF {
    strength: 0.90,
    initial_strength: 0.90,
    confidence: 0.95,
    decay_rate: 0.005,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {
        category: "taxonomy",
        direction: "specialization"
    }
}]->(general)
```

**Query Pattern:**
```cypher
-- Find all superclasses (what is X a kind of?)
MATCH (c:Concept {name: $concept_name})-[r:KIND_OF]->(parent:Concept)
RETURN parent.name, r.strength
ORDER BY r.strength DESC;

-- Find all subclasses (what are kinds of X?)
MATCH (child:Concept)-[r:KIND_OF]->(c:Concept {name: $concept_name})
RETURN child.name, r.strength
ORDER BY r.strength DESC;

-- Find full taxonomy path
MATCH path = (c:Concept {name: $concept_name})-[:KIND_OF*]->(root:Concept)
WHERE NOT (root)-[:KIND_OF]->()
RETURN [node IN nodes(path) | node.name] AS taxonomy_path;
```

---

### 2. PART_OF (Hierarchical)

Compositional/has-a relationship.

**Decay Rate:** 0.005/day (slow)
**Initial Strength:** 0.9

**Query Pattern:**
```cypher
-- Find all parts of a whole
MATCH (part:Concept)-[r:PART_OF]->(whole:Concept {name: $concept_name})
RETURN part.name, r.strength
ORDER BY r.strength DESC;

-- Find what this is part of
MATCH (c:Concept {name: $concept_name})-[r:PART_OF]->(whole:Concept)
RETURN whole.name, r.strength;

-- Find all components recursively
MATCH path = (part:Concept)-[:PART_OF*]->(c:Concept {name: $concept_name})
RETURN [node IN nodes(path) | node.name] AS component_hierarchy;
```

---

### 3. PRECEDES (Sequential)

Temporal/order relationship.

**Decay Rate:** 0.01/day (medium)
**Initial Strength:** 0.8

**Query Pattern:**
```cypher
-- Find sequence chain
MATCH path = (start:Concept)-[:PRECEDES*]->(end:Concept)
WHERE start.name = $start_name
RETURN [node IN nodes(path) | node.name] AS sequence
ORDER BY length(path);

-- Find what comes next
MATCH (c:Concept {name: $concept_name})-[r:PRECEDES]->(next:Concept)
RETURN next.name, r.strength
ORDER BY r.strength DESC;
```

---

### 4. DEPENDS_ON (Dependency)

Prerequisite/requirement relationship.

**Decay Rate:** 0.01/day (medium)
**Initial Strength:** 0.8

**Query Pattern:**
```cypher
-- Find all dependencies (transitive)
MATCH path = (c:Concept {name: $concept_name})-[:DEPENDS_ON*]->(dep:Concept)
RETURN DISTINCT dep.name, length(path) AS depth
ORDER BY depth, dep.name;

-- Find reverse dependencies (what depends on this?)
MATCH (dependent:Concept)-[:DEPENDS_ON]->(c:Concept {name: $concept_name})
RETURN dependent.name;

-- Check for circular dependencies
MATCH (c:Concept {name: $concept_name})
MATCH path = (c)-[:DEPENDS_ON*]->(c)
RETURN path;
```

---

### 5. SUPPORTS (Evidential)

Positive evidence relationship.

**Decay Rate:** 0.01/day (medium)
**Initial Strength:** 0.7

**Query Pattern:**
```cypher
-- Find all supporting evidence
MATCH (evidence:Concept)-[r:SUPPORTS]->(claim:Concept {name: $concept_name})
RETURN evidence.name, r.strength, r.confidence
ORDER BY r.strength * r.confidence DESC;

-- Find claims supported by this evidence
MATCH (evidence:Concept {name: $concept_name})-[r:SUPPORTS]->(claim:Concept)
RETURN claim.name, r.strength;

-- Calculate aggregate support score
MATCH (evidence:Concept)-[r:SUPPORTS]->(claim:Concept {name: $concept_name})
RETURN claim.name, AVG(r.strength * r.confidence) AS support_score;
```

---

### 6. CONTRADICTS (Evidential)

Negative/conflicting relationship.

**Decay Rate:** 0.01/day (medium)
**Initial Strength:** 0.7

**Query Pattern:**
```cypher
-- Find contradictions
MATCH (c1:Concept {name: $concept_name})-[r:CONTRADICTS]-(c2:Concept)
RETURN c2.name, r.strength, r.confidence;

-- Find conflicting evidence chains
MATCH (c1:Concept {name: $concept1})-[:SUPPORTS]->(claim:Concept)<-[:CONTRADICTS]-(c2:Concept {name: $concept2})
RETURN claim.name, "Conflict between " + c1.name + " and " + c2.name AS conflict;
```

---

### 7. ANALOG_TO (Analogical)

Metaphor/similarity relationship (bidirectional).

**Decay Rate:** 0.02/day (fast)
**Initial Strength:** 0.6

**Query Pattern:**
```cypher
-- Find analogies
MATCH (c:Concept {name: $concept_name})-[r:ANALOG_TO]-(analog:Concept)
RETURN analog.name, r.strength
ORDER BY r.strength DESC;

-- Find analogy chains
MATCH path = (c1:Concept {name: $concept1})-[:ANALOG_TO*1..3]-(c2:Concept {name: $concept2})
RETURN [node IN nodes(path) | node.name] AS analogy_chain
ORDER BY length(path)
LIMIT 5;
```

---

### 8. EXEMPLIFIES (Analogical)

Example/instance relationship.

**Decay Rate:** 0.02/day (fast)
**Initial Strength:** 0.6

**Query Pattern:**
```cypher
-- Find examples of a concept
MATCH (example:Concept)-[r:EXEMPLIFIES]->(concept:Concept {name: $concept_name})
RETURN example.name, r.strength
ORDER BY r.strength DESC
LIMIT 10;

-- Find what this exemplifies
MATCH (example:Concept {name: $concept_name})-[r:EXEMPLIFIES]->(concept:Concept)
RETURN concept.name, r.strength;
```

---

### 9. IMPLEMENTED_BY (Implementation)

Code/pattern implementation relationship.

**Decay Rate:** 0.005/day (slow)
**Initial Strength:** 0.8

**Query Pattern:**
```cypher
-- Find implementations
MATCH (concept:Concept {name: $concept_name})-[r:IMPLEMENTED_BY]->(impl:Concept)
RETURN impl.name, r.strength
ORDER BY r.strength DESC;

-- Find what implements this
MATCH (impl:Concept)-[r:IMPLEMENTED_BY]->(concept:Concept {name: $concept_name})
RETURN impl.name;
```

---

### 10. MAPS_TO (Implementation)

Synonym/alias relationship (bidirectional).

**Decay Rate:** 0.005/day (slow)
**Initial Strength:** 0.8

**Query Pattern:**
```cypher
-- Find synonyms
MATCH (c:Concept {name: $concept_name})-[r:MAPS_TO]-(synonym:Concept)
RETURN synonym.name, r.strength;

-- Build synonym network
MATCH path = (c:Concept {name: $concept_name})-[:MAPS_TO*]-(synonym:Concept)
WHERE c <> synonym
RETURN DISTINCT synonym.name
LIMIT 20;
```

---

### 11. CO_OCCURS_WITH (Statistical)

Frequent proximity relationship (bidirectional).

**Decay Rate:** 0.03/day (very fast)
**Initial Strength:** 0.5

**Additional Property:** `occurrence_count` (Integer)

**Query Pattern:**
```cypher
-- Find frequently co-occurring concepts
MATCH (c:Concept {name: $concept_name})-[r:CO_OCCURS_WITH]-(co:Concept)
RETURN co.name, r.occurrence_count, r.strength
ORDER BY r.occurrence_count DESC
LIMIT 20;

-- Update co-occurrence count
MATCH (c1:Concept {name: $concept1})-[r:CO_OCCURS_WITH]-(c2:Concept {name: $concept2})
SET r.occurrence_count = r.occurrence_count + 1,
    r.strength = CASE
        WHEN r.strength + 0.05 <= 1.0
        THEN r.strength + 0.05
        ELSE 1.0
    END,
    r.last_activated = datetime();
```

---

### Document Relationships

**CONTAINS:**
```cypher
-- Link document to concepts
CREATE (d:Document {id: "doc-123"})
CREATE (c:Concept {name: "ML"})
CREATE (d)-[:CONTAINS {
    extraction_layer: 6,
    confidence: 0.85
}]->(c);
```

**REFERENCES:**
```cypher
-- Cross-document references
MATCH (d1:Document {id: "doc-1"})
MATCH (d2:Document {id: "doc-2"})
CREATE (d1)-[:REFERENCES {
    reference_type: "citation",
    page: 5
}]->(d2);
```

---

## Common Query Patterns

### Pattern 1: Find Related Concepts (Multi-Hop)

```cypher
// Find concepts related to "Machine Learning" within 2 hops
MATCH path = (start:Concept {name: "Machine Learning"})-[*1..2]-(related:Concept)
WHERE start <> related
RETURN DISTINCT
    related.name AS concept,
    related.type AS type,
    length(path) AS distance,
    [rel IN relationships(path) | {
        type: type(rel),
        strength: rel.strength
    }] AS path_details
ORDER BY distance, concept
LIMIT 20;
```

### Pattern 2: Concept Hierarchy Traversal

```cypher
// Build concept hierarchy tree
MATCH path = (leaf:Concept)-[:KIND_OF*]->(root:Concept)
WHERE NOT (root)-[:KIND_OF]->()
WITH path, length(path) AS depth
ORDER BY depth DESC
LIMIT 1
RETURN [node IN nodes(path) | {
    name: node.name,
    type: node.type,
    confidence: node.confidence
}] AS hierarchy;
```

### Pattern 3: Find Knowledge Gaps

```cypher
// Find concepts with weak or missing connections
MATCH (c:Concept)
WHERE c.type = "DOMAIN"
OPTIONAL MATCH (c)-[r]-()
WITH c, COUNT(r) AS rel_count, AVG(r.strength) AS avg_strength
WHERE rel_count < 3 OR avg_strength < 0.5
RETURN c.name, rel_count, avg_strength
ORDER BY rel_count, avg_strength
LIMIT 10;
```

### Pattern 4: Pathway Decay Analysis

```cypher
// Find relationships with high decay (not activated recently)
MATCH ()-[r]->()
WHERE duration.between(datetime(r.last_activated), datetime()).days > 30
RETURN
    type(r) AS relationship_type,
    r.strength AS current_strength,
    r.initial_strength AS original_strength,
    duration.between(datetime(r.last_activated), datetime()).days AS days_inactive,
    r.activation_count AS activations
ORDER BY days_inactive DESC
LIMIT 20;
```

### Pattern 5: Cross-Document Knowledge Integration

```cypher
// Find concepts that appear in multiple documents
MATCH (d1:Document)-[:CONTAINS]->(c:Concept)<-[:CONTAINS]-(d2:Document)
WHERE d1 <> d2
WITH c, COLLECT(DISTINCT d1.title) + COLLECT(DISTINCT d2.title) AS documents
WHERE SIZE(documents) >= 2
RETURN c.name, c.type, documents, SIZE(documents) AS doc_count
ORDER BY doc_count DESC
LIMIT 20;
```

### Pattern 6: Find Contradictions

```cypher
// Detect contradictory relationships
MATCH (e1:Concept)-[:SUPPORTS]->(claim:Concept)<-[:CONTRADICTS]-(e2:Concept)
RETURN
    claim.name AS claim,
    e1.name AS supporting_evidence,
    e2.name AS contradicting_evidence,
    claim.confidence AS confidence
ORDER BY claim.confidence DESC;
```

### Pattern 7: Strongest Paths Between Concepts

```cypher
// Find strongest connection path between two concepts
MATCH path = shortestPath((c1:Concept {name: $concept1})-[*]-(c2:Concept {name: $concept2}))
WITH path, [rel IN relationships(path) | rel.strength] AS strengths
RETURN
    [node IN nodes(path) | node.name] AS concepts,
    [rel IN relationships(path) | type(rel)] AS relationships,
    REDUCE(total = 1.0, s IN strengths | total * s) AS path_strength
ORDER BY path_strength DESC
LIMIT 5;
```

### Pattern 8: Temporal Analysis

```cypher
// Analyze concept evolution over time
MATCH (c:Concept {name: $concept_name})-[r]-()
WITH c, r,
    duration.between(datetime(r.created_at), datetime()).days AS age,
    duration.between(datetime(r.last_activated), datetime()).days AS inactive_days
RETURN
    type(r) AS relationship_type,
    r.initial_strength AS initial,
    r.strength AS current,
    age AS days_old,
    inactive_days AS days_inactive,
    r.activation_count AS activations
ORDER BY age DESC;
```

---

## Maintenance Queries

### Cleanup Weak Relationships

```cypher
// Remove relationships below strength threshold
MATCH ()-[r]-()
WHERE r.strength < 0.1
DELETE r;
```

### Reindex All Nodes

```cypher
// Update activation levels based on connected relationships
MATCH (c:Concept)
OPTIONAL MATCH (c)-[r]-()
WITH c, AVG(r.strength) AS avg_strength, COUNT(r) AS rel_count
SET c.activation_level = avg_strength * (1.0 + (rel_count * 0.01));
```

### Export Graph Statistics

```cypher
// Get comprehensive graph statistics
MATCH (c:Concept)
OPTIONAL MATCH (c)-[r]-()
WITH c.type AS concept_type, COUNT(DISTINCT c) AS concept_count,
     COUNT(r) AS total_relationships, AVG(r.strength) AS avg_strength
RETURN concept_type, concept_count, total_relationships, avg_strength
ORDER BY concept_count DESC;
```

---

## Performance Optimization

### Index Strategy

```cypher
-- Create composite indexes for common query patterns
CREATE INDEX concept_type_confidence IF NOT EXISTS
FOR (c:Concept) ON (c.type, c.confidence);

CREATE INDEX concept_layer_document IF NOT EXISTS
FOR (c:Concept) ON (c.layer, c.document_id);

-- Full-text search index
CALL db.index.fulltext.createNodeIndex(
    "conceptSearch",
    ["Concept"],
    ["name", "label"]
);
```

### Query Performance Tips

1. **Use PROFILE/EXPLAIN** to analyze query performance
2. **Limit relationship depth** (use `*1..3` instead of `*`)
3. **Filter early** (use WHERE clauses close to MATCH)
4. **Use indexes** (check with `SHOW INDEXES`)
5. **Batch operations** (use UNWIND for bulk inserts)

---

## See Also

- [API Reference](./api-reference.md)
- [Architecture Guide](./architecture.md)
- [Developer Guide](./developer-guide.md)
- [Neo4j Documentation](https://neo4j.com/docs/)
