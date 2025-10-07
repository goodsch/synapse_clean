# API Reference - 15-Layer Pipeline

## Overview

This document provides comprehensive API documentation for Synapse's neural processing pipeline, including all endpoints, classes, methods, and configuration options.

## Core Classes

### CognificationPipeline

Main pipeline orchestrator for processing documents through all 15 layers.

```python
from cortex.services.cognee_integration import CognificationPipeline

class CognificationPipeline:
    """Complete cognification pipeline integrating Cognee and Neo4j."""

    async def initialize() -> None
    async def process_document(
        document: Document,
        options: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]
```

#### Methods

**`initialize()`**

Initialize all pipeline services (Cognee, Neo4j, pathway manager).

- **Returns:** None
- **Raises:** `ConnectionError` if services unavailable

```python
pipeline = CognificationPipeline()
await pipeline.initialize()
```

**`process_document(document, options=None)`**

Process document through specified layers.

- **Parameters:**
  - `document` (Document): Document to process
  - `options` (Dict, optional): Processing options
    - `start_layer` (int): Starting layer number (default: 6)
    - `end_layer` (int): Ending layer number (default: 15)
    - `batch_size` (int): Batch processing size (default: 100)

- **Returns:** Dict with keys:
  - `document_id` (str): Document UUID
  - `processing_start` (str): ISO timestamp
  - `processing_end` (str): ISO timestamp
  - `cognee_results` (Dict): Cognee layer outputs
  - `neo4j_results` (Dict): Neo4j storage results
  - `concepts_created` (int): Number of concepts created
  - `relationships_created` (int): Number of relationships created
  - `errors` (List[str]): Processing errors

```python
document = Document(title="Neural Networks", content="...")
results = await pipeline.process_document(
    document,
    options={'start_layer': 6, 'end_layer': 11}
)
```

---

### EnhancedCogneeProcessor

Handles layers 6-10 (advanced cognification).

```python
from cortex.services.cognee_integration import EnhancedCogneeProcessor

class EnhancedCogneeProcessor(CogneeProcessor):
    """Enhanced Cognee processor with full 15-layer pipeline support."""

    async def process_all_layers(
        document: Document,
        start_layer: int = 6,
        end_layer: int = 15
    ) -> Dict[str, Any]
```

#### Methods

**`process_all_layers(document, start_layer=6, end_layer=15)`**

Process document through Cognee layers.

- **Parameters:**
  - `document` (Document): Document to process
  - `start_layer` (int): Starting layer (6-15)
  - `end_layer` (int): Ending layer (6-15)

- **Returns:** Dict with keys:
  - `document_id` (str): Document UUID
  - `layers_processed` (List[int]): Completed layers
  - `layer_outputs` (Dict): Output for each layer
    - `layer_6`: Conceptualization results
    - `layer_7`: Categorization results
    - `layer_8`: Thematization results
    - `layer_9`: Topicalization results
    - `layer_10`: Entityization results
    - `layer_11`: Relationalization results
  - `processing_time` (Dict): Time per layer (seconds)
  - `errors` (List[str]): Processing errors

```python
processor = EnhancedCogneeProcessor()
await processor.initialize()
results = await processor.process_all_layers(document, 6, 10)
```

---

### Neo4jRelationshipHandler

Manages 11 relationship types in Neo4j knowledge graph.

```python
from cortex.services.neo4j_handlers import Neo4jRelationshipHandler
from cortex.services.neo4j_handlers.relationship_handler import ExtendedRelationshipType

class Neo4jRelationshipHandler:
    """Handles all 11 relationship types in Neo4j with decay mechanisms."""

    async def initialize() -> None
    async def create_relationship(
        source_id: str,
        target_id: str,
        relationship_type: ExtendedRelationshipType,
        confidence: float = 0.8,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]
```

#### Relationship Creation Methods

**Generic Method:**

```python
async def create_relationship(
    source_id: str,
    target_id: str,
    relationship_type: ExtendedRelationshipType,
    confidence: float = 0.8,
    metadata: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]
```

**Specific Relationship Types:**

```python
# Hierarchical
await handler.create_kind_of(specific_id, general_id, confidence=0.9)
await handler.create_part_of(part_id, whole_id, confidence=0.9)

# Sequential
await handler.create_precedes(earlier_id, later_id, confidence=0.8)

# Dependency
await handler.create_depends_on(dependent_id, dependency_id, confidence=0.8)

# Evidential
await handler.create_supports(evidence_id, claim_id, confidence=0.7)
await handler.create_contradicts(conflicting_id, original_id, confidence=0.7)

# Analogical
await handler.create_analog_to(source_id, target_id, confidence=0.6)
await handler.create_exemplifies(example_id, concept_id, confidence=0.6)

# Implementation
await handler.create_implemented_by(concept_id, implementation_id, confidence=0.8)
await handler.create_maps_to(term_id, synonym_id, confidence=0.8)

# Statistical
await handler.create_co_occurs_with(concept1_id, concept2_id,
                                   occurrence_count=5, confidence=0.5)
```

#### Query Methods

**`get_relationships_by_type(concept_id, relationship_type, direction="outgoing")`**

Get all relationships of specific type for a concept.

- **Parameters:**
  - `concept_id` (str): Concept UUID
  - `relationship_type` (ExtendedRelationshipType): Relationship type
  - `direction` (str): "outgoing", "incoming", or "both"

- **Returns:** List[Dict] containing relationship data

```python
relationships = await handler.get_relationships_by_type(
    concept_id="uuid-123",
    relationship_type=ExtendedRelationshipType.KIND_OF,
    direction="outgoing"
)
```

#### Decay Management Methods

**`apply_temporal_decay(relationship_id)`**

Apply time-based decay to relationship.

- **Parameters:** `relationship_id` (str): Relationship ID
- **Returns:** float (new strength value)

**`strengthen_relationship(relationship_id, boost=0.1)`**

Strengthen relationship through usage (Hebbian learning).

- **Parameters:**
  - `relationship_id` (str): Relationship ID
  - `boost` (float): Strength boost amount
- **Returns:** float (new strength value)

```python
# Apply decay
new_strength = await handler.apply_temporal_decay(rel_id)

# Strengthen through use
new_strength = await handler.strengthen_relationship(rel_id, boost=0.15)
```

---

### PathwayManager

Manages neural pathways with decay and consolidation.

```python
from neural_processor.core import PathwayManager

class PathwayManager:
    """Advanced neural pathway management with decay and consolidation."""

    async def create_pathway(
        source_concept: str,
        target_concept: str,
        relation_type: RelationType,
        strength: float = 0.8,
        confidence: float = 0.8,
        provenance: List[str] = None
    ) -> str

    async def consolidate_pathways(
        consolidation_type: str = "adaptive"
    ) -> Dict[str, Any]

    def get_stats() -> Dict[str, Any]
```

#### Methods

**`create_pathway(...)`**

Create new neural pathway.

- **Parameters:**
  - `source_concept` (str): Source concept ID
  - `target_concept` (str): Target concept ID
  - `relation_type` (RelationType): Relationship type
  - `strength` (float): Initial strength (0-1)
  - `confidence` (float): Confidence score (0-1)
  - `provenance` (List[str]): Source documents

- **Returns:** str (pathway ID)

**`activate_pathway(pathway_id, activation_context=None)`**

Activate pathway and apply strengthening.

- **Parameters:**
  - `pathway_id` (str): Pathway ID
  - `activation_context` (Dict): Context for activation
    - `activation_boost` (float): Boost amount
    - `semantic_importance` (float): Relevance score

- **Returns:** bool (success)

**`consolidate_pathways(consolidation_type="adaptive")`**

Run memory consolidation cycle.

- **Parameters:**
  - `consolidation_type` (str): "adaptive", "hebbian", "temporal", or "semantic"

- **Returns:** Dict with keys:
  - `strengthened` (int): Pathways strengthened
  - `weakened` (int): Pathways weakened
  - `removed` (int): Pathways removed
  - `clustered` (int): Pathway clusters formed
  - `consolidation_time` (float): Time in seconds
  - `total_pathways` (int): Current pathway count
  - `total_clusters` (int): Current cluster count

```python
manager = PathwayManager()
pathway_id = await manager.create_pathway(
    "concept_a",
    "concept_b",
    RelationType.KIND_OF,
    strength=0.8
)

await manager.activate_pathway(pathway_id, {
    'activation_boost': 0.1,
    'semantic_importance': 0.9
})

results = await manager.consolidate_pathways("adaptive")
print(f"Strengthened: {results['strengthened']}")
```

**`get_stats()`**

Get comprehensive pathway statistics.

- **Returns:** Dict with keys:
  - `total_pathways` (int)
  - `total_concepts` (int)
  - `total_clusters` (int)
  - `relation_type_distribution` (Dict)
  - `strength_distribution` (Dict)
  - `consolidation_patterns` (Dict)
  - `last_consolidation` (str): ISO timestamp
  - `memory_usage` (Dict)

---

## Processing Layer APIs

### Layer 6: Conceptualization

Extract domain concepts from document.

```python
async def _process_conceptualization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'concepts': List[Dict],  # Extracted concepts
            'concept_count': int,
            'processing_method': str
        }
    """
```

**Output Format:**
```json
{
    "concepts": [
        {
            "name": "Machine Learning",
            "type": "DOMAIN",
            "confidence": 0.85,
            "layer": 6,
            "metadata": {
                "source": "cognee_conceptualization",
                "document_id": "uuid-123"
            }
        }
    ],
    "concept_count": 15,
    "processing_method": "cognee_domain_extraction"
}
```

### Layer 7: Categorization

Group concepts into categories.

```python
async def _process_categorization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'categories': List[Dict],
            'category_count': int,
            'processing_method': str
        }
    """
```

### Layer 8: Thematization

Identify overarching themes.

```python
async def _process_thematization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'themes': List[Dict],
            'theme_count': int,
            'processing_method': str
        }
    """
```

### Layer 9: Topicalization

Define specific topics.

```python
async def _process_topicalization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'topics': List[Dict],
            'topic_count': int,
            'processing_method': str
        }
    """
```

### Layer 10: Entityization

Extract named entities.

```python
async def _process_entityization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'entities': List[Dict],
            'entity_count': int,
            'processing_method': str
        }
    """
```

**Output Format:**
```json
{
    "entities": [
        {
            "name": "Geoffrey Hinton",
            "type": "ENTITY",
            "confidence": 0.92,
            "layer": 10,
            "entity_type": "PERSON"
        }
    ],
    "entity_count": 8,
    "processing_method": "cognee_entity_extraction"
}
```

### Layer 11: Relationalization

Map relationships between elements.

```python
async def _process_relationalization(
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Returns:
        {
            'relationships': List[Dict],
            'relationship_count': int,
            'processing_method': str
        }
    """
```

**Output Format:**
```json
{
    "relationships": [
        {
            "source": "Neural Networks",
            "target": "Machine Learning",
            "type": "kind_of",
            "confidence": 0.88,
            "layer": 11
        }
    ],
    "relationship_count": 23,
    "processing_method": "cognee_relationship_extraction"
}
```

---

## Data Models

### Document

```python
from cortex.models.content import Document

class Document:
    id: UUID
    title: str
    content: str
    metadata: Dict[str, Any]
    created_at: datetime
    updated_at: datetime
```

### Concept

```python
from cortex.models.content import Concept, ConceptType

class ConceptType(str, Enum):
    DOMAIN = "domain"
    CATEGORY = "category"
    TOPIC = "topic"
    ENTITY = "entity"

class Concept:
    id: UUID
    label: str
    concept_type: ConceptType
    confidence: float
    metadata: Dict[str, Any]
```

### RelationType

```python
from neural_processor.core.neural_engine import RelationType

class RelationType(str, Enum):
    KIND_OF = "kind_of"
    PART_OF = "part_of"
    PRECEDES = "precedes"
    DEPENDS_ON = "depends_on"
    SUPPORTS = "supports"
    CONTRADICTS = "contradicts"
    ANALOG_TO = "analog_to"
    EXEMPLIFIES = "exemplifies"
    IMPLEMENTED_BY = "implemented_by"
    MAPS_TO = "maps_to"
    CO_OCCURS_WITH = "co_occurs_with"
```

### NeuralPathway

```python
from neural_processor.core.neural_engine import NeuralPathway

@dataclass
class NeuralPathway:
    source_concept: str
    target_concept: str
    relation_type: RelationType
    strength: float
    activation_count: int
    last_activation: datetime
    confidence: float
    provenance: List[str]
    decay_rate: float

    @property
    def current_strength(self) -> float:
        """Calculate current strength with decay applied"""
```

---

## Configuration

### Pipeline Configuration

```json
{
    "processing": {
        "start_layer": 6,
        "end_layer": 15,
        "batch_size": 100,
        "parallel_processing": true,
        "max_concurrent": 10
    },
    "cognee": {
        "api_provider": "openai",
        "model": "gpt-4",
        "temperature": 0.7,
        "max_tokens": 2000
    },
    "neo4j": {
        "uri": "bolt://localhost:7687",
        "user": "neo4j",
        "database": "synapse"
    }
}
```

### Decay Configuration

```json
{
    "decay": {
        "base_decay_rate": 0.01,
        "temporal_decay_factor": 0.1,
        "usage_decay_factor": 0.5,
        "semantic_decay_factor": 0.05,
        "cleanup_threshold": 0.1,
        "temporal_weight": 0.4,
        "usage_weight": 0.3,
        "semantic_weight": 0.2,
        "confidence_weight": 0.1
    }
}
```

### Pathway Configuration

```json
{
    "pathways": {
        "max_pathways": 10000,
        "consolidation_interval": 3600,
        "hebbian_factor": 0.1,
        "competitive_factor": 0.05,
        "normalization_factor": 1.0,
        "min_strength": 0.1
    }
}
```

---

## Error Handling

### Common Exceptions

**`CogneeNotAvailableError`**
- Raised when Cognee service is unavailable
- Solution: Check API keys and Cognee installation

**`Neo4jConnectionError`**
- Raised when Neo4j connection fails
- Solution: Verify Neo4j is running and credentials are correct

**`LayerProcessingError`**
- Raised when specific layer fails
- Solution: Check layer-specific logs and requirements

**`DecayCalculationError`**
- Raised when decay calculation fails
- Solution: Verify pathway data integrity

### Error Response Format

```json
{
    "status": "failed",
    "errors": [
        "Layer 8 failed: LLM rate limit exceeded",
        "Neo4j timeout on relationship creation"
    ],
    "partial_results": {
        "layers_completed": [6, 7],
        "concepts_created": 45
    }
}
```

---

## Performance Considerations

### Rate Limiting

- Cognee API calls: 10 requests/second (OpenAI)
- Neo4j queries: 100 queries/second
- Qdrant vectors: 1000 inserts/second

### Timeouts

- Layer processing: 60 seconds per layer
- Neo4j queries: 30 seconds
- Cognee API calls: 45 seconds
- Total pipeline: 10 minutes

### Caching

```python
# Enable result caching
pipeline = CognificationPipeline()
pipeline.enable_caching(ttl=3600)  # 1 hour

# Clear cache
pipeline.clear_cache()
```

---

## Monitoring and Observability

### Logging

```python
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("synapse.cognee")

# Log levels
logger.debug("Detailed processing information")
logger.info("Layer 6 processing complete")
logger.warning("High decay rate detected")
logger.error("Neo4j connection failed")
```

### Metrics

```python
# Get processing metrics
metrics = await pipeline.get_metrics()
```

**Metrics Output:**
```json
{
    "documents_processed": 150,
    "total_concepts": 2450,
    "total_relationships": 5820,
    "avg_processing_time": 24.5,
    "cache_hit_rate": 0.67,
    "error_rate": 0.02
}
```

---

## See Also

- [Architecture Guide](./architecture.md)
- [Developer Guide](./developer-guide.md)
- [Examples](./examples.md)
- [Performance Tuning](./performance-tuning.md)
