# Cognee Integration - 15-Layer Neural Processing Pipeline

## Overview

Synapse's neural processing pipeline is a comprehensive 15-layer system that transforms raw documents into deep, interconnected knowledge graphs. The pipeline combines basic document processing (layers 1-5), advanced cognification with Cognee (layers 6-10), and deep understanding with Neo4j knowledge graphs (layers 11-15).

## Quick Start

```python
from cortex.services.cognee_integration import get_cognification_pipeline
from cortex.models.content import Document

# Initialize pipeline
pipeline = await get_cognification_pipeline()

# Process document through all layers
document = Document(title="Machine Learning", content="...")
results = await pipeline.process_document(document)

print(f"Created {results['concepts_created']} concepts")
print(f"Created {results['relationships_created']} relationships")
```

## Pipeline Architecture

### Layers 1-5: Basic Processing (neural_engine.py)

**Purpose:** Foundation document processing and storage

- **Layer 1: Ingestion** - Document intake and validation
- **Layer 2: Extraction** - Text and metadata extraction
- **Layer 3: Processing** - Normalization, tokenization, cleaning
- **Layer 4: Storage** - PostgreSQL (structured) and Qdrant (vectors)
- **Layer 5: Retrieval** - Semantic search and similarity matching

**Technologies:** PostgreSQL, Qdrant, spaCy, sentence-transformers

### Layers 6-10: Advanced Cognification (Cognee + Neo4j)

**Purpose:** Transform text into structured conceptual knowledge

- **Layer 6: Conceptualization** - Extract domain-specific concepts
- **Layer 7: Categorization** - Group concepts into logical categories
- **Layer 8: Thematization** - Identify overarching themes
- **Layer 9: Topicalization** - Define specific topics
- **Layer 10: Entityization** - Extract named entities (people, places, organizations)

**Technologies:** Cognee, OpenAI/Anthropic LLMs, Neo4j

### Layers 11-15: Deep Understanding (Cognee + Neural Pathways)

**Purpose:** Create deep semantic understanding with biological-inspired decay

- **Layer 11: Relationalization** - Map 11 relationship types between concepts
- **Layer 12: Contextualization** - Build contextual understanding
- **Layer 13: Synthesization** - Synthesize knowledge across domains
- **Layer 14: Reasoning** - Apply logical reasoning patterns
- **Layer 15: Consolidation** - Consolidate into long-term memory with decay

**Technologies:** Neo4j, Custom pathway manager, Neural decay algorithms

## 11 Relationship Types (Layer 11)

Synapse implements 11 biologically-inspired relationship types with differential decay rates:

| Type | Category | Decay Rate | Use Case | Example |
|------|----------|------------|----------|---------|
| **kind_of** | Hierarchical | 0.005/day (slow) | Taxonomy relationships | "Python" kind_of "Programming Language" |
| **part_of** | Hierarchical | 0.005/day (slow) | Compositional relationships | "Chapter" part_of "Book" |
| **precedes** | Sequential | 0.01/day (medium) | Temporal order | "Planning" precedes "Implementation" |
| **depends_on** | Dependency | 0.01/day (medium) | Prerequisites | "Advanced Math" depends_on "Basic Math" |
| **supports** | Evidential | 0.01/day (medium) | Positive evidence | "Study Results" supports "Hypothesis" |
| **contradicts** | Evidential | 0.01/day (medium) | Conflicts | "New Evidence" contradicts "Old Theory" |
| **analog_to** | Analogical | 0.02/day (fast) | Metaphors/similarities | "Brain" analog_to "Computer" |
| **exemplifies** | Analogical | 0.02/day (fast) | Examples | "Tesla Model 3" exemplifies "Electric Vehicle" |
| **implemented_by** | Implementation | 0.005/day (slow) | Code realization | "Sorting Algorithm" implemented_by "QuickSort" |
| **maps_to** | Implementation | 0.005/day (slow) | Synonyms/aliases | "ML" maps_to "Machine Learning" |
| **co_occurs_with** | Statistical | 0.03/day (very fast) | Frequent proximity | "Machine" co_occurs_with "Learning" |

**Decay Rate Rationale:**
- **Structural relationships** (kind_of, part_of, implemented_by, maps_to): Slow decay - these are fundamental and stable
- **Logical relationships** (precedes, depends_on, supports, contradicts): Medium decay - somewhat stable but context-dependent
- **Associative relationships** (analog_to, exemplifies): Fast decay - creative connections that may become less relevant
- **Statistical relationships** (co_occurs_with): Very fast decay - purely frequency-based, needs constant reinforcement

## 4 Neural Decay Mechanisms

Synapse implements biologically-inspired decay mechanisms that mirror human memory:

### 1. Temporal Decay (Time-Based Weakening)

**Biological Basis:** Memories naturally fade without reinforcement (Ebbinghaus forgetting curve)

**Implementation:**
```python
days_since_activation = (datetime.utcnow() - pathway.last_activation).days
temporal_decay = temporal_decay_factor * days_since_activation
```

**Parameters:**
- `temporal_decay_factor`: 0.1 (default)
- Applied daily to unused pathways
- Minimum strength: 0.1 (never fully deleted)

**Use Case:** Ensures outdated or irrelevant information naturally weakens over time

### 2. Usage-Based Strengthening (Hebbian Learning)

**Biological Basis:** "Neurons that fire together, wire together" - Donald Hebb

**Implementation:**
```python
if source_activation > 0.5 and target_activation > 0.5:
    strength_increase = hebbian_factor * source_activation * target_activation
    pathway.strength = min(1.0, pathway.strength + strength_increase)
```

**Parameters:**
- `hebbian_factor`: 0.1 (default)
- Triggered when both concepts activate simultaneously
- Maximum strength: 1.0

**Use Case:** Frequently accessed connections become stronger, making retrieval faster

### 3. Semantic Decay (Relevance-Based Weakening)

**Biological Basis:** Contextually irrelevant memories decay faster than relevant ones

**Implementation:**
```python
semantic_importance = context.get('semantic_importance', 0.5)
semantic_decay = semantic_decay_factor * (1.0 - semantic_importance)
```

**Parameters:**
- `semantic_decay_factor`: 0.05 (default)
- Higher semantic importance = slower decay
- Calculated from concept activation patterns

**Use Case:** Important domain concepts persist while tangential information fades

### 4. Confidence Decay (Uncertainty-Based Weakening)

**Biological Basis:** Low-confidence memories are more susceptible to interference

**Implementation:**
```python
confidence_resistance = pathway.confidence * 0.5
total_decay = (temporal + usage + semantic) * (1.0 - confidence_resistance)
```

**Parameters:**
- High confidence (0.8-1.0): Strong decay resistance
- Low confidence (0.1-0.4): Weak decay resistance
- Applied as multiplier to total decay

**Use Case:** High-quality, validated knowledge persists longer than uncertain connections

## Complete Decay Formula

```python
def calculate_decay(pathway, context):
    # 1. Temporal decay
    days_inactive = (now - pathway.last_activation).days
    temporal = 0.1 * days_inactive

    # 2. Usage-based decay (inverted - less use = more decay)
    usage_factor = max(0.1, 1.0 - (pathway.activation_count * 0.5))
    usage = 0.01 * usage_factor

    # 3. Semantic decay
    semantic_importance = context.get('semantic_importance', 0.5)
    semantic = 0.05 * (1.0 - semantic_importance)

    # 4. Confidence resistance
    confidence_resistance = pathway.confidence * 0.5

    # Combined decay
    total_decay = (temporal + usage + semantic) * (1.0 - confidence_resistance)

    return min(0.9, max(0.001, total_decay))  # Bounded: 0.001 - 0.9
```

## Performance Characteristics

**Processing Time (10-page document):**
- Layers 1-5 (Basic): ~5-8 seconds
- Layers 6-10 (Cognee): ~15-20 seconds
- Layers 11-15 (Neo4j): ~5-10 seconds
- **Total:** <30 seconds (target)

**Memory Usage:**
- Pathways: ~1 KB per pathway
- Concepts: ~0.5 KB per concept
- Relationships: ~0.2 KB per relationship
- 10,000 pathways ≈ 10 MB

**Decay Performance:**
- Consolidation cycle: 1 hour (configurable)
- Cleanup threshold: 0.1 strength
- Maximum pathways: 10,000 (auto-cleanup at capacity)

## API Reference

See [API Documentation](./api-reference.md) for detailed endpoint documentation.

## Developer Guides

- [Architecture Deep Dive](./architecture.md) - Detailed layer-by-layer explanation
- [Extending the Pipeline](./developer-guide.md) - How to add new layers and relationship types
- [Neo4j Schema Guide](./neo4j-schema.md) - Knowledge graph structure and queries
- [Performance Tuning](./performance-tuning.md) - Optimization strategies
- [Code Examples](./examples.md) - Common usage patterns

## Configuration

```python
# config/cognee_config.json
{
    "processing": {
        "start_layer": 6,
        "end_layer": 15,
        "batch_size": 100
    },
    "decay": {
        "base_decay_rate": 0.01,
        "temporal_decay_factor": 0.1,
        "semantic_decay_factor": 0.05,
        "cleanup_threshold": 0.1
    },
    "pathways": {
        "max_pathways": 10000,
        "consolidation_interval": 3600,
        "hebbian_factor": 0.1
    }
}
```

## Monitoring and Debugging

```python
# Get pipeline statistics
stats = await pipeline.knowledge_graph_service.get_stats()
print(f"Total concepts: {stats['total_concepts']}")
print(f"Total relationships: {stats['total_relationships']}")

# Get pathway manager statistics
pathway_stats = pathway_manager.get_stats()
print(f"Active pathways: {pathway_stats['total_pathways']}")
print(f"Clusters: {pathway_stats['total_clusters']}")

# Force consolidation
results = await pathway_manager.consolidate_pathways("adaptive")
print(f"Strengthened: {results['strengthened']}")
print(f"Weakened: {results['weakened']}")
print(f"Removed: {results['removed']}")
```

## Testing

```bash
# Run pipeline tests
npm test -- --testPathPattern=cognee

# Run specific layer tests
npm test -- src/cortex/services/cognee_integration/__tests__/

# Performance benchmarks
npm run test:perf -- cognee-pipeline
```

## Common Issues

**Issue:** Cognee not initializing
```python
# Solution: Check API keys in environment
import os
assert os.getenv("OPENAI_API_KEY") or os.getenv("ANTHROPIC_API_KEY")
```

**Issue:** Neo4j connection failures
```python
# Solution: Verify Neo4j is running and accessible
neo4j_uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
# Check connection with `neo4j status`
```

**Issue:** Slow processing for large documents
```python
# Solution: Use batch processing
options = {
    'start_layer': 6,
    'end_layer': 10,  # Process in stages
    'batch_size': 50
}
results = await pipeline.process_document(document, options)
```

## Related Documentation

- [Cognee Official Docs](https://docs.cognee.ai)
- [Neo4j Graph Database](https://neo4j.com/docs/)
- [Neural Processing Theory](./theory/neural-processing.md)
- [Biological Memory Systems](./theory/biological-memory.md)

## Support

- Issues: Create in Plane (SYNAP project)
- Slack: #synapse-neural-processing
- Documentation: /docs/integration/cognee/
