# Neo4j Schema Design - 11 Relationship Types with Neural Decay

## Executive Summary

Comprehensive Neo4j schema optimized for Synapse's 15-layer neural processing pipeline with:
- 11 relationship types with biologically-inspired decay rates
- PostgreSQL + Qdrant integration for hybrid storage
- Performance optimizations targeting <500ms API response times
- 4 decay mechanisms (temporal, usage-based, semantic, confidence-based)

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    SYNAPSE KNOWLEDGE GRAPH                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  PostgreSQL (Structured Data)  Neo4j (Graph)  Qdrant (Vectors)│
│  ├── Documents                 ├── Concepts    ├── Embeddings   │
│  ├── Chunks                    ├── Relations   └── Similarity   │
│  ├── Concepts                  └── Pathways         Search      │
│  └── Relationships                                              │
│                                                                 │
│  Sync Layer: Real-time bidirectional synchronization          │
│  - PostgreSQL → Neo4j (concept/relationship creation)          │
│  - Neo4j → PostgreSQL (graph analytics, strength updates)      │
│  - Qdrant → Both (vector search results enrichment)           │
└─────────────────────────────────────────────────────────────────┘
```

## 1. Node Schema

### 1.1 Concept Node

**Label**: `Concept`

**Properties**:
```cypher
CREATE CONSTRAINT concept_id_unique IF NOT EXISTS
FOR (c:Concept) REQUIRE c.id IS UNIQUE;

// Primary properties
{
  id: String (UUID),                    // Primary identifier
  name: String,                         // Display name
  normalized_name: String,              // Lowercase, normalized
  concept_type: String,                 // Enum: topic|entity|theme|term|concept

  // Hierarchical structure
  level: Integer,                       // 0=root, 1=topic, 2=theme, 3=concept, 4=term
  path: String,                         // Materialized path: /1/5/12/

  // Semantic metadata
  description: String,                  // Concept description
  definition: String,                   // Formal definition

  // Neural pathway metadata
  importance_score: Float (0.0-1.0),   // Neural importance
  confidence_score: Float (0.0-1.0),   // Confidence in concept
  activation_level: Float (0.0-1.0),   // Current activation

  // Statistics
  mention_count: Integer,               // Total mentions across corpus
  document_count: Integer,              // Documents containing concept
  relationship_count: Integer,          // Total relationships

  // Decay metadata
  decay_type: String,                   // temporal|usage_based|semantic|confidence_based
  decay_rate: Float,                    // Daily decay rate (0.0-1.0)
  last_activated: DateTime,             // Last access timestamp

  // Timestamps
  created_at: DateTime,
  updated_at: DateTime,

  // Qdrant integration
  embedding_id: String,                 // Reference to Qdrant vector
  embedding_model: String               // Model used for embedding
}
```

**Indexes**:
```cypher
// Primary lookup indexes
CREATE INDEX concept_name_idx IF NOT EXISTS FOR (c:Concept) ON (c.name);
CREATE INDEX concept_normalized_idx IF NOT EXISTS FOR (c:Concept) ON (c.normalized_name);
CREATE INDEX concept_type_idx IF NOT EXISTS FOR (c:Concept) ON (c.concept_type);

// Hierarchical indexes
CREATE INDEX concept_level_idx IF NOT EXISTS FOR (c:Concept) ON (c.level);
CREATE INDEX concept_path_idx IF NOT EXISTS FOR (c:Concept) ON (c.path);

// Performance indexes
CREATE INDEX concept_importance_idx IF NOT EXISTS FOR (c:Concept) ON (c.importance_score);
CREATE INDEX concept_activation_idx IF NOT EXISTS FOR (c:Concept) ON (c.activation_level);
CREATE INDEX concept_last_activated_idx IF NOT EXISTS FOR (c:Concept) ON (c.last_activated);

// Full-text search
CREATE FULLTEXT INDEX concept_search_idx IF NOT EXISTS
FOR (c:Concept) ON EACH [c.name, c.description];
```

### 1.2 Document Node

**Label**: `Document`

**Properties**:
```cypher
{
  id: String (UUID),
  title: String,
  source_type: String,                  // text|pdf|epub|html|markdown|url|youtube
  source_uri: String,

  // Processing metadata
  processed: Boolean,
  chunk_count: Integer,

  // Neural pathway
  current_strength: Float (0.0-1.0),
  decay_rate: Float,
  last_accessed: DateTime,
  access_count: Integer,

  // Timestamps
  created_at: DateTime,
  updated_at: DateTime,

  // PostgreSQL sync
  postgres_id: String (UUID)            // Reference to PostgreSQL documents table
}
```

### 1.3 Chunk Node

**Label**: `Chunk`

**Properties**:
```cypher
{
  id: String (UUID),
  chunk_index: Integer,
  token_count: Integer,
  start_char: Integer,
  end_char: Integer,

  // Neural activation
  activation_level: Float (0.0-1.0),
  relevance_score: Float (0.0-1.0),

  // Qdrant integration
  embedding_id: String,                 // Reference to Qdrant vector

  // Timestamps
  created_at: DateTime,

  // PostgreSQL sync
  postgres_id: String (UUID)
}
```

## 2. Relationship Schema - 11 Types

### 2.1 Hierarchical Relationships (Slow Decay: 0.005/day)

#### KIND_OF (Taxonomy/Is-A)
```cypher
CREATE CONSTRAINT kind_of_unique IF NOT EXISTS
FOR ()-[r:KIND_OF]-() REQUIRE r.id IS UNIQUE;

(specific:Concept)-[:KIND_OF {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.9, weighted by confidence
  confidence: Float (0.0-1.0),          // Extraction confidence
  decay_rate: Float,                    // 0.005 (slow decay)
  activation_count: Integer,

  // Context
  evidence_count: Integer,              // Number of observations
  source_chunk_ids: [String],           // Evidence chunks

  // Metadata
  category: String,                     // "hierarchical"
  direction: String,                    // "specialization"
  bidirectional: Boolean,               // false

  // Decay tracking
  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  // PostgreSQL sync
  postgres_id: String (UUID)
}]->(general:Concept)

// Example: "Python" KIND_OF "Programming Language"
// Example: "Machine Learning" KIND_OF "Artificial Intelligence"
```

#### PART_OF (Compositional/Has-A)
```cypher
(part:Concept)-[:PART_OF {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.9
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.005 (slow decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],

  category: String,                     // "hierarchical"
  direction: String,                    // "aggregation"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(whole:Concept)

// Example: "Chapter" PART_OF "Book"
// Example: "Neuron" PART_OF "Neural Network"
```

### 2.2 Sequential Relationships (Medium Decay: 0.01/day)

#### PRECEDES (Temporal/Order)
```cypher
(earlier:Concept)-[:PRECEDES {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.8
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.01 (medium decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  temporal_gap: Integer,                // Time units between events (if applicable)

  category: String,                     // "sequential"
  direction: String,                    // "sequence"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(later:Concept)

// Example: "Planning" PRECEDES "Implementation"
// Example: "Data Collection" PRECEDES "Data Analysis"
```

### 2.3 Dependency Relationships (Medium Decay: 0.01/day)

#### DEPENDS_ON (Prerequisite/Requirement)
```cypher
(dependent:Concept)-[:DEPENDS_ON {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.8
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.01 (medium decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  dependency_type: String,              // "hard"|"soft"|"optional"

  category: String,                     // "dependency"
  direction: String,                    // "requirement"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(dependency:Concept)

// Example: "Advanced Math" DEPENDS_ON "Basic Math"
// Example: "Deep Learning" DEPENDS_ON "Linear Algebra"
```

### 2.4 Evidential Relationships (Medium Decay: 0.01/day)

#### SUPPORTS (Positive Evidence)
```cypher
(evidence:Concept)-[:SUPPORTS {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.7
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.01 (medium decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  support_strength: String,             // "strong"|"moderate"|"weak"

  category: String,                     // "evidential"
  polarity: String,                     // "positive"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(claim:Concept)

// Example: "Study Results" SUPPORTS "Hypothesis"
// Example: "Performance Metrics" SUPPORTS "Algorithm Effectiveness"
```

#### CONTRADICTS (Negative/Conflicting)
```cypher
(conflicting:Concept)-[:CONTRADICTS {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.7
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.01 (medium decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  contradiction_type: String,           // "direct"|"partial"|"contextual"

  category: String,                     // "evidential"
  polarity: String,                     // "negative"
  bidirectional: Boolean,               // true (conflicts are mutual)

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(original:Concept)

// Example: "New Evidence" CONTRADICTS "Old Theory"
// Example: "Alternative Method" CONTRADICTS "Traditional Approach"
```

### 2.5 Analogical Relationships (Fast Decay: 0.02/day)

#### ANALOG_TO (Metaphor/Similarity)
```cypher
(source:Concept)-[:ANALOG_TO {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.6
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.02 (fast decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  similarity_type: String,              // "structural"|"functional"|"metaphorical"
  similarity_score: Float (0.0-1.0),    // Computed similarity

  category: String,                     // "analogical"
  bidirectional: Boolean,               // true

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(target:Concept)

// Example: "Brain" ANALOG_TO "Computer"
// Example: "Neural Network" ANALOG_TO "Biological Neural System"
```

#### EXEMPLIFIES (Example/Instance)
```cypher
(example:Concept)-[:EXEMPLIFIES {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.6
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.02 (fast decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  typicality: Float (0.0-1.0),          // How typical this example is

  category: String,                     // "analogical"
  direction: String,                    // "instantiation"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(concept:Concept)

// Example: "Tesla Model 3" EXEMPLIFIES "Electric Vehicle"
// Example: "GPT-4" EXEMPLIFIES "Large Language Model"
```

### 2.6 Implementation Relationships (Slow Decay: 0.005/day)

#### IMPLEMENTED_BY (Code/Pattern Implementation)
```cypher
(concept:Concept)-[:IMPLEMENTED_BY {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.8
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.005 (slow decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  implementation_type: String,          // "code"|"algorithm"|"pattern"|"design"

  category: String,                     // "implementation"
  direction: String,                    // "realization"
  bidirectional: Boolean,               // false

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(implementation:Concept)

// Example: "Sorting Algorithm" IMPLEMENTED_BY "QuickSort Function"
// Example: "Authentication" IMPLEMENTED_BY "JWT Middleware"
```

#### MAPS_TO (Synonym/Alias)
```cypher
(term:Concept)-[:MAPS_TO {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.8
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.005 (slow decay)
  activation_count: Integer,

  evidence_count: Integer,
  source_chunk_ids: [String],
  mapping_type: String,                 // "synonym"|"abbreviation"|"translation"|"alias"

  category: String,                     // "implementation"
  bidirectional: Boolean,               // true

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(synonym:Concept)

// Example: "ML" MAPS_TO "Machine Learning"
// Example: "AI" MAPS_TO "Artificial Intelligence"
```

### 2.7 Statistical Relationships (Very Fast Decay: 0.03/day)

#### CO_OCCURS_WITH (Frequent Proximity)
```cypher
(concept1:Concept)-[:CO_OCCURS_WITH {
  id: String (UUID),
  strength: Float (0.0-1.0),            // Base: 0.5, increases with frequency
  confidence: Float (0.0-1.0),
  decay_rate: Float,                    // 0.03 (very fast decay)
  activation_count: Integer,

  // Statistical metadata
  occurrence_count: Integer,            // Number of co-occurrences
  proximity_window: Integer,            // Token distance threshold
  pmi_score: Float,                     // Pointwise Mutual Information
  chi_square: Float,                    // Statistical significance

  evidence_count: Integer,
  source_chunk_ids: [String],

  category: String,                     // "statistical"
  bidirectional: Boolean,               // true

  created_at: DateTime,
  last_activated: DateTime,
  last_decay_applied: DateTime,

  postgres_id: String (UUID)
}]->(concept2:Concept)

// Example: "Machine" CO_OCCURS_WITH "Learning"
// Example: "Neural" CO_OCCURS_WITH "Network"
```

## 3. Performance Indexes

### 3.1 Relationship Type Indexes
```cypher
// Create index for each relationship type
CREATE INDEX kind_of_strength_idx IF NOT EXISTS FOR ()-[r:KIND_OF]-() ON (r.strength);
CREATE INDEX part_of_strength_idx IF NOT EXISTS FOR ()-[r:PART_OF]-() ON (r.strength);
CREATE INDEX precedes_strength_idx IF NOT EXISTS FOR ()-[r:PRECEDES]-() ON (r.strength);
CREATE INDEX depends_on_strength_idx IF NOT EXISTS FOR ()-[r:DEPENDS_ON]-() ON (r.strength);
CREATE INDEX supports_strength_idx IF NOT EXISTS FOR ()-[r:SUPPORTS]-() ON (r.strength);
CREATE INDEX contradicts_strength_idx IF NOT EXISTS FOR ()-[r:CONTRADICTS]-() ON (r.strength);
CREATE INDEX analog_to_strength_idx IF NOT EXISTS FOR ()-[r:ANALOG_TO]-() ON (r.strength);
CREATE INDEX exemplifies_strength_idx IF NOT EXISTS FOR ()-[r:EXEMPLIFIES]-() ON (r.strength);
CREATE INDEX implemented_by_strength_idx IF NOT EXISTS FOR ()-[r:IMPLEMENTED_BY]-() ON (r.strength);
CREATE INDEX maps_to_strength_idx IF NOT EXISTS FOR ()-[r:MAPS_TO]-() ON (r.strength);
CREATE INDEX co_occurs_with_strength_idx IF NOT EXISTS FOR ()-[r:CO_OCCURS_WITH]-() ON (r.strength);

// Decay management indexes
CREATE INDEX rel_last_activated_idx IF NOT EXISTS FOR ()-[r]-() ON (r.last_activated);
CREATE INDEX rel_decay_rate_idx IF NOT EXISTS FOR ()-[r]-() ON (r.decay_rate);
```

### 3.2 Composite Indexes for Common Queries
```cypher
// Most common: Get strong relationships of specific type
CREATE INDEX strong_kind_of_idx IF NOT EXISTS
FOR ()-[r:KIND_OF]-() ON (r.strength, r.confidence);

CREATE INDEX strong_depends_on_idx IF NOT EXISTS
FOR ()-[r:DEPENDS_ON]-() ON (r.strength, r.confidence);

// Temporal queries (relationships needing decay)
CREATE INDEX decay_needed_idx IF NOT EXISTS
FOR ()-[r]-() ON (r.last_activated, r.decay_rate);
```

## 4. PostgreSQL + Qdrant Integration

### 4.1 Synchronization Strategy

**Hybrid Storage Pattern**:
```
PostgreSQL → Neo4j:
  - Concept creation (concepts table → Concept nodes)
  - Relationship creation (relationships table → relationship edges)
  - Triggers on INSERT/UPDATE propagate changes

Neo4j → PostgreSQL:
  - Graph analytics results (centrality, communities)
  - Strength updates from neural decay
  - Batch sync every 5 minutes

Qdrant → Both:
  - Vector similarity results enhance graph queries
  - Embedding IDs stored in both systems
  - Real-time vector search integration
```

### 4.2 PostgreSQL Triggers for Neo4j Sync

**File**: `src/database/triggers/neo4j_sync_triggers.sql`

```sql
-- Function to sync concept creation to Neo4j
CREATE OR REPLACE FUNCTION sync_concept_to_neo4j()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert into Neo4j sync queue
    INSERT INTO neo4j_sync_queue (
        operation,
        entity_type,
        entity_id,
        data,
        created_at
    ) VALUES (
        'CREATE_CONCEPT',
        'concept',
        NEW.id,
        jsonb_build_object(
            'id', NEW.id::text,
            'name', NEW.name,
            'normalized_name', NEW.normalized_name,
            'concept_type', NEW.concept_type,
            'level', NEW.level,
            'path', NEW.path,
            'importance_score', NEW.importance_score,
            'confidence_score', NEW.confidence_score
        ),
        NOW()
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER concept_to_neo4j_trigger
AFTER INSERT ON concepts
FOR EACH ROW
EXECUTE FUNCTION sync_concept_to_neo4j();

-- Function to sync relationship creation to Neo4j
CREATE OR REPLACE FUNCTION sync_relationship_to_neo4j()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO neo4j_sync_queue (
        operation,
        entity_type,
        entity_id,
        data,
        created_at
    ) VALUES (
        'CREATE_RELATIONSHIP',
        'relationship',
        NEW.id,
        jsonb_build_object(
            'id', NEW.id::text,
            'source_concept_id', NEW.source_concept_id::text,
            'target_concept_id', NEW.target_concept_id::text,
            'relationship_type', NEW.relationship_type,
            'strength', NEW.strength,
            'confidence', NEW.confidence,
            'decay_rate', NEW.decay_rate
        ),
        NOW()
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER relationship_to_neo4j_trigger
AFTER INSERT ON relationships
FOR EACH ROW
EXECUTE FUNCTION sync_relationship_to_neo4j();

-- Sync queue table
CREATE TABLE IF NOT EXISTS neo4j_sync_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error TEXT,
    retry_count INTEGER DEFAULT 0
);

CREATE INDEX idx_sync_queue_unprocessed
ON neo4j_sync_queue(created_at)
WHERE processed_at IS NULL;
```

### 4.3 Qdrant Integration

**Vector Collection Schema**:
```python
# Collection: synapse_concepts
{
    "vectors": {
        "size": 1536,           # OpenAI ada-002 dimensions
        "distance": "Cosine"
    },
    "payload_schema": {
        "concept_id": "keyword",       # PostgreSQL/Neo4j concept ID
        "name": "text",
        "concept_type": "keyword",
        "level": "integer",
        "created_at": "datetime"
    }
}

# Collection: synapse_chunks
{
    "vectors": {
        "size": 1536,
        "distance": "Cosine"
    },
    "payload_schema": {
        "chunk_id": "keyword",         # PostgreSQL/Neo4j chunk ID
        "document_id": "keyword",
        "chunk_index": "integer",
        "created_at": "datetime"
    }
}
```

**Hybrid Search Query Pattern**:
```python
async def hybrid_concept_search(
    query_text: str,
    limit: int = 20,
    min_similarity: float = 0.7,
    min_graph_strength: float = 0.5
):
    """
    Combines Qdrant vector similarity with Neo4j graph traversal.
    Performance target: <500ms
    """
    # 1. Vector search in Qdrant (~100ms)
    embedding = await get_embedding(query_text)
    vector_results = await qdrant_client.search(
        collection_name="synapse_concepts",
        query_vector=embedding,
        limit=limit * 2,  # Over-fetch for graph filtering
        score_threshold=min_similarity
    )

    # 2. Extract concept IDs
    concept_ids = [r.payload["concept_id"] for r in vector_results]

    # 3. Graph enrichment in Neo4j (~200ms)
    query = """
    UNWIND $concept_ids AS cid
    MATCH (c:Concept {id: cid})
    OPTIONAL MATCH (c)-[r]-(related:Concept)
    WHERE r.strength >= $min_strength
    RETURN c, collect({
        rel: r,
        node: related
    }) AS relationships
    LIMIT $limit
    """

    graph_results = await neo4j_session.run(
        query,
        concept_ids=concept_ids,
        min_strength=min_graph_strength,
        limit=limit
    )

    # 4. Merge results (~50ms)
    return merge_vector_and_graph_results(vector_results, graph_results)
```

## 5. Neural Decay Implementation

### 5.1 Decay Calculation Functions

**File**: `src/cortex/services/neo4j_handlers/decay_manager.py`

```python
from datetime import datetime, timedelta
from typing import List, Dict, Any

class DecayManager:
    """Manages neural decay for all relationship types"""

    # Decay rates by relationship type (per day)
    DECAY_RATES = {
        "KIND_OF": 0.005,         # Slow decay
        "PART_OF": 0.005,
        "PRECEDES": 0.01,         # Medium decay
        "DEPENDS_ON": 0.01,
        "SUPPORTS": 0.01,
        "CONTRADICTS": 0.01,
        "ANALOG_TO": 0.02,        # Fast decay
        "EXEMPLIFIES": 0.02,
        "IMPLEMENTED_BY": 0.005,  # Slow decay
        "MAPS_TO": 0.005,
        "CO_OCCURS_WITH": 0.03,   # Very fast decay
    }

    async def apply_temporal_decay_batch(
        self,
        batch_size: int = 1000
    ) -> Dict[str, int]:
        """
        Apply temporal decay to all relationships in batches.
        Performance target: <2s for 10k relationships
        """
        query = """
        MATCH ()-[r]->()
        WHERE r.last_activated < datetime() - duration('P1D')  // Older than 1 day
        WITH r,
             type(r) AS rel_type,
             duration.between(datetime(r.last_activated), datetime()).days AS days_inactive
        WHERE days_inactive > 0

        // Calculate decay
        WITH r, rel_type, days_inactive,
             CASE type(r)
                WHEN 'KIND_OF' THEN 0.005
                WHEN 'PART_OF' THEN 0.005
                WHEN 'PRECEDES' THEN 0.01
                WHEN 'DEPENDS_ON' THEN 0.01
                WHEN 'SUPPORTS' THEN 0.01
                WHEN 'CONTRADICTS' THEN 0.01
                WHEN 'ANALOG_TO' THEN 0.02
                WHEN 'EXEMPLIFIES' THEN 0.02
                WHEN 'IMPLEMENTED_BY' THEN 0.005
                WHEN 'MAPS_TO' THEN 0.005
                WHEN 'CO_OCCURS_WITH' THEN 0.03
                ELSE 0.01
             END AS decay_rate

        // Apply decay (minimum strength: 0.1)
        SET r.strength = CASE
            WHEN r.strength - (decay_rate * days_inactive) > 0.1
            THEN r.strength - (decay_rate * days_inactive)
            ELSE 0.1
        END,
        r.last_decay_applied = datetime()

        RETURN type(r) AS relationship_type, count(r) AS updated_count
        """

        async with self.driver.session() as session:
            result = await session.run(query)
            decay_stats = {}
            async for record in result:
                decay_stats[record["relationship_type"]] = record["updated_count"]

            return decay_stats

    async def strengthen_on_access(
        self,
        relationship_id: str,
        boost: float = 0.1
    ) -> float:
        """
        Hebbian learning: strengthen pathway when accessed.
        Performance target: <50ms
        """
        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $rel_id

        // Apply strength boost (max: 1.0)
        SET r.strength = CASE
            WHEN r.strength + $boost <= 1.0
            THEN r.strength + $boost
            ELSE 1.0
        END,
        r.activation_count = r.activation_count + 1,
        r.last_activated = datetime()

        RETURN r.strength AS new_strength, type(r) AS rel_type
        """

        async with self.driver.session() as session:
            result = await session.run(query, rel_id=relationship_id, boost=boost)
            record = await result.single()

            if record:
                logger.info(
                    f"Strengthened {record['rel_type']}: "
                    f"new_strength={record['new_strength']:.3f}"
                )
                return record["new_strength"]

            return 0.0
```

### 5.2 Scheduled Decay Job

**File**: `src/cortex/jobs/neural_decay_job.py`

```python
import asyncio
from datetime import datetime
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from services.neo4j_handlers.decay_manager import DecayManager

class NeuralDecayJob:
    """Background job for applying neural decay"""

    def __init__(self):
        self.decay_manager = DecayManager()
        self.scheduler = AsyncIOScheduler()

    async def run_decay_cycle(self):
        """
        Run decay cycle on all relationships.
        Scheduled: Every 6 hours
        """
        start = datetime.now()
        logger.info("Starting neural decay cycle")

        try:
            # Apply temporal decay in batches
            stats = await self.decay_manager.apply_temporal_decay_batch(
                batch_size=1000
            )

            # Log statistics
            total_updated = sum(stats.values())
            duration = (datetime.now() - start).total_seconds()

            logger.info(
                f"Decay cycle complete: {total_updated} relationships updated "
                f"in {duration:.2f}s\n"
                f"Breakdown: {stats}"
            )

            # Store metrics
            await self._store_decay_metrics(stats, duration)

        except Exception as e:
            logger.error(f"Decay cycle failed: {e}")

    async def start(self):
        """Start scheduled decay job"""
        # Run every 6 hours
        self.scheduler.add_job(
            self.run_decay_cycle,
            'interval',
            hours=6,
            id='neural_decay_job'
        )

        self.scheduler.start()
        logger.info("Neural decay job started (6-hour interval)")
```

## 6. Query Optimization Examples

### 6.1 High-Performance Queries

**Get Concept with Strong Relationships** (<200ms target):
```cypher
// Optimized with index hints
MATCH (c:Concept {id: $concept_id})
OPTIONAL MATCH (c)-[r]-(related:Concept)
WHERE r.strength >= 0.5
WITH c, r, related
ORDER BY r.strength DESC
LIMIT 20
RETURN c, collect({
    relationship: r,
    concept: related,
    type: type(r),
    strength: r.strength
}) AS relationships
```

**Find Shortest Path with Minimum Strength** (<500ms target):
```cypher
// Use only strong relationships for path finding
MATCH (start:Concept {id: $start_id}), (end:Concept {id: $end_id})
MATCH path = shortestPath((start)-[r*..5]-(end))
WHERE ALL(rel IN relationships(path) WHERE rel.strength >= 0.6)
RETURN path,
       [rel IN relationships(path) | {
           type: type(rel),
           strength: rel.strength
       }] AS relationship_details,
       length(path) AS path_length
ORDER BY path_length ASC
LIMIT 5
```

**Get Hierarchical Subgraph** (<300ms target):
```cypher
// Optimized hierarchical traversal using path index
MATCH (root:Concept {path: $root_path})
MATCH (descendant:Concept)
WHERE descendant.path STARTS WITH root.path
  AND descendant.level <= root.level + 2  // Limit depth
WITH descendant
MATCH (descendant)-[r:KIND_OF|PART_OF]->(parent:Concept)
WHERE r.strength >= 0.5
RETURN descendant, r, parent
ORDER BY descendant.level, descendant.name
LIMIT 100
```

**Statistical Co-occurrence Analysis** (<400ms target):
```cypher
// Find strongly co-occurring concepts
MATCH (c:Concept {id: $concept_id})-[r:CO_OCCURS_WITH]-(related:Concept)
WHERE r.occurrence_count >= 5
  AND r.strength >= 0.4
WITH related, r
ORDER BY r.occurrence_count DESC, r.pmi_score DESC
LIMIT 20
RETURN related.name AS concept,
       r.occurrence_count AS occurrences,
       r.pmi_score AS pmi,
       r.strength AS strength
```

### 6.2 Batch Operations

**Bulk Relationship Creation** (<2s for 1000 relationships):
```cypher
UNWIND $relationships AS rel
MATCH (source:Concept {id: rel.source_id})
MATCH (target:Concept {id: rel.target_id})
CALL {
    WITH source, target, rel
    CALL apoc.merge.relationship(
        source,
        rel.type,
        {id: rel.id},
        {
            strength: rel.strength,
            confidence: rel.confidence,
            decay_rate: rel.decay_rate,
            activation_count: 0,
            created_at: datetime(),
            last_activated: datetime(),
            category: rel.category
        },
        target
    ) YIELD rel AS r
    RETURN r
} IN TRANSACTIONS OF 100 ROWS
RETURN count(*) AS relationships_created
```

## 7. Monitoring and Metrics

### 7.1 Performance Metrics to Track

```python
# Key performance indicators
PERFORMANCE_TARGETS = {
    "concept_lookup": 50,           # ms
    "relationship_query": 200,      # ms
    "graph_traversal": 500,         # ms
    "decay_cycle_10k": 2000,       # ms
    "bulk_create_1k": 2000,        # ms
    "hybrid_search": 500,           # ms
}

# Query complexity metrics
COMPLEXITY_LIMITS = {
    "max_traversal_depth": 5,
    "max_results_per_query": 1000,
    "max_concurrent_connections": 50,
}
```

### 7.2 Health Check Query

```cypher
// Comprehensive health check
CALL {
    MATCH (c:Concept)
    RETURN count(c) AS concept_count
}
CALL {
    MATCH ()-[r]->()
    RETURN count(r) AS relationship_count
}
CALL {
    MATCH ()-[r]->()
    RETURN avg(r.strength) AS avg_strength
}
CALL {
    MATCH ()-[r]->()
    WHERE r.strength < 0.3
    RETURN count(r) AS weak_relationships
}
RETURN {
    concepts: concept_count,
    relationships: relationship_count,
    avg_relationship_strength: round(avg_strength * 100) / 100,
    weak_relationships: weak_relationships,
    health_status: CASE
        WHEN avg_strength > 0.6 THEN 'healthy'
        WHEN avg_strength > 0.4 THEN 'degrading'
        ELSE 'critical'
    END
} AS health_metrics
```

## 8. Migration Guide

### 8.1 From Current Schema to Optimized Schema

**Step 1**: Backup existing data
```bash
# Export Neo4j data
neo4j-admin database dump neo4j --to=/backups/neo4j-pre-migration.dump

# Export PostgreSQL
pg_dump synapse > /backups/postgres-pre-migration.sql
```

**Step 2**: Apply schema updates
```cypher
// Add new properties to existing relationships
MATCH ()-[r]->()
WHERE NOT EXISTS(r.decay_rate)
SET r.decay_rate = CASE type(r)
    WHEN 'KIND_OF' THEN 0.005
    WHEN 'PART_OF' THEN 0.005
    // ... (all relationship types)
    ELSE 0.01
END,
r.last_decay_applied = datetime(),
r.category = // ... (set based on type)
```

**Step 3**: Create new indexes
```cypher
// Run all CREATE INDEX commands from Section 3
```

**Step 4**: Initialize sync queue
```sql
-- Run sync trigger creation from Section 4.2
```

**Step 5**: Validate migration
```cypher
// Verify all relationships have decay_rate
MATCH ()-[r]->()
WHERE r.decay_rate IS NULL
RETURN count(r) AS missing_decay_rate
// Should return 0
```

## 9. Best Practices

### 9.1 Relationship Type Selection Guide

| Use Case | Recommended Type | Decay Rate | Rationale |
|----------|-----------------|------------|-----------|
| Taxonomies (is-a) | KIND_OF | 0.005 | Structural, stable |
| Compositions (has-a) | PART_OF | 0.005 | Structural, stable |
| Workflows | PRECEDES | 0.01 | Logical, semi-stable |
| Dependencies | DEPENDS_ON | 0.01 | Logical, semi-stable |
| Evidence | SUPPORTS/CONTRADICTS | 0.01 | Context-dependent |
| Metaphors | ANALOG_TO | 0.02 | Associative, volatile |
| Examples | EXEMPLIFIES | 0.02 | Associative, volatile |
| Code mappings | IMPLEMENTED_BY | 0.005 | Direct, stable |
| Synonyms | MAPS_TO | 0.005 | Direct, stable |
| Word proximity | CO_OCCURS_WITH | 0.03 | Statistical, very volatile |

### 9.2 Query Optimization Checklist

- [ ] Use PROFILE to analyze query performance
- [ ] Ensure all filtered properties have indexes
- [ ] Limit traversal depth (max 5 hops)
- [ ] Use LIMIT clauses on all queries
- [ ] Leverage APOC procedures for complex operations
- [ ] Batch operations for bulk updates (100-1000 records)
- [ ] Use query parameters to enable query plan caching
- [ ] Monitor query execution time (<500ms target)

### 9.3 Decay Management Guidelines

- [ ] Run decay job every 6 hours (or daily for lower load)
- [ ] Monitor average relationship strength (target: >0.6)
- [ ] Prune relationships with strength <0.2 monthly
- [ ] Strengthen frequently accessed relationships (Hebbian learning)
- [ ] Log decay statistics for analysis
- [ ] Alert on rapid strength degradation

## 10. Next Steps

1. **Implementation Priority**:
   - [ ] Apply relationship schema updates (all 11 types)
   - [ ] Create performance indexes
   - [ ] Implement decay manager
   - [ ] Set up PostgreSQL sync triggers
   - [ ] Configure Qdrant collections
   - [ ] Deploy scheduled decay job
   - [ ] Add monitoring dashboards

2. **Performance Validation**:
   - [ ] Run query benchmarks (<500ms target)
   - [ ] Load test with 10k+ concepts
   - [ ] Validate decay cycle performance
   - [ ] Test hybrid search latency
   - [ ] Monitor resource usage

3. **Documentation**:
   - [ ] API documentation for relationship types
   - [ ] Query cookbook for common patterns
   - [ ] Monitoring and alerting guide
   - [ ] Migration runbook

---

**Version**: 1.0
**Last Updated**: 2025-10-02
**Author**: Synapse Neural Processing System
**Performance Target**: <500ms API responses, <2s decay cycles
