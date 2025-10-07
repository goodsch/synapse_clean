# Code Examples - 15-Layer Pipeline Usage

## Overview

This document provides practical code examples for common use cases with Synapse's neural processing pipeline.

## Table of Contents

1. [Basic Document Processing](#basic-document-processing)
2. [Custom Layer Processing](#custom-layer-processing)
3. [Relationship Management](#relationship-management)
4. [Pathway Activation and Decay](#pathway-activation-and-decay)
5. [Knowledge Graph Queries](#knowledge-graph-queries)
6. [Memory Consolidation](#memory-consolidation)
7. [Batch Processing](#batch-processing)
8. [Advanced Workflows](#advanced-workflows)

---

## Basic Document Processing

### Example 1: Process Single Document Through All Layers

```python
from cortex.services.cognee_integration import get_cognification_pipeline
from cortex.models.content import Document
import asyncio

async def process_document_example():
    # Initialize pipeline
    pipeline = await get_cognification_pipeline()

    # Create document
    document = Document(
        title="Introduction to Machine Learning",
        content="""
        Machine learning is a subset of artificial intelligence that
        focuses on building systems that can learn from data. Neural
        networks are a key component of modern machine learning,
        inspired by biological neural networks.
        """
    )

    # Process through all layers
    results = await pipeline.process_document(document)

    # Print results summary
    print(f"Document ID: {results['document_id']}")
    print(f"Layers processed: {results['layers_processed']}")
    print(f"Concepts created: {results['concepts_created']}")
    print(f"Relationships created: {results['relationships_created']}")

    # Access specific layer outputs
    concepts = results['cognee_results']['layer_outputs']['layer_6']['concepts']
    print(f"\nExtracted concepts:")
    for concept in concepts[:5]:
        print(f"  - {concept['name']} (confidence: {concept['confidence']:.2f})")

    return results

# Run example
asyncio.run(process_document_example())
```

### Example 2: Selective Layer Processing

```python
async def selective_layer_processing():
    """Process only specific layers (e.g., skip expensive layers)."""
    pipeline = await get_cognification_pipeline()

    document = Document(
        title="Quick Processing Example",
        content="Sample content for faster processing..."
    )

    # Process only layers 6-10 (skip deep understanding layers)
    results = await pipeline.process_document(
        document,
        options={
            'start_layer': 6,
            'end_layer': 10,
            'batch_size': 50
        }
    )

    print(f"Processed layers: {results['layers_processed']}")
    return results

asyncio.run(selective_layer_processing())
```

---

## Custom Layer Processing

### Example 3: Direct Layer Access

```python
from cortex.services.cognee_integration import EnhancedCogneeProcessor

async def direct_layer_processing():
    """Process individual layers with custom context."""
    processor = EnhancedCogneeProcessor()
    await processor.initialize()

    document = Document(
        title="Direct Layer Processing",
        content="Custom content..."
    )

    # Build custom context
    context = {
        "layer_outputs": {},
        "document_id": str(document.id)
    }

    # Process Layer 6: Conceptualization
    layer_6_output = await processor._process_conceptualization(document, context)
    context["layer_outputs"]["layer_6"] = layer_6_output

    print(f"Concepts extracted: {layer_6_output['concept_count']}")

    # Process Layer 7: Categorization
    layer_7_output = await processor._process_categorization(document, context)
    context["layer_outputs"]["layer_7"] = layer_7_output

    print(f"Categories created: {layer_7_output['category_count']}")

    return context

asyncio.run(direct_layer_processing())
```

---

## Relationship Management

### Example 4: Create All 11 Relationship Types

```python
from cortex.services.neo4j_handlers import get_relationship_handler
from cortex.services.neo4j_handlers.relationship_handler import ExtendedRelationshipType

async def create_all_relationship_types():
    """Demonstrate creating all 11 relationship types."""
    handler = await get_relationship_handler()

    # 1. Hierarchical: KIND_OF
    await handler.create_kind_of(
        specific_id="python",
        general_id="programming_language",
        confidence=0.95
    )
    print("Created KIND_OF: Python -> Programming Language")

    # 2. Hierarchical: PART_OF
    await handler.create_part_of(
        part_id="chapter_1",
        whole_id="book",
        confidence=0.9
    )
    print("Created PART_OF: Chapter 1 -> Book")

    # 3. Sequential: PRECEDES
    await handler.create_precedes(
        earlier_id="requirements",
        later_id="implementation",
        confidence=0.85
    )
    print("Created PRECEDES: Requirements -> Implementation")

    # 4. Dependency: DEPENDS_ON
    await handler.create_depends_on(
        dependent_id="advanced_ml",
        dependency_id="basic_ml",
        confidence=0.9
    )
    print("Created DEPENDS_ON: Advanced ML -> Basic ML")

    # 5. Evidential: SUPPORTS
    await handler.create_supports(
        evidence_id="study_results",
        claim_id="hypothesis",
        confidence=0.8
    )
    print("Created SUPPORTS: Study Results -> Hypothesis")

    # 6. Evidential: CONTRADICTS
    await handler.create_contradicts(
        conflicting_id="new_evidence",
        original_id="old_theory",
        confidence=0.75
    )
    print("Created CONTRADICTS: New Evidence -> Old Theory")

    # 7. Analogical: ANALOG_TO
    await handler.create_analog_to(
        source_id="brain",
        target_id="computer",
        confidence=0.6
    )
    print("Created ANALOG_TO: Brain <-> Computer")

    # 8. Analogical: EXEMPLIFIES
    await handler.create_exemplifies(
        example_id="tesla_model_3",
        concept_id="electric_vehicle",
        confidence=0.95
    )
    print("Created EXEMPLIFIES: Tesla Model 3 -> Electric Vehicle")

    # 9. Implementation: IMPLEMENTED_BY
    await handler.create_implemented_by(
        concept_id="sorting_algorithm",
        implementation_id="quicksort_function",
        confidence=0.9
    )
    print("Created IMPLEMENTED_BY: Sorting Algorithm -> QuickSort Function")

    # 10. Implementation: MAPS_TO
    await handler.create_maps_to(
        term_id="ml",
        synonym_id="machine_learning",
        confidence=0.95
    )
    print("Created MAPS_TO: ML <-> Machine Learning")

    # 11. Statistical: CO_OCCURS_WITH
    await handler.create_co_occurs_with(
        concept1_id="machine",
        concept2_id="learning",
        occurrence_count=50,
        confidence=0.85
    )
    print("Created CO_OCCURS_WITH: Machine <-> Learning")

asyncio.run(create_all_relationship_types())
```

### Example 5: Query Relationships by Type

```python
async def query_relationships_example():
    """Query and filter relationships."""
    handler = await get_relationship_handler()

    concept_id = "machine_learning"

    # Get all KIND_OF relationships (outgoing)
    kind_of_rels = await handler.get_relationships_by_type(
        concept_id=concept_id,
        relationship_type=ExtendedRelationshipType.KIND_OF,
        direction="outgoing"
    )

    print(f"\n'{concept_id}' is a kind of:")
    for rel in kind_of_rels:
        target = rel['target']
        print(f"  - {target['name']} (strength: {rel['relationship']['strength']:.2f})")

    # Get all incoming EXEMPLIFIES relationships
    examples = await handler.get_relationships_by_type(
        concept_id=concept_id,
        relationship_type=ExtendedRelationshipType.EXEMPLIFIES,
        direction="incoming"
    )

    print(f"\nExamples of '{concept_id}':")
    for rel in examples:
        source = rel['source']
        print(f"  - {source['name']}")

asyncio.run(query_relationships_example())
```

---

## Pathway Activation and Decay

### Example 6: Simulate Pathway Activation

```python
from neural_processor.core import PathwayManager
from neural_processor.core.neural_engine import RelationType

async def pathway_activation_example():
    """Demonstrate pathway activation and strengthening."""
    manager = PathwayManager()

    # Create pathway
    pathway_id = await manager.create_pathway(
        source_concept="neural_networks",
        target_concept="deep_learning",
        relation_type=RelationType.PART_OF,
        strength=0.7,
        confidence=0.85
    )

    print(f"Created pathway: {pathway_id}")

    # Get initial state
    pathway = manager.pathways[pathway_id]
    print(f"Initial strength: {pathway.strength:.3f}")
    print(f"Initial activations: {pathway.activation_count}")

    # Simulate multiple activations
    for i in range(5):
        await manager.activate_pathway(
            pathway_id,
            activation_context={
                'activation_boost': 0.1,
                'semantic_importance': 0.9
            }
        )
        print(f"Activation {i+1}: strength = {pathway.strength:.3f}")

    print(f"\nFinal strength: {pathway.strength:.3f}")
    print(f"Total activations: {pathway.activation_count}")

asyncio.run(pathway_activation_example())
```

### Example 7: Monitor Decay Over Time

```python
from datetime import timedelta

async def monitor_decay_example():
    """Monitor pathway decay over simulated time."""
    manager = PathwayManager()

    pathway_id = await manager.create_pathway(
        "concept_a",
        "concept_b",
        RelationType.SUPPORTS,
        strength=0.8
    )

    pathway = manager.pathways[pathway_id]

    print("Decay simulation over 30 days:")
    print(f"Day 0: Strength = {pathway.strength:.3f}")

    # Simulate 30 days of decay
    for day in [1, 7, 14, 21, 30]:
        # Manually adjust last_activation for simulation
        pathway.last_activation -= timedelta(days=day)

        # Apply decay
        context = {'semantic_importance': 0.5}
        new_strength = manager.decay_manager.apply_decay(pathway, context)

        print(f"Day {day}: Strength = {new_strength:.3f}")

        # Reset for next iteration
        pathway.last_activation = datetime.utcnow()

asyncio.run(monitor_decay_example())
```

### Example 8: Hebbian Learning Demonstration

```python
async def hebbian_learning_example():
    """Demonstrate Hebbian strengthening."""
    manager = PathwayManager()

    pathway_id = await manager.create_pathway(
        "neuroscience",
        "artificial_intelligence",
        RelationType.ANALOG_TO,
        strength=0.5
    )

    pathway = manager.pathways[pathway_id]
    print(f"Initial strength: {pathway.strength:.3f}")

    # Simulate co-activation patterns
    activation_patterns = [
        {'neuroscience': 0.9, 'artificial_intelligence': 0.9},  # Strong co-activation
        {'neuroscience': 0.7, 'artificial_intelligence': 0.8},
        {'neuroscience': 0.6, 'artificial_intelligence': 0.6},
        {'neuroscience': 0.9, 'artificial_intelligence': 0.95},  # Very strong
    ]

    print("\nApplying Hebbian strengthening:")
    for i, pattern in enumerate(activation_patterns, 1):
        manager.strength_optimizer.hebbian_strengthening(
            [pathway],
            pattern
        )
        print(f"  Pattern {i}: Strength = {pathway.strength:.3f}")

    print(f"\nFinal strength: {pathway.strength:.3f} (boosted from 0.5)")

asyncio.run(hebbian_learning_example())
```

---

## Knowledge Graph Queries

### Example 9: Complex Graph Traversal

```python
from cortex.services.knowledge_graph import KnowledgeGraphService

async def graph_traversal_example():
    """Perform complex graph traversals."""
    kg_service = KnowledgeGraphService()
    await kg_service.initialize()

    # Find all concepts connected to "machine_learning" within 2 hops
    query = """
    MATCH path = (start:Concept {name: $concept_name})-[*1..2]-(connected:Concept)
    WHERE start <> connected
    RETURN DISTINCT
        connected.name AS name,
        connected.type AS type,
        length(path) AS distance,
        [rel IN relationships(path) | type(rel)] AS relationship_path
    ORDER BY distance, name
    LIMIT 20
    """

    async with kg_service.driver.session() as session:
        result = await session.run(query, concept_name="machine_learning")

        print("Concepts connected to 'machine_learning':")
        async for record in result:
            print(f"  {record['name']} ({record['type']})")
            print(f"    Distance: {record['distance']} hops")
            print(f"    Path: {' -> '.join(record['relationship_path'])}\n")

asyncio.run(graph_traversal_example())
```

### Example 10: Find Strongest Pathways

```python
async def strongest_pathways_example():
    """Find pathways with highest strength."""
    kg_service = KnowledgeGraphService()
    await kg_service.initialize()

    query = """
    MATCH (source:Concept)-[rel]->(target:Concept)
    WHERE rel.strength > 0.8
    RETURN
        source.name AS source,
        type(rel) AS relationship,
        target.name AS target,
        rel.strength AS strength,
        rel.activation_count AS activations
    ORDER BY rel.strength DESC
    LIMIT 10
    """

    async with kg_service.driver.session() as session:
        result = await session.run(query)

        print("Top 10 strongest pathways:")
        async for record in result:
            print(f"  {record['source']} -{record['relationship']}-> {record['target']}")
            print(f"    Strength: {record['strength']:.3f}, "
                  f"Activations: {record['activations']}\n")

asyncio.run(strongest_pathways_example())
```

---

## Memory Consolidation

### Example 11: Run Full Consolidation Cycle

```python
async def consolidation_cycle_example():
    """Run complete memory consolidation."""
    manager = PathwayManager()

    # Create multiple pathways
    for i in range(20):
        await manager.create_pathway(
            f"concept_{i}",
            f"concept_{i+1}",
            RelationType.RELATED_TO,
            strength=0.5 + (i * 0.02)
        )

    print(f"Created {len(manager.pathways)} pathways")

    # Run adaptive consolidation
    results = await manager.consolidate_pathways("adaptive")

    print("\nConsolidation Results:")
    print(f"  Strengthened: {results['strengthened']}")
    print(f"  Weakened: {results['weakened']}")
    print(f"  Removed: {results['removed']}")
    print(f"  Clusters formed: {results['clustered']}")
    print(f"  Time taken: {results['consolidation_time']:.2f}s")
    print(f"  Total pathways remaining: {results['total_pathways']}")

asyncio.run(consolidation_cycle_example())
```

### Example 12: Targeted Consolidation

```python
async def targeted_consolidation_example():
    """Apply specific consolidation type."""
    manager = PathwayManager()

    # Create pathways with various activation patterns
    recent_pathway = await manager.create_pathway(
        "recently_active_a",
        "recently_active_b",
        RelationType.SUPPORTS
    )

    old_pathway = await manager.create_pathway(
        "old_concept_a",
        "old_concept_b",
        RelationType.CO_OCCURS_WITH
    )

    # Activate recent pathway multiple times
    for _ in range(5):
        await manager.activate_pathway(recent_pathway)

    # Run temporal consolidation (favors recently activated)
    results = await manager.consolidate_pathways("temporal")

    recent = manager.pathways[recent_pathway]
    old = manager.pathways[old_pathway]

    print("After temporal consolidation:")
    print(f"  Recently active pathway: {recent.strength:.3f}")
    print(f"  Old pathway: {old.strength:.3f}")

asyncio.run(targeted_consolidation_example())
```

---

## Batch Processing

### Example 13: Process Multiple Documents

```python
async def batch_process_documents_example():
    """Process multiple documents efficiently."""
    pipeline = await get_cognification_pipeline()

    # Create multiple documents
    documents = [
        Document(title=f"Document {i}", content=f"Content {i}...")
        for i in range(10)
    ]

    print(f"Processing {len(documents)} documents...")

    # Process in batches
    batch_size = 3
    all_results = []

    for i in range(0, len(documents), batch_size):
        batch = documents[i:i + batch_size]
        print(f"\nProcessing batch {i//batch_size + 1}...")

        # Process batch concurrently
        batch_tasks = [
            pipeline.process_document(doc, options={'batch_mode': True})
            for doc in batch
        ]

        batch_results = await asyncio.gather(*batch_tasks)
        all_results.extend(batch_results)

        print(f"  Completed {len(batch_results)} documents")

    # Summary
    total_concepts = sum(r['concepts_created'] for r in all_results)
    total_relationships = sum(r['relationships_created'] for r in all_results)

    print(f"\nBatch processing complete:")
    print(f"  Total concepts: {total_concepts}")
    print(f"  Total relationships: {total_relationships}")

asyncio.run(batch_process_documents_example())
```

---

## Advanced Workflows

### Example 14: Cross-Document Knowledge Integration

```python
async def cross_document_integration():
    """Integrate knowledge across multiple documents."""
    pipeline = await get_cognification_pipeline()
    kg_service = KnowledgeGraphService()
    await kg_service.initialize()

    # Process multiple related documents
    documents = [
        Document(title="Neural Networks Basics", content="..."),
        Document(title="Deep Learning Applications", content="..."),
        Document(title="Transformer Architecture", content="..."),
    ]

    doc_results = []
    for doc in documents:
        result = await pipeline.process_document(doc)
        doc_results.append(result)
        print(f"Processed: {doc.title}")

    # Find cross-document connections
    query = """
    MATCH (c1:Concept)-[r]-(c2:Concept)
    WHERE c1.document_id <> c2.document_id
    RETURN
        c1.name AS concept1,
        c1.document_id AS doc1,
        type(r) AS relationship,
        c2.name AS concept2,
        c2.document_id AS doc2,
        r.strength AS strength
    ORDER BY r.strength DESC
    LIMIT 10
    """

    async with kg_service.driver.session() as session:
        result = await session.run(query)

        print("\nCross-document connections:")
        async for record in result:
            print(f"  {record['concept1']} -{record['relationship']}-> {record['concept2']}")
            print(f"    Strength: {record['strength']:.3f}\n")

asyncio.run(cross_document_integration())
```

### Example 15: Pipeline with Custom Error Handling

```python
from typing import Optional

async def robust_processing_workflow():
    """Process document with comprehensive error handling."""
    pipeline = await get_cognification_pipeline()

    document = Document(
        title="Test Document",
        content="Sample content..."
    )

    try:
        # Process with timeout
        results = await asyncio.wait_for(
            pipeline.process_document(document),
            timeout=300  # 5 minute timeout
        )

        # Check for errors
        if results.get('errors'):
            print("Processing completed with errors:")
            for error in results['errors']:
                print(f"  - {error}")

        # Check completeness
        expected_layers = list(range(6, 16))
        completed_layers = results.get('layers_processed', [])
        missing_layers = set(expected_layers) - set(completed_layers)

        if missing_layers:
            print(f"\nWarning: Missing layers: {sorted(missing_layers)}")

        # Verify results
        if results['concepts_created'] == 0:
            print("Warning: No concepts created")
        else:
            print(f"\nSuccess: {results['concepts_created']} concepts created")

        return results

    except asyncio.TimeoutError:
        print("Error: Processing timeout after 5 minutes")
        return None

    except Exception as e:
        print(f"Error: Unexpected exception: {e}")
        return None

asyncio.run(robust_processing_workflow())
```

---

## Testing Utilities

### Example 16: Create Test Data

```python
def create_test_document(
    title: str = "Test Document",
    size: str = "small"
) -> Document:
    """Create test documents of various sizes."""
    content_templates = {
        'small': "This is a small test document. " * 10,
        'medium': "This is a medium test document. " * 100,
        'large': "This is a large test document. " * 1000,
    }

    return Document(
        title=title,
        content=content_templates.get(size, content_templates['small'])
    )

def create_test_context(include_layers: List[int] = None) -> Dict[str, Any]:
    """Create test context with mock layer outputs."""
    include_layers = include_layers or [6, 7, 8, 9, 10]

    context = {"layer_outputs": {}}

    for layer in include_layers:
        context["layer_outputs"][f"layer_{layer}"] = {
            "test_data": f"Layer {layer} output",
            "concepts": [{"name": f"Concept_{i}"} for i in range(5)]
        }

    return context
```

---

## See Also

- [API Reference](./api-reference.md)
- [Developer Guide](./developer-guide.md)
- [Architecture Guide](./architecture.md)
- [Performance Tuning](./performance-tuning.md)
