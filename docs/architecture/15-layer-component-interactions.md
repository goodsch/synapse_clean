# 15-Layer Architecture - Component Interactions

**Document Date:** 2025-10-02
**Purpose:** Visual reference for component interactions and data flow

---

## Component Dependency Graph

```
┌─────────────────────────────────────────────────────────────────┐
│                     LAYER 1-5: BASIC PROCESSING                 │
│                     Component: neural_engine.py                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐      ┌───────────┐      ┌──────────┐            │
│  │ Layer 1  │──────▶│  Layer 2  │──────▶│ Layer 3  │            │
│  │Ingestion │      │ Extraction│      │Processing│            │
│  └──────────┘      └───────────┘      └──────────┘            │
│       │                   │                   │                 │
│       │                   │                   ▼                 │
│       │                   │           ┌──────────────┐          │
│       │                   │           │ NLP Pipeline │          │
│       │                   │           │  - Entities  │          │
│       │                   │           │  - Concepts  │          │
│       │                   │           │  - Embeddings│          │
│       │                   │           └──────────────┘          │
│       │                   │                   │                 │
│       ▼                   ▼                   ▼                 │
│  ┌───────────────────────────────────────────────┐             │
│  │          Layer 4: Multi-Store Storage          │             │
│  │  ┌──────────┐  ┌────────┐  ┌──────────┐      │             │
│  │  │PostgreSQL│  │ Qdrant │  │  Neo4j   │      │             │
│  │  │Documents │  │Vectors │  │  Graph   │      │             │
│  │  └──────────┘  └────────┘  └──────────┘      │             │
│  └───────────────────────────────────────────────┘             │
│                           │                                     │
│                           ▼                                     │
│  ┌───────────────────────────────────────────────┐             │
│  │     Layer 5: Search Index Preparation          │             │
│  │   - Concept Index                              │             │
│  │   - Entity Index                               │             │
│  │   - Embedding Index                            │             │
│  └───────────────────────────────────────────────┘             │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              LAYER 6-10: ADVANCED COGNIFICATION                 │
│           Component: enhanced_cognee_processor.py               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────────────┐                                             │
│  │    Layer 6     │ cognee.search("Extract domain concepts")    │
│  │Conceptualization│─────────────────────────────────────────┐  │
│  └────────────────┘                                          │  │
│         │                                                     │  │
│         ▼                                                     │  │
│  ┌────────────────┐                                          │  │
│  │    Layer 7     │ cognee.search("Categorize concepts")     │  │
│  │Categorization  │──────────────────────────────────────────┤  │
│  └────────────────┘                                          │  │
│         │                                                     │  │
│         ▼                                                     │  │
│  ┌────────────────┐                                          │  │
│  │    Layer 8     │ cognee.search("What themes connect...")  │  │
│  │Thematization   │──────────────────────────────────────────┤  │
│  └────────────────┘                                          │  │
│         │                                                     │  │
│         ▼                                                     │  │
│  ┌────────────────┐                                          ▼  │
│  │    Layer 9     │ cognee.search("What topics covered...")  │  │
│  │Topicalization  │──────────────────────────────────────────┤  │
│  └────────────────┘                                          │  │
│         │                                                     │  │
│         ▼                                                     │  │
│  ┌────────────────┐                                          │  │
│  │    Layer 10    │ cognee.search("Extract named entities") │  │
│  │ Entityization  │──────────────────────────────────────────┘  │
│  └────────────────┘                                             │
│         │                                                        │
│         │ All concepts/categories/themes/topics/entities        │
│         ▼                                                        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              LAYER 11-15: DEEP UNDERSTANDING                    │
│    Components: cognification_pipeline.py +                     │
│                relationship_handler.py +                       │
│                pathway_manager.py                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │              Layer 11: Relationalization                │    │
│  │                                                          │    │
│  │  ┌─────────────────────────────────────────────────┐   │    │
│  │  │     11 Relationship Types → Neo4j              │   │    │
│  │  │                                                 │   │    │
│  │  │  Hierarchical:  kind_of, part_of               │   │    │
│  │  │  Sequential:    precedes                       │   │    │
│  │  │  Dependency:    depends_on                     │   │    │
│  │  │  Evidential:    supports, contradicts          │   │    │
│  │  │  Analogical:    analog_to, exemplifies         │   │    │
│  │  │  Implementation: implemented_by, maps_to        │   │    │
│  │  │  Statistical:   co_occurs_with                 │   │    │
│  │  │                                                 │   │    │
│  │  │  Each with:                                     │   │    │
│  │  │  - Base strength (0.5-0.9)                     │   │    │
│  │  │  - Decay rate (0.005-0.03/day)                 │   │    │
│  │  │  - Confidence score                            │   │    │
│  │  └─────────────────────────────────────────────────┘   │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                     │
│                           ▼                                     │
│  ┌────────────────────────────────────────────────────────┐    │
│  │         Layer 12-14: Context + Synthesis + Reasoning    │    │
│  │                                                          │    │
│  │  - Layer 12: Context assembly from relationships        │    │
│  │  - Layer 13: Cross-domain knowledge synthesis           │    │
│  │  - Layer 14: Logical reasoning and inference            │    │
│  │                                                          │    │
│  │  Status: Foundation implemented                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                           │                                     │
│                           ▼                                     │
│  ┌────────────────────────────────────────────────────────┐    │
│  │          Layer 15: Memory Consolidation                 │    │
│  │                                                          │    │
│  │  ┌──────────────────────────────────────────────────┐  │    │
│  │  │         PathwayManager Integration               │  │    │
│  │  │                                                  │  │    │
│  │  │  Decay Mechanisms:                              │  │    │
│  │  │  1. Temporal: Time-based weakening              │  │    │
│  │  │  2. Hebbian: "Fire together, wire together"     │  │    │
│  │  │  3. Semantic: Importance-based                  │  │    │
│  │  │  4. Confidence: Uncertainty handling            │  │    │
│  │  │                                                  │  │    │
│  │  │  Consolidation Patterns:                        │  │    │
│  │  │  - Hebbian (boost: 0.2, resistance: 0.15)       │  │    │
│  │  │  - Temporal (boost: 0.15, resistance: 0.1)      │  │    │
│  │  │  - Semantic (boost: 0.25, resistance: 0.2)      │  │    │
│  │  │  - Contextual (boost: 0.18, resistance: 0.12)   │  │    │
│  │  │                                                  │  │    │
│  │  │  Pathway Clustering:                            │  │    │
│  │  │  - Groups related pathways                      │  │    │
│  │  │  - Calculates cluster strength                  │  │    │
│  │  │  - Enables batch optimization                   │  │    │
│  │  └──────────────────────────────────────────────────┘  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │  Living Knowledge     │
                   │  Graph with Neural    │
                   │  Decay Mechanisms     │
                   └──────────────────────┘
```

---

## Data Flow Sequence

### **Document Processing Flow**

```
1. User uploads document
        │
        ▼
2. neural_engine.process_content()
        │
        ├──▶ Layer 1: Detect format (text/pdf/code)
        │            Calculate priority
        │            Generate content hash
        │
        ├──▶ Layer 2: Normalize text
        │            Semantic chunking (512 tokens)
        │            Overlap management (64 tokens)
        │
        ├──▶ Layer 3: Parallel chunk processing
        │            Entity extraction
        │            Concept identification
        │            Embedding generation
        │
        ├──▶ Layer 4: Store in databases
        │            PostgreSQL: Documents
        │            Qdrant: Vector embeddings
        │            Neo4j: Basic graph nodes
        │
        └──▶ Layer 5: Create search indices
                     Concept index
                     Entity index
                     Embedding index
        │
        ▼
3. cognification_pipeline.process_document()
        │
        ├──▶ enhanced_cognee_processor.process_all_layers()
        │        │
        │        ├──▶ Layer 6: Extract domain concepts
        │        ├──▶ Layer 7: Create categories
        │        ├──▶ Layer 8: Identify themes
        │        ├──▶ Layer 9: Define topics
        │        └──▶ Layer 10: Extract entities
        │
        ├──▶ _extract_all_concepts()
        │        Combine all layer outputs
        │        Categorize by type
        │
        ├──▶ _store_concepts_in_neo4j()
        │        Create Neo4j nodes
        │        Link to document
        │        Store metadata
        │
        ├──▶ _create_relationships()
        │        │
        │        └──▶ relationship_handler.create_relationship()
        │                 Calculate initial strength
        │                 Set decay rate by type
        │                 Store in Neo4j
        │
        └──▶ _configure_decay_mechanisms()
                 Apply temporal decay
                 Configure Hebbian learning
                 Set consolidation parameters
        │
        ▼
4. pathway_manager.create_pathway()
        │
        ├──▶ Index pathway
        │     - Concept-based index
        │     - Relation type index
        │     - Strength index
        │
        ├──▶ Check capacity (max 10,000)
        │     If exceeded: cleanup_weak_pathways()
        │
        └──▶ Return pathway_id
        │
        ▼
5. Background consolidation (every 3600s)
        │
        └──▶ pathway_manager.consolidate_pathways()
                 │
                 ├──▶ Calculate concept activations
                 ├──▶ Apply decay to all pathways
                 ├──▶ Hebbian strengthening
                 ├──▶ Temporal strengthening
                 ├──▶ Competitive normalization
                 ├──▶ Find pathway clusters
                 └──▶ Update consolidation patterns
```

---

## Integration Points Detail

### **Point A: NeuralEngine → CogneeProcessor**

**Location:** `cognification_pipeline.py:96-102`

```python
# Caller: CognificationPipeline.process_document()
cognee_results = await self.cognee_processor.process_all_layers(
    document,           # Document with content, metadata
    start_layer=6,      # Begin at conceptualization
    end_layer=15        # End at consolidation
)

# Returns:
{
    "document_id": str,
    "layers_processed": [6, 7, 8, 9, 10, 11],
    "layer_outputs": {
        "layer_6": {"concepts": [...], "concept_count": int},
        "layer_7": {"categories": [...], "category_count": int},
        "layer_8": {"themes": [...], "theme_count": int},
        "layer_9": {"topics": [...], "topic_count": int},
        "layer_10": {"entities": [...], "entity_count": int},
        "layer_11": {"relationships": [...], "relationship_count": int}
    },
    "processing_time": {"layer_6": 2.3, ...},
    "errors": []
}
```

**Data Contract:**
- **Input:** `Document` object (id, title, content, metadata)
- **Output:** Nested dictionary with layer results
- **Error Handling:** Errors appended to list, processing continues
- **Performance:** ~15s for 10-page document

---

### **Point B: CogneeProcessor → Neo4jHandler**

**Location:** `cognification_pipeline.py:109-120`

```python
# Step 1: Extract concepts from all layers
all_concepts = await self._extract_all_concepts(cognee_results)
# Returns: List of concept dictionaries with source_layer metadata

# Step 2: Store as Neo4j nodes
concept_nodes = await self._store_concepts_in_neo4j(
    all_concepts,
    document.id
)

# For each concept:
concept = Concept(
    label=concept_data["name"],
    concept_type=self._map_concept_type(concept_data["type"]),
    confidence=concept_data["confidence"],
    metadata={
        "source_layer": "layer_6",
        "layer_number": 6,
        "document_id": str(document_id)
    }
)
node = await knowledge_graph_service.create_concept_node(concept)

# Step 3: Create relationships
relationships = await self._create_relationships(
    cognee_results,
    concept_nodes,
    document_id
)
```

**Data Contract:**
- **Input:** Cognee layer outputs + concept nodes
- **Output:** List of Neo4j relationship objects
- **Mapping:** Cognee types → Neo4j ExtendedRelationshipType
- **Performance:** ~5s for 50 relationships

---

### **Point C: Neo4jHandler → PathwayManager**

**Location:** `relationship_handler.py:132-202` + `pathway_manager.py:228-265`

```python
# In relationship_handler.create_relationship():
initial_strength = self.strength_calculator.calculate_initial_strength(
    relationship_type,  # e.g., ExtendedRelationshipType.KIND_OF
    confidence          # 0-1 score
)
# Returns: 0.5-0.9 based on type and confidence

decay_rate = self.strength_calculator.calculate_decay_rate(
    relationship_type
)
# Returns: 0.005-0.03 based on type
#   - Hierarchical: 0.005 (slow)
#   - Sequential: 0.01 (medium)
#   - Statistical: 0.03 (fast)

# Store in Neo4j with decay metadata
CREATE (source)-[r:KIND_OF {
    strength: 0.9,
    confidence: 0.8,
    decay_rate: 0.005,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {...}
}]->(target)

# Optionally create NeuralPathway in pathway_manager
pathway_id = await pathway_manager.create_pathway(
    source_concept=source_id,
    target_concept=target_id,
    relation_type=RelationType.KIND_OF,
    strength=initial_strength,
    confidence=confidence,
    provenance=[str(document_id)]
)
```

**Data Contract:**
- **Input:** Source/target IDs, relationship type, confidence
- **Output:** Neo4j relationship + optional NeuralPathway
- **Strength Calculation:** Type-specific base * confidence
- **Decay Configuration:** Type-specific rate + metadata

---

### **Point D: Pathway Consolidation Loop**

**Location:** `pathway_manager.py:363-439`

```python
# Background task (every 3600s)
async def consolidate_pathways(
    consolidation_type: str = "adaptive"
) -> Dict[str, Any]:

    # 1. Calculate concept activations
    concept_activations = self._calculate_concept_activations()
    # Returns: {concept_id: activation_level (0-1)}

    # 2. Apply decay to all pathways
    for pathway_id, pathway in self.pathways.items():
        context = {
            'semantic_importance': concept_activations.get(
                pathway.source_concept,
                0.5
            )
        }
        new_strength = decay_manager.apply_decay(pathway, context)

        if new_strength < 0.1:
            await self._remove_pathway(pathway_id)  # Cleanup

    # 3. Hebbian strengthening
    strength_optimizer.hebbian_strengthening(
        list(self.pathways.values()),
        concept_activations
    )
    # Boost strength for co-activated pathways

    # 4. Temporal strengthening
    temporal_window = timedelta(hours=24)
    strength_optimizer.temporal_strengthening(
        list(self.pathways.values()),
        temporal_window
    )
    # Strengthen recently co-activated pathways

    # 5. Competitive normalization
    for concept_id in unique_concepts:
        strength_optimizer.competitive_normalization(
            list(self.pathways.values()),
            concept_id
        )
    # Prevent runaway strengthening

    # 6. Find pathway clusters
    clusters = await self.find_pathway_clusters(min_cluster_size=3)
    # Group related pathways for batch optimization

    return {
        'strengthened': count,
        'weakened': count,
        'removed': count,
        'clustered': len(clusters),
        'total_pathways': len(self.pathways)
    }
```

**Data Contract:**
- **Input:** Consolidation type (hebbian/temporal/semantic/adaptive)
- **Output:** Statistics dictionary
- **Side Effects:** Updates pathway strengths, removes weak pathways
- **Performance:** ~2-5s for 10,000 pathways

---

## Service Dependencies

```
NeuralEngine
    └──▶ No external dependencies (standalone)

EnhancedCogneeProcessor
    ├──▶ cognee (pip install cognee)
    └──▶ CogneeProcessor (base class)

CognificationPipeline
    ├──▶ EnhancedCogneeProcessor
    ├──▶ Neo4jRelationshipHandler
    └──▶ KnowledgeGraphService

Neo4jRelationshipHandler
    ├──▶ Neo4j driver (pip install neo4j)
    └──▶ Database: get_neo4j_driver()

PathwayManager
    ├──▶ NeuralPathway (dataclass)
    ├──▶ PathwayDecayManager
    ├──▶ PathwayStrengthOptimizer
    └──▶ ConceptNode storage

KnowledgeGraphService
    ├──▶ Neo4j driver
    └──▶ PostgreSQL (concept metadata)
```

---

## Configuration Flow

```
Environment Variables (.env)
    │
    ├──▶ NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD
    ├──▶ POSTGRESQL_URI
    ├──▶ QDRANT_URI
    └──▶ COGNEE_API_KEY
    │
    ▼
Application Config (config/settings.py)
    │
    ├──▶ neural_engine_config = {
    │        'chunk_size': 512,
    │        'chunk_overlap': 64,
    │        'embedding_model': 'text-embedding-3-small'
    │    }
    │
    ├──▶ pathway_manager_config = {
    │        'max_pathways': 10000,
    │        'consolidation_interval': 3600,
    │        'cleanup_threshold': 0.1,
    │        'decay_config': {
    │            'base_decay_rate': 0.01,
    │            'temporal_decay_factor': 0.1,
    │            'semantic_decay_factor': 0.05
    │        }
    │    }
    │
    └──▶ cognee_config = {
            'api_key': os.getenv('COGNEE_API_KEY'),
            'max_retries': 3,
            'timeout': 30
         }
    │
    ▼
Component Initialization
    │
    ├──▶ neural_engine = NeuralEngine(neural_engine_config)
    ├──▶ pathway_manager = PathwayManager(pathway_manager_config)
    ├──▶ cognee_processor = EnhancedCogneeProcessor()
    └──▶ cognification_pipeline = CognificationPipeline()
```

---

## Error Propagation

```
Document Upload Error
    │
    ▼
Layer 1-5 Processing
    │
    ├─▶ Format detection fails
    │    → Default to 'text' type
    │    → Continue processing
    │
    ├─▶ Chunking fails
    │    → Return single chunk with full content
    │    → Log warning
    │
    └─▶ NLP processing fails
         → Skip failed chunks
         → Continue with successful chunks
         → Add to context.errors[]
    │
    ▼
Layer 6-10 Cognification
    │
    ├─▶ Cognee API timeout
    │    → Retry with exponential backoff (max 3)
    │    → If all fail: return empty results
    │    → Add to cognee_results['errors']
    │
    └─▶ Layer processing fails
         → Skip layer
         → Continue with next layer
         → Mark layer as failed
    │
    ▼
Layer 11-15 Storage
    │
    ├─▶ Neo4j connection fails
    │    → Queue for retry
    │    → Return partial results
    │    → Log critical error
    │
    ├─▶ Concept creation fails
    │    → Skip concept
    │    → Continue with remaining concepts
    │    → Add to neo4j_results['errors']
    │
    └─▶ Relationship creation fails
         → Skip relationship
         → Continue with remaining relationships
         → Track failed relationships
    │
    ▼
Final Results
    {
        "status": "partial_success",
        "concepts_created": 45,
        "relationships_created": 67,
        "errors": [
            "Layer 9 processing failed: API timeout",
            "Concept 'xyz' creation failed: duplicate key"
        ]
    }
```

---

## Performance Optimization Points

### **1. Parallel Processing**
- **Location:** Layer 3 chunk processing
- **Method:** `asyncio.gather(*tasks)`
- **Benefit:** 4x speedup with 4 workers

### **2. Indexing**
- **Location:** PathwayManager
- **Structures:**
  - `concept_to_pathways` (O(1) lookup)
  - `relation_type_index` (filtered queries)
  - `strength_index` (bucketed by 0.1)
- **Benefit:** ~10x faster pathway retrieval

### **3. Batch Operations**
- **Location:** Neo4j relationship creation
- **Method:** Batch CREATE statements
- **Benefit:** ~5x faster than individual inserts

### **4. Lazy Loading**
- **Location:** Cognee layer processing
- **Strategy:** Only process required layers
- **Benefit:** Skip layers 12-15 if not needed

### **5. Caching**
- **Location:** NeuralEngine processing cache
- **Key:** Content hash
- **Benefit:** Instant results for duplicate documents

---

## Testing Strategies

### **Unit Tests**
```python
# Test individual layer processing
test_layer_1_ingestion()
test_layer_2_chunking()
test_layer_6_conceptualization()
test_relationship_strength_calculation()
test_pathway_decay_calculation()
```

### **Integration Tests**
```python
# Test layer interactions
test_layers_1_to_5_pipeline()
test_layers_6_to_10_cognee_integration()
test_neo4j_storage_and_retrieval()
test_pathway_manager_consolidation()
```

### **End-to-End Tests**
```python
# Test complete document processing
test_pdf_document_full_pipeline()
test_markdown_document_full_pipeline()
test_concurrent_document_processing()
```

---

**Last Updated:** 2025-10-02
**Maintainer:** System Architecture Team
**Next Review:** After Layer 12-15 implementation
