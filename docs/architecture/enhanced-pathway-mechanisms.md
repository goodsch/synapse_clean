# Enhanced Pathway Mechanisms (Layers 11-15)

## Overview

The Enhanced Pathway Mechanisms implement Layers 11-15 of Synapse's 15-layer neural processing pipeline, providing comprehensive knowledge graph capabilities with biological-inspired decay mechanisms.

## Architecture

```
Layers 11-15: Deep Understanding & Consolidation
├─ Layer 11: Relationalization (11 relationship types)
├─ Layer 12: Contextualization (context building)
├─ Layer 13: Synthesization (knowledge synthesis)
├─ Layer 14: Reasoning (logical reasoning)
└─ Layer 15: Consolidation (memory consolidation)
```

---

## Layer 11: Relationalization

### 11 Relationship Types

| Type | Category | Decay Rate | Initial Strength | Use Case |
|------|----------|------------|------------------|----------|
| `KIND_OF` | Hierarchical | 0.005 (slow) | 0.9 (high) | Taxonomy: "Python" kind_of "Programming Language" |
| `PART_OF` | Hierarchical | 0.005 (slow) | 0.9 (high) | Compositional: "Chapter" part_of "Book" |
| `PRECEDES` | Sequential | 0.01 (medium) | 0.8 (med-high) | Temporal: "Planning" precedes "Implementation" |
| `DEPENDS_ON` | Dependency | 0.01 (medium) | 0.8 (med-high) | Prerequisite: "Calculus" depends_on "Algebra" |
| `SUPPORTS` | Evidential | 0.01 (medium) | 0.7 (medium) | Evidence: "Study Results" supports "Hypothesis" |
| `CONTRADICTS` | Evidential | 0.01 (medium) | 0.7 (medium) | Conflict: "New Evidence" contradicts "Old Theory" |
| `ANALOG_TO` | Analogical | 0.02 (fast) | 0.6 (med-low) | Metaphor: "Brain" analog_to "Computer" |
| `EXEMPLIFIES` | Analogical | 0.02 (fast) | 0.6 (med-low) | Example: "Tesla Model 3" exemplifies "Electric Vehicle" |
| `IMPLEMENTED_BY` | Implementation | 0.005 (slow) | 0.8 (med-high) | Code: "Algorithm" implemented_by "QuickSort Function" |
| `MAPS_TO` | Implementation | 0.005 (slow) | 0.8 (med-high) | Synonym: "ML" maps_to "Machine Learning" |
| `CO_OCCURS_WITH` | Statistical | 0.03 (very fast) | 0.5 (low) | Proximity: "Machine" co_occurs_with "Learning" |

### Biological Rationale

- **Structural relationships** (KIND_OF, PART_OF) are fundamental and decay slowly
- **Logical relationships** (PRECEDES, DEPENDS_ON) have medium decay - important but contextual
- **Evidential relationships** (SUPPORTS, CONTRADICTS) decay moderately - evidence can change
- **Associative relationships** (ANALOG_TO, EXEMPLIFIES) decay faster - metaphors are flexible
- **Implementation relationships** (IMPLEMENTED_BY, MAPS_TO) decay slowly - direct mappings are stable
- **Statistical relationships** (CO_OCCURS_WITH) decay fastest - weak correlations fade quickly

### Usage Example

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    RelationalizationEngine,
    RelationType
)

engine = RelationalizationEngine()

# Create taxonomy relationship
pathway = engine.create_relationship(
    source_concept="neural_networks",
    target_concept="machine_learning",
    relation_type=RelationType.KIND_OF,
    confidence=0.9,
    bidirectional=False
)

# Decay rate: 0.005/day (slow decay for structural relationship)
# Initial strength: 0.9 * 0.9 = 0.81 (high confidence scaling)
```

---

## Layer 12: Contextualization

### Context Window Construction

Builds context windows around concepts for reasoning and retrieval:

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    ContextualizationEngine
)

engine = ContextualizationEngine(config={
    'max_context_size': 20,
    'temporal_window_hours': 24
})

# Build context around concept
window = await engine.build_context_window(
    center_concept="machine_learning",
    pathways=existing_pathways,
    min_strength=0.3
)

print(f"Context strength: {window.context_strength}")
print(f"Related concepts: {len(window.related_concepts)}")
print(f"Semantic coherence: {window.semantic_coherence}")
```

### Context Metrics

- **Context Strength**: Average strength of relationships in window (0-1)
- **Semantic Coherence**: Uniformity of relationship categories (higher = more focused)
- **Temporal Window**: Time range for relationship recency filtering

---

## Layer 13: Synthesization

### Knowledge Synthesis

Combines multiple pathways to generate insights:

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    SynthesizationEngine
)

engine = SynthesizationEngine()

# Synthesize knowledge from concept cluster
synthesis = await engine.synthesize_knowledge(
    concepts={"ml", "neural_networks", "deep_learning"},
    pathways=related_pathways
)

print(f"Synthesis confidence: {synthesis.confidence}")
print(f"Supporting relationships: {len(synthesis.supporting_relationships)}")
print(f"Contradicting relationships: {len(synthesis.contradicting_relationships)}")
```

### Synthesis Algorithm

1. Separate SUPPORTS and CONTRADICTS relationships
2. Calculate support strength (mean of supporting pathway strengths)
3. Calculate contradiction penalty (mean of contradicting pathway strengths)
4. Synthesis strength = support - (contradiction * 0.5)
5. Confidence = synthesis_strength * (support_count / total_count)

---

## Layer 14: Reasoning

### Logical Reasoning Chains

Traces multi-hop reasoning paths through knowledge graph:

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    ReasoningEngine
)

engine = ReasoningEngine(config={'max_chain_length': 5})

# Find reasoning chain between concepts
chain = await engine.trace_reasoning_chain(
    start_concept="gradient_descent",
    target_concept="neural_networks",
    pathways=all_pathways,
    max_depth=5
)

if chain:
    print(f"Chain strength: {chain.chain_strength}")
    print(f"Logical consistency: {chain.logical_consistency}")
    print(f"Steps: {len(chain.steps)}")
```

### Consistency Scoring

- **Penalty for contradictions**: Chain with CONTRADICTS = 0.5 consistency
- **Bonus for logical sequences**: DEPENDS_ON and PRECEDES increase consistency
- **Formula**: consistency = base * (1 - contradiction_penalty) + logical_bonus

---

## Layer 15: Consolidation

### 4 Biological Decay Mechanisms

#### 1. Temporal Decay (40% weight)
Time-based weakening following biological forgetting curve:

```python
# Decay calculation
days_inactive = (now - pathway.last_activation).days
base_decay_rate = DECAY_RATES[pathway.relation_type]
temporal_decay = base_decay_rate * days_inactive
# Limited to 50% of current strength to prevent instant collapse
temporal_decay = min(temporal_decay, pathway.strength * 0.5)
```

#### 2. Usage-Based Strengthening (30% weight)
Hebbian learning: "Neurons that fire together, wire together"

```python
# Strengthening calculation
if source_activation > 0.5 and target_activation > 0.5:
    boost = 0.1 * source_activation * target_activation
    usage_factor = min(1.0, pathway.activation_count / 10.0)
    boost *= (1.0 + usage_factor)
    pathway.strength = min(1.0, pathway.strength + boost)
```

#### 3. Semantic Decay (20% weight)
Pathways to irrelevant concepts decay faster:

```python
# Relevance calculation
semantic_importance = (source_activation + target_activation) / 2.0
irrelevance = 1.0 - semantic_importance
semantic_decay = 0.05 * irrelevance
```

#### 4. Confidence Decay (10% weight)
Low-confidence pathways fade faster (uncertain knowledge):

```python
# Confidence penalty
confidence_factor = 1.0 - pathway.confidence
confidence_decay = 0.03 * confidence_factor
```

### Consolidation Process

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    ConsolidationEngine
)

engine = ConsolidationEngine(config={
    'temporal_weight': 0.4,
    'usage_weight': 0.3,
    'semantic_weight': 0.2,
    'confidence_weight': 0.1,
    'removal_threshold': 0.1
})

# Consolidate pathways
metrics = await engine.consolidate_pathways(
    pathways=active_pathways,
    concept_activations=concept_activation_levels
)

print(f"Strengthened: {metrics.pathways_strengthened}")
print(f"Weakened: {metrics.pathways_weakened}")
print(f"Removed: {metrics.pathways_removed}")
print(f"Time: {metrics.consolidation_time:.2f}s")
```

---

## Integrated System Usage

### Full Pipeline Processing

```python
from src.neural_processor.core.enhanced_pathway_mechanisms import (
    EnhancedPathwaySystem
)

# Initialize integrated system
system = EnhancedPathwaySystem(config={
    'max_context_size': 20,
    'max_chain_length': 5,
    'temporal_weight': 0.4,
    'usage_weight': 0.3,
    'semantic_weight': 0.2,
    'confidence_weight': 0.1
})

# Process through all layers
results = await system.process_concept_relationships(
    concepts=concept_nodes,
    pathways=neural_pathways
)

# Access layer-specific results
contexts = results['layer_12_contexts']
syntheses = results['layer_13_syntheses']
reasoning_chains = results['layer_14_reasoning_chains']
consolidation = results['layer_15_consolidation']
```

---

## Performance Characteristics

### Consolidation Performance

Tested with 1,000 pathways:
- **Processing time**: < 5 seconds
- **Memory usage**: ~1 MB for pathway data + indices
- **Parallelizable**: Decay calculations are independent

### Optimization Tips

1. **Batch consolidation**: Run periodically (hourly) vs. per-pathway
2. **Index by relationship type**: Fast category-based retrieval
3. **Prune weak pathways**: Remove strength < 0.1 threshold
4. **Cache context windows**: Reuse for repeated concept access

---

## Integration with Neo4j

### Relationship Handler Compatibility

The enhanced mechanisms integrate with Neo4j via `relationship_handler.py`:

```python
from src.cortex.services.neo4j_handlers.relationship_handler import (
    Neo4jRelationshipHandler,
    ExtendedRelationshipType
)

handler = Neo4jRelationshipHandler()
await handler.initialize()

# Create relationship in Neo4j with enhanced decay
relationship = await handler.create_relationship(
    source_id="concept_a_id",
    target_id="concept_b_id",
    relationship_type=ExtendedRelationshipType.KIND_OF,
    confidence=0.9
)
# Automatically uses DECAY_RATES and INITIAL_STRENGTHS
```

---

## Testing

Comprehensive test suite: `tests/unit/neural_processor/test_enhanced_pathway_mechanisms.py`

**Test Coverage:**
- ✅ All 11 relationship types
- ✅ Decay rate validation
- ✅ Initial strength calculation
- ✅ Context window construction
- ✅ Knowledge synthesis
- ✅ Reasoning chain tracing
- ✅ All 4 decay mechanisms
- ✅ Hebbian strengthening
- ✅ Performance benchmarks
- ✅ Edge cases (empty pathways, disconnected graphs)

**Run tests:**
```bash
pytest tests/unit/neural_processor/test_enhanced_pathway_mechanisms.py -v
```

---

## References

### Biological Inspiration

1. **Hebbian Learning**: Hebb, D. O. (1949). The Organization of Behavior
2. **Forgetting Curve**: Ebbinghaus, H. (1885). Memory: A Contribution to Experimental Psychology
3. **Synaptic Decay**: Clopath, C., et al. (2010). Connectivity reflects coding: A model of voltage-based STDP
4. **Neural Consolidation**: Dudai, Y. (2004). The neurobiology of consolidations

### Implementation Notes

- Decay rates tuned for daily consolidation cycles
- Weights optimized empirically (40/30/20/10 split)
- Removal threshold (0.1) prevents complete decay
- Hebbian factor (0.1) balances strengthening rate

---

## Future Enhancements

1. **Adaptive decay rates**: Learn optimal rates per relationship type
2. **Graph pruning**: Intelligent removal of redundant pathways
3. **Clustering optimization**: Pathway grouping for batch processing
4. **Semantic similarity**: Embedding-based relevance calculation
5. **Temporal patterns**: Detect cyclic activation patterns

---

**File Locations:**
- Implementation: `/src/neural-processor/core/enhanced_pathway_mechanisms.py`
- Tests: `/tests/unit/neural_processor/test_enhanced_pathway_mechanisms.py`
- Integration: `/src/cortex/services/neo4j_handlers/relationship_handler.py`
- Pathway Manager: `/src/neural-processor/core/pathway_manager.py`
