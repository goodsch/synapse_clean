# Developer Guide - Extending the 15-Layer Pipeline

## Overview

This guide provides detailed instructions for developers who want to extend, customize, or enhance Synapse's neural processing pipeline.

## Table of Contents

1. [Adding New Processing Layers](#adding-new-processing-layers)
2. [Creating Custom Relationship Types](#creating-custom-relationship-types)
3. [Implementing Custom Decay Mechanisms](#implementing-custom-decay-mechanisms)
4. [Extending the Knowledge Graph Schema](#extending-the-knowledge-graph-schema)
5. [Custom Consolidation Patterns](#custom-consolidation-patterns)
6. [Performance Optimization](#performance-optimization)
7. [Testing and Validation](#testing-and-validation)

---

## Adding New Processing Layers

### Step 1: Define the Layer

Create a new processing method in `EnhancedCogneeProcessor`:

```python
# File: src/cortex/services/cognee_integration/enhanced_cognee_processor.py

async def _process_layer_16_integration(
    self,
    document: Document,
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Layer 16: Cross-document integration (example new layer).
    Integrates knowledge across multiple documents.
    """
    try:
        # Get results from previous layers
        layer_15_output = context["layer_outputs"].get("layer_15", {})
        consolidated_memory = layer_15_output.get("consolidated_pathways", [])

        # Your custom processing logic
        integrated_concepts = await self._integrate_across_documents(
            consolidated_memory,
            document
        )

        return {
            "integrated_concepts": integrated_concepts,
            "integration_count": len(integrated_concepts),
            "processing_method": "cross_document_integration"
        }

    except Exception as e:
        logger.error(f"Layer 16 integration failed: {e}")
        return {"error": str(e), "integrated_concepts": []}
```

### Step 2: Register the Layer

Add to `ProcessingLayer` enum and layer processors:

```python
class ProcessingLayer:
    # ... existing layers ...
    CONSOLIDATION = 15

    # New layer
    INTEGRATION = 16

# In __init__:
def _initialize_layer_processors(self):
    self.layer_processors = {
        # ... existing layers ...
        ProcessingLayer.INTEGRATION: self._process_layer_16_integration,
    }
```

### Step 3: Add to Pipeline Configuration

```json
{
    "processing": {
        "start_layer": 6,
        "end_layer": 16,
        "custom_layers": {
            "16": {
                "enabled": true,
                "batch_size": 50,
                "timeout": 60
            }
        }
    }
}
```

### Step 4: Test the New Layer

```python
# tests/integration/test_layer_16.py
import pytest
from cortex.services.cognee_integration import get_cognification_pipeline
from cortex.models.content import Document

@pytest.mark.asyncio
async def test_layer_16_integration():
    pipeline = await get_cognification_pipeline()

    document = Document(
        title="Test Document",
        content="Sample content for layer 16 testing..."
    )

    results = await pipeline.process_document(
        document,
        options={'start_layer': 6, 'end_layer': 16}
    )

    assert 16 in results['layers_processed']
    assert 'integrated_concepts' in results['layer_outputs']['layer_16']
```

---

## Creating Custom Relationship Types

### Step 1: Add to ExtendedRelationshipType Enum

```python
# File: src/cortex/services/neo4j_handlers/relationship_handler.py

class ExtendedRelationshipType(str, Enum):
    # ... existing types ...

    # New custom relationship types
    INSPIRES = "inspires"              # Inspirational relationship
    DERIVES_FROM = "derives_from"       # Derivation relationship
    REFINES = "refines"                # Refinement relationship
```

### Step 2: Define Strength and Decay Properties

```python
# Add to RelationshipStrength class

@staticmethod
def calculate_initial_strength(
    relationship_type: ExtendedRelationshipType,
    confidence: float
) -> float:
    type_base_strengths = {
        # ... existing types ...
        ExtendedRelationshipType.INSPIRES: 0.7,
        ExtendedRelationshipType.DERIVES_FROM: 0.85,
        ExtendedRelationshipType.REFINES: 0.8,
    }

    base_strength = type_base_strengths.get(relationship_type, 0.7)
    return min(1.0, base_strength * confidence)

@staticmethod
def calculate_decay_rate(
    relationship_type: ExtendedRelationshipType
) -> float:
    type_decay_rates = {
        # ... existing types ...
        ExtendedRelationshipType.INSPIRES: 0.015,      # Medium decay
        ExtendedRelationshipType.DERIVES_FROM: 0.007,  # Slow decay
        ExtendedRelationshipType.REFINES: 0.008,       # Slow decay
    }

    return type_decay_rates.get(relationship_type, 0.01)
```

### Step 3: Create Convenience Methods

```python
# Add to Neo4jRelationshipHandler class

async def create_inspires(
    self,
    inspiring_id: str,
    inspired_id: str,
    confidence: float = 0.7
) -> Dict[str, Any]:
    """
    Create inspirational relationship.
    Example: "Einstein's Work" inspires "Modern Physics"
    """
    return await self.create_relationship(
        inspiring_id,
        inspired_id,
        ExtendedRelationshipType.INSPIRES,
        confidence,
        {"category": "inspiration", "direction": "influence"}
    )

async def create_derives_from(
    self,
    derived_id: str,
    source_id: str,
    confidence: float = 0.85
) -> Dict[str, Any]:
    """
    Create derivation relationship.
    Example: "Theorem B" derives_from "Theorem A"
    """
    return await self.create_relationship(
        derived_id,
        source_id,
        ExtendedRelationshipType.DERIVES_FROM,
        confidence,
        {"category": "derivation", "direction": "logical_flow"}
    )
```

### Step 4: Update Relationship Category Mapping

```python
def _get_relationship_category(self, relationship_type: ExtendedRelationshipType) -> str:
    categories = {
        # ... existing categories ...
        ExtendedRelationshipType.INSPIRES: "motivational",
        ExtendedRelationshipType.DERIVES_FROM: "derivational",
        ExtendedRelationshipType.REFINES: "evolutionary",
    }
    return categories.get(relationship_type, "general")
```

---

## Implementing Custom Decay Mechanisms

### Step 1: Create Custom Decay Calculator

```python
# File: src/neural-processor/core/custom_decay.py

class CustomDecayCalculator:
    """
    Custom decay mechanism for specific use cases.
    Example: Social network decay (viral content decay pattern).
    """

    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.viral_threshold = config.get('viral_threshold', 10)
        self.peak_decay_rate = config.get('peak_decay_rate', 0.05)

    def calculate_viral_decay(
        self,
        pathway: NeuralPathway,
        context: Dict[str, Any]
    ) -> float:
        """
        Viral content decay: rapid rise, exponential decay.

        Pattern:
        - Initial rapid strengthening with high activation
        - Peak at viral_threshold activations
        - Exponential decay after peak
        """
        activation_count = pathway.activation_count

        if activation_count < self.viral_threshold:
            # Pre-viral: slow decay
            return 0.005 * (1.0 - activation_count / self.viral_threshold)
        else:
            # Post-viral: exponential decay
            time_since_peak = (
                datetime.utcnow() - pathway.last_activation
            ).days
            return self.peak_decay_rate * (1.5 ** time_since_peak)
```

### Step 2: Integrate with PathwayDecayManager

```python
# File: src/neural-processor/core/pathway_manager.py

class PathwayDecayManager:
    def __init__(self, config: Dict[str, Any] = None):
        # ... existing init ...

        # Add custom decay calculators
        self.custom_calculators = {}
        if config.get('enable_custom_decay'):
            self.custom_calculators['viral'] = CustomDecayCalculator(
                config.get('viral_config', {})
            )

    def calculate_decay(
        self,
        pathway: NeuralPathway,
        context: Dict[str, Any] = None
    ) -> float:
        context = context or {}

        # Check if custom decay should be used
        decay_type = context.get('decay_type', 'standard')

        if decay_type in self.custom_calculators:
            return self.custom_calculators[decay_type].calculate_viral_decay(
                pathway,
                context
            )

        # Fall back to standard decay
        return self._calculate_standard_decay(pathway, context)
```

### Step 3: Apply Custom Decay Selectively

```python
# Apply viral decay to specific pathways
pathway_manager = PathwayManager(config={
    'enable_custom_decay': True,
    'viral_config': {
        'viral_threshold': 10,
        'peak_decay_rate': 0.05
    }
})

# Mark pathway for custom decay
await pathway_manager.activate_pathway(
    pathway_id,
    activation_context={
        'decay_type': 'viral',
        'activation_boost': 0.2
    }
)
```

---

## Extending the Knowledge Graph Schema

### Step 1: Define New Node Types

```cypher
-- File: src/cortex/services/neo4j_handlers/schema.cypher

-- New node type: Document Collection
CREATE CONSTRAINT collection_id IF NOT EXISTS
FOR (c:Collection) REQUIRE c.id IS UNIQUE;

CREATE INDEX collection_name IF NOT EXISTS
FOR (c:Collection) ON (c.name);

-- New node type: Temporal Event
CREATE CONSTRAINT event_id IF NOT EXISTS
FOR (e:Event) REQUIRE e.id IS UNIQUE;

CREATE INDEX event_timestamp IF NOT EXISTS
FOR (e:Event) ON (e.timestamp);
```

### Step 2: Create Node Creation Methods

```python
# File: src/cortex/services/knowledge_graph.py

class KnowledgeGraphService:
    async def create_collection_node(
        self,
        collection_name: str,
        metadata: Dict[str, Any]
    ) -> str:
        """Create a document collection node."""
        query = """
        CREATE (c:Collection {
            id: $id,
            name: $name,
            created_at: datetime($created_at),
            metadata: $metadata
        })
        RETURN c.id AS collection_id
        """

        collection_id = str(uuid.uuid4())

        async with self.driver.session() as session:
            result = await session.run(
                query,
                id=collection_id,
                name=collection_name,
                created_at=datetime.utcnow().isoformat(),
                metadata=metadata
            )

            record = await result.single()
            return record["collection_id"]

    async def create_event_node(
        self,
        event_name: str,
        timestamp: datetime,
        metadata: Dict[str, Any]
    ) -> str:
        """Create a temporal event node."""
        query = """
        CREATE (e:Event {
            id: $id,
            name: $name,
            timestamp: datetime($timestamp),
            metadata: $metadata
        })
        RETURN e.id AS event_id
        """

        event_id = str(uuid.uuid4())

        async with self.driver.session() as session:
            result = await session.run(
                query,
                id=event_id,
                name=event_name,
                timestamp=timestamp.isoformat(),
                metadata=metadata
            )

            record = await result.single()
            return record["event_id"]
```

### Step 3: Create Cross-Node Relationships

```python
async def link_concept_to_collection(
    self,
    concept_id: str,
    collection_id: str,
    metadata: Optional[Dict[str, Any]] = None
) -> bool:
    """Link a concept to a document collection."""
    query = """
    MATCH (concept:Concept {id: $concept_id})
    MATCH (collection:Collection {id: $collection_id})
    CREATE (concept)-[r:BELONGS_TO {
        created_at: datetime($created_at),
        metadata: $metadata
    }]->(collection)
    RETURN r
    """

    async with self.driver.session() as session:
        result = await session.run(
            query,
            concept_id=concept_id,
            collection_id=collection_id,
            created_at=datetime.utcnow().isoformat(),
            metadata=metadata or {}
        )

        return await result.single() is not None
```

---

## Custom Consolidation Patterns

### Step 1: Define Consolidation Pattern

```python
# File: src/neural-processor/core/consolidation_patterns.py

@dataclass
class SpatialConsolidationPattern(ConsolidationPattern):
    """
    Spatial consolidation pattern for geographical/spatial knowledge.
    Strengthens pathways between spatially related concepts.
    """
    pattern_id: str = "spatial"
    pattern_type: str = "spatial"
    activation_threshold: float = 0.65
    consolidation_boost: float = 0.18
    decay_resistance: float = 0.12

    spatial_threshold: float = 100.0  # Distance threshold in km

    def should_consolidate(
        self,
        pathway: NeuralPathway,
        context: Dict[str, Any]
    ) -> bool:
        """Check if spatial consolidation should apply."""
        # Check if both concepts have location data
        source_location = context.get('locations', {}).get(pathway.source_concept)
        target_location = context.get('locations', {}).get(pathway.target_concept)

        if not (source_location and target_location):
            return False

        # Calculate spatial distance
        distance = self._calculate_distance(source_location, target_location)

        # Consolidate if concepts are spatially close
        return distance <= self.spatial_threshold

    def _calculate_distance(
        self,
        loc1: Dict[str, float],
        loc2: Dict[str, float]
    ) -> float:
        """Calculate distance between two locations (Haversine formula)."""
        from math import radians, sin, cos, sqrt, atan2

        R = 6371  # Earth radius in km

        lat1, lon1 = radians(loc1['lat']), radians(loc1['lon'])
        lat2, lon2 = radians(loc2['lat']), radians(loc2['lon'])

        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))

        return R * c
```

### Step 2: Register Custom Pattern

```python
# In PathwayManager.__init__:
def _init_consolidation_patterns(self):
    patterns = [
        # ... existing patterns ...
        SpatialConsolidationPattern(),
    ]

    for pattern in patterns:
        self.consolidation_patterns[pattern.pattern_id] = pattern
```

### Step 3: Apply Custom Consolidation

```python
# Use spatial consolidation
await pathway_manager.consolidate_pathways(
    consolidation_type="spatial",
    context={
        'locations': {
            'concept_a': {'lat': 37.7749, 'lon': -122.4194},  # San Francisco
            'concept_b': {'lat': 37.8044, 'lon': -122.2712},  # Oakland
        }
    }
)
```

---

## Performance Optimization

### Batch Processing

```python
async def batch_process_documents(
    documents: List[Document],
    batch_size: int = 10
) -> List[Dict[str, Any]]:
    """Process multiple documents in batches."""
    pipeline = await get_cognification_pipeline()

    results = []
    for i in range(0, len(documents), batch_size):
        batch = documents[i:i + batch_size]

        # Process batch concurrently
        batch_tasks = [
            pipeline.process_document(doc, options={'batch_mode': True})
            for doc in batch
        ]

        batch_results = await asyncio.gather(*batch_tasks)
        results.extend(batch_results)

    return results
```

### Connection Pooling

```python
# File: src/cortex/core/database.py

class Neo4jConnectionPool:
    def __init__(self, uri: str, user: str, password: str, pool_size: int = 10):
        self.driver = GraphDatabase.driver(
            uri,
            auth=(user, password),
            max_connection_pool_size=pool_size,
            connection_acquisition_timeout=30.0
        )

    async def get_session(self) -> AsyncSession:
        """Get session from pool."""
        return self.driver.session(database="synapse")
```

### Caching Strategy

```python
from functools import lru_cache
from cachetools import TTLCache

class CachedPipeline:
    def __init__(self):
        self.pipeline = None
        self.concept_cache = TTLCache(maxsize=1000, ttl=3600)

    @lru_cache(maxsize=100)
    async def get_concept(self, concept_id: str) -> Optional[Concept]:
        """Get concept with caching."""
        if concept_id in self.concept_cache:
            return self.concept_cache[concept_id]

        concept = await self.pipeline.get_concept(concept_id)
        if concept:
            self.concept_cache[concept_id] = concept

        return concept
```

---

## Testing and Validation

### Unit Tests

```python
# tests/unit/test_custom_layer.py
import pytest
from cortex.services.cognee_integration import EnhancedCogneeProcessor

@pytest.mark.asyncio
async def test_custom_layer_processing():
    processor = EnhancedCogneeProcessor()
    await processor.initialize()

    document = create_test_document()
    context = create_test_context()

    result = await processor._process_layer_16_integration(document, context)

    assert 'integrated_concepts' in result
    assert result['integration_count'] > 0
```

### Integration Tests

```python
# tests/integration/test_end_to_end.py
import pytest
from cortex.services.cognee_integration import get_cognification_pipeline

@pytest.mark.asyncio
@pytest.mark.integration
async def test_full_pipeline_with_custom_layer():
    pipeline = await get_cognification_pipeline()

    document = create_complex_document()

    results = await pipeline.process_document(
        document,
        options={'start_layer': 6, 'end_layer': 16}
    )

    # Verify all layers completed
    assert len(results['layers_processed']) == 11  # Layers 6-16

    # Verify custom layer output
    layer_16 = results['layer_outputs']['layer_16']
    assert layer_16['integrated_concepts']

    # Verify Neo4j storage
    assert results['concepts_created'] > 0
    assert results['relationships_created'] > 0
```

### Performance Benchmarks

```python
# tests/performance/test_pipeline_performance.py
import pytest
import time

@pytest.mark.performance
async def test_pipeline_throughput():
    pipeline = await get_cognification_pipeline()
    documents = [create_test_document() for _ in range(100)]

    start_time = time.time()

    results = await batch_process_documents(documents, batch_size=10)

    end_time = time.time()
    throughput = len(documents) / (end_time - start_time)

    # Verify performance target: >3 documents/second
    assert throughput > 3.0

    # Verify all processed successfully
    assert all(r['status'] == 'success' for r in results)
```

---

## Best Practices

1. **Layer Design**
   - Keep layers focused on single responsibility
   - Use meaningful naming conventions
   - Document expected inputs and outputs
   - Handle errors gracefully with fallbacks

2. **Relationship Types**
   - Define clear semantic meaning
   - Set appropriate decay rates based on stability
   - Use consistent naming (lowercase with underscores)
   - Create convenience methods for common types

3. **Decay Mechanisms**
   - Base decay rates on biological/cognitive science research
   - Test thoroughly with different activation patterns
   - Monitor decay effects over time
   - Provide configuration options

4. **Performance**
   - Use batch processing for bulk operations
   - Implement caching for frequently accessed data
   - Monitor memory usage
   - Profile and optimize bottlenecks

5. **Testing**
   - Write unit tests for each component
   - Include integration tests for end-to-end workflows
   - Add performance benchmarks
   - Test error handling and edge cases

---

## See Also

- [API Reference](./api-reference.md)
- [Architecture Guide](./architecture.md)
- [Code Examples](./examples.md)
- [Neo4j Schema Guide](./neo4j-schema.md)
