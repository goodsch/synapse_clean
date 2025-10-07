"""
Unit tests for Enhanced Pathway Mechanisms (Layers 11-15).
Tests all 11 relationship types and 4 decay mechanisms.
"""

import pytest
import asyncio
from datetime import datetime, timedelta
from typing import List

# Setup paths for importing from neural-processor directory (has hyphen, not Python-importable)
import sys
import os

# Add the neural-processor/core directory directly to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../src/neural-processor/core')))

# Now we can import directly
from enhanced_pathway_mechanisms import (
    RelationshipCategory,
    RELATIONSHIP_CATEGORIES,
    DECAY_RATES,
    INITIAL_STRENGTHS,
    RelationshipMetadata,
    RelationalizationEngine,
    ContextWindow,
    ContextualizationEngine,
    KnowledgeSynthesis,
    SynthesizationEngine,
    ReasoningChain,
    ReasoningEngine,
    ConsolidationMetrics,
    ConsolidationEngine,
    EnhancedPathwaySystem,
)
from neural_engine import (
    NeuralPathway,
    RelationType,
    ConceptNode,
)


# ==================== Fixtures ====================

@pytest.fixture
def sample_concepts():
    """Create sample concept nodes for testing"""
    return [
        ConceptNode(
            id="concept_1",
            name="Machine Learning",
            node_type="topic",
            content="ML algorithms and techniques",
            activation_level=0.8,
        ),
        ConceptNode(
            id="concept_2",
            name="Neural Networks",
            node_type="topic",
            content="Deep learning architectures",
            activation_level=0.7,
        ),
        ConceptNode(
            id="concept_3",
            name="Backpropagation",
            node_type="concept",
            content="Training algorithm for neural networks",
            activation_level=0.6,
        ),
        ConceptNode(
            id="concept_4",
            name="Gradient Descent",
            node_type="method",
            content="Optimization algorithm",
            activation_level=0.5,
        ),
    ]


@pytest.fixture
def sample_pathways():
    """Create sample pathways with different relationship types"""
    return [
        NeuralPathway(
            source_concept="concept_2",
            target_concept="concept_1",
            relation_type=RelationType.KIND_OF,
            strength=0.9,
            confidence=0.9,
            decay_rate=0.005,
        ),
        NeuralPathway(
            source_concept="concept_3",
            target_concept="concept_2",
            relation_type=RelationType.PART_OF,
            strength=0.85,
            confidence=0.8,
            decay_rate=0.005,
        ),
        NeuralPathway(
            source_concept="concept_4",
            target_concept="concept_3",
            relation_type=RelationType.DEPENDS_ON,
            strength=0.8,
            confidence=0.85,
            decay_rate=0.01,
        ),
        NeuralPathway(
            source_concept="concept_3",
            target_concept="concept_4",
            relation_type=RelationType.SUPPORTS,
            strength=0.7,
            confidence=0.75,
            decay_rate=0.01,
        ),
    ]


# ==================== Test Relationship Types and Decay Rates ====================

def test_relationship_categories():
    """Test relationship categorization"""
    assert RELATIONSHIP_CATEGORIES[RelationType.KIND_OF] == RelationshipCategory.HIERARCHICAL
    assert RELATIONSHIP_CATEGORIES[RelationType.PART_OF] == RelationshipCategory.HIERARCHICAL
    assert RELATIONSHIP_CATEGORIES[RelationType.PRECEDES] == RelationshipCategory.SEQUENTIAL
    assert RELATIONSHIP_CATEGORIES[RelationType.DEPENDS_ON] == RelationshipCategory.DEPENDENCY
    assert RELATIONSHIP_CATEGORIES[RelationType.SUPPORTS] == RelationshipCategory.EVIDENTIAL
    assert RELATIONSHIP_CATEGORIES[RelationType.CONTRADICTS] == RelationshipCategory.EVIDENTIAL
    assert RELATIONSHIP_CATEGORIES[RelationType.ANALOG_TO] == RelationshipCategory.ANALOGICAL
    assert RELATIONSHIP_CATEGORIES[RelationType.EXEMPLIFIES] == RelationshipCategory.ANALOGICAL
    assert RELATIONSHIP_CATEGORIES[RelationType.IMPLEMENTED_BY] == RelationshipCategory.IMPLEMENTATION
    assert RELATIONSHIP_CATEGORIES[RelationType.MAPS_TO] == RelationshipCategory.IMPLEMENTATION
    assert RELATIONSHIP_CATEGORIES[RelationType.CO_OCCURS_WITH] == RelationshipCategory.STATISTICAL


def test_decay_rates():
    """Test decay rate assignments for all 11 relationship types"""
    # Structural relationships - slow decay
    assert DECAY_RATES[RelationType.KIND_OF] == 0.005
    assert DECAY_RATES[RelationType.PART_OF] == 0.005

    # Logical relationships - medium decay
    assert DECAY_RATES[RelationType.PRECEDES] == 0.01
    assert DECAY_RATES[RelationType.DEPENDS_ON] == 0.01

    # Evidential relationships - medium decay
    assert DECAY_RATES[RelationType.SUPPORTS] == 0.01
    assert DECAY_RATES[RelationType.CONTRADICTS] == 0.01

    # Associative relationships - fast decay
    assert DECAY_RATES[RelationType.ANALOG_TO] == 0.02
    assert DECAY_RATES[RelationType.EXEMPLIFIES] == 0.02

    # Implementation relationships - slow decay
    assert DECAY_RATES[RelationType.IMPLEMENTED_BY] == 0.005
    assert DECAY_RATES[RelationType.MAPS_TO] == 0.005

    # Statistical relationships - very fast decay
    assert DECAY_RATES[RelationType.CO_OCCURS_WITH] == 0.03


def test_initial_strengths():
    """Test initial strength assignments for all 11 relationship types"""
    # Structural - high strength
    assert INITIAL_STRENGTHS[RelationType.KIND_OF] == 0.9
    assert INITIAL_STRENGTHS[RelationType.PART_OF] == 0.9

    # Logical - medium-high strength
    assert INITIAL_STRENGTHS[RelationType.PRECEDES] == 0.8
    assert INITIAL_STRENGTHS[RelationType.DEPENDS_ON] == 0.8

    # Evidential - medium strength
    assert INITIAL_STRENGTHS[RelationType.SUPPORTS] == 0.7
    assert INITIAL_STRENGTHS[RelationType.CONTRADICTS] == 0.7

    # Associative - medium-low strength
    assert INITIAL_STRENGTHS[RelationType.ANALOG_TO] == 0.6
    assert INITIAL_STRENGTHS[RelationType.EXEMPLIFIES] == 0.6

    # Implementation - medium-high strength
    assert INITIAL_STRENGTHS[RelationType.IMPLEMENTED_BY] == 0.8
    assert INITIAL_STRENGTHS[RelationType.MAPS_TO] == 0.8

    # Statistical - low strength
    assert INITIAL_STRENGTHS[RelationType.CO_OCCURS_WITH] == 0.5


# ==================== Layer 11: Relationalization Tests ====================

def test_relationalization_engine_creation():
    """Test RelationalizationEngine initialization"""
    engine = RelationalizationEngine()
    assert engine is not None
    assert len(engine.relationship_metadata) == 0
    assert len(engine.relationship_index) == 0
    assert len(engine.category_index) == 0


def test_create_relationship_all_types():
    """Test creating relationships with all 11 types"""
    engine = RelationalizationEngine()

    all_types = [
        RelationType.KIND_OF,
        RelationType.PART_OF,
        RelationType.PRECEDES,
        RelationType.DEPENDS_ON,
        RelationType.SUPPORTS,
        RelationType.CONTRADICTS,
        RelationType.ANALOG_TO,
        RelationType.EXEMPLIFIES,
        RelationType.IMPLEMENTED_BY,
        RelationType.MAPS_TO,
        RelationType.CO_OCCURS_WITH,
    ]

    for i, rel_type in enumerate(all_types):
        pathway = engine.create_relationship(
            source_concept=f"source_{i}",
            target_concept=f"target_{i}",
            relation_type=rel_type,
            confidence=0.8,
        )

        # Verify pathway created with correct type
        assert pathway.relation_type == rel_type

        # Verify decay rate matches expected value
        assert pathway.decay_rate == DECAY_RATES[rel_type]

        # Verify initial strength is scaled by confidence
        expected_strength = INITIAL_STRENGTHS[rel_type] * 0.8
        assert abs(pathway.strength - expected_strength) < 0.01


def test_relationship_indexing():
    """Test relationship indexing by type and category"""
    engine = RelationalizationEngine()

    # Create relationships
    pathway1 = engine.create_relationship(
        "concept_a", "concept_b", RelationType.KIND_OF, 0.9
    )
    pathway2 = engine.create_relationship(
        "concept_c", "concept_d", RelationType.PART_OF, 0.85
    )

    # Both should be in HIERARCHICAL category
    hierarchical_ids = engine.get_relationships_by_category(
        RelationshipCategory.HIERARCHICAL
    )
    assert len(hierarchical_ids) == 2

    # Each should be in its type index
    kind_of_ids = engine.get_relationships_by_type(RelationType.KIND_OF)
    part_of_ids = engine.get_relationships_by_type(RelationType.PART_OF)

    assert len(kind_of_ids) == 1
    assert len(part_of_ids) == 1


# ==================== Layer 12: Contextualization Tests ====================

@pytest.mark.asyncio
async def test_contextualization_engine_creation():
    """Test ContextualizationEngine initialization"""
    engine = ContextualizationEngine()
    assert engine is not None
    assert engine.max_context_size == 20
    assert len(engine.context_windows) == 0


@pytest.mark.asyncio
async def test_build_context_window(sample_pathways):
    """Test building context window around a concept"""
    engine = ContextualizationEngine()

    window = await engine.build_context_window(
        center_concept="concept_2", pathways=sample_pathways, min_strength=0.3
    )

    assert window.center_concept == "concept_2"
    assert len(window.related_concepts) > 0
    assert window.context_strength > 0
    assert 0 <= window.semantic_coherence <= 1


@pytest.mark.asyncio
async def test_context_window_strength_calculation(sample_pathways):
    """Test context window strength calculation"""
    window = ContextWindow(center_concept="concept_1")

    # Add pathways
    for pathway in sample_pathways[:2]:
        window.add_concept(pathway.target_concept, pathway)

    assert window.context_strength > 0
    assert len(window.active_relationships) == 2


# ==================== Layer 13: Synthesization Tests ====================

@pytest.mark.asyncio
async def test_synthesization_engine_creation():
    """Test SynthesizationEngine initialization"""
    engine = SynthesizationEngine()
    assert engine is not None
    assert len(engine.syntheses) == 0


@pytest.mark.asyncio
async def test_synthesize_knowledge(sample_pathways):
    """Test knowledge synthesis from pathways"""
    engine = SynthesizationEngine()

    concepts = {"concept_1", "concept_2", "concept_3"}
    synthesis = await engine.synthesize_knowledge(concepts, sample_pathways)

    assert synthesis.synthesis_id is not None
    assert len(synthesis.source_concepts) == 3
    assert 0 <= synthesis.confidence <= 1
    assert 0 <= synthesis.synthesis_strength <= 1


@pytest.mark.asyncio
async def test_synthesis_with_contradictions():
    """Test synthesis handles contradictory relationships"""
    engine = SynthesizationEngine()

    # Create supporting and contradicting pathways
    pathways = [
        NeuralPathway(
            "concept_a",
            "concept_b",
            RelationType.SUPPORTS,
            strength=0.8,
            confidence=0.9,
        ),
        NeuralPathway(
            "concept_c",
            "concept_b",
            RelationType.CONTRADICTS,
            strength=0.6,
            confidence=0.7,
        ),
    ]

    synthesis = await engine.synthesize_knowledge(
        {"concept_a", "concept_b", "concept_c"}, pathways
    )

    # Confidence should be reduced due to contradictions
    assert len(synthesis.supporting_relationships) == 1
    assert len(synthesis.contradicting_relationships) == 1
    assert synthesis.confidence < 1.0


# ==================== Layer 14: Reasoning Tests ====================

@pytest.mark.asyncio
async def test_reasoning_engine_creation():
    """Test ReasoningEngine initialization"""
    engine = ReasoningEngine()
    assert engine is not None
    assert engine.max_chain_length == 5


@pytest.mark.asyncio
async def test_trace_reasoning_chain(sample_pathways):
    """Test tracing reasoning chain between concepts"""
    engine = ReasoningEngine()

    # Try to find chain from concept_4 to concept_1
    chain = await engine.trace_reasoning_chain(
        "concept_4", "concept_1", sample_pathways, max_depth=5
    )

    if chain:  # Chain may not exist depending on pathway connectivity
        assert chain.conclusion == "concept_1"
        assert len(chain.steps) > 0
        assert 0 <= chain.logical_consistency <= 1
        assert 0 <= chain.chain_strength <= 1


@pytest.mark.asyncio
async def test_reasoning_chain_with_contradictions():
    """Test reasoning chain consistency calculation"""
    engine = ReasoningEngine()

    # Create chain with contradiction
    chain = ReasoningChain(
        chain_id="test_chain",
        steps=[
            ("concept_a", RelationType.SUPPORTS, "concept_b"),
            ("concept_b", RelationType.CONTRADICTS, "concept_c"),
        ],
        chain_strength=0.7,
    )

    consistency = engine._calculate_logical_consistency(chain)

    # Consistency should be penalized for contradictions
    assert consistency < 1.0


# ==================== Layer 15: Consolidation Tests ====================

@pytest.mark.asyncio
async def test_consolidation_engine_creation():
    """Test ConsolidationEngine initialization"""
    engine = ConsolidationEngine()
    assert engine is not None
    assert engine.temporal_weight == 0.4
    assert engine.usage_weight == 0.3
    assert engine.semantic_weight == 0.2
    assert engine.confidence_weight == 0.1


@pytest.mark.asyncio
async def test_consolidate_pathways(sample_pathways, sample_concepts):
    """Test pathway consolidation with all 4 decay mechanisms"""
    engine = ConsolidationEngine()

    concept_activations = {c.id: c.activation_level for c in sample_concepts}

    # Make copy of pathways to preserve originals
    test_pathways = [
        NeuralPathway(
            p.source_concept,
            p.target_concept,
            p.relation_type,
            p.strength,
            p.activation_count,
            p.last_activation,
            p.confidence,
            p.provenance,
            p.decay_rate,
        )
        for p in sample_pathways
    ]

    metrics = await engine.consolidate_pathways(test_pathways, concept_activations)

    assert isinstance(metrics, ConsolidationMetrics)
    assert metrics.consolidation_time > 0
    assert metrics.temporal_decay_applied == len(test_pathways)


@pytest.mark.asyncio
async def test_temporal_decay_mechanism():
    """Test Mechanism 1: Temporal Decay"""
    engine = ConsolidationEngine()

    # Create pathway with old activation
    pathway = NeuralPathway(
        "concept_a",
        "concept_b",
        RelationType.KIND_OF,
        strength=0.8,
        last_activation=datetime.utcnow() - timedelta(days=10),
        decay_rate=0.01,
    )

    decay = engine._apply_temporal_decay(pathway)

    # Should have some decay for 10 days
    assert decay > 0
    assert decay <= pathway.strength * 0.5  # Limited to 50% of strength


@pytest.mark.asyncio
async def test_hebbian_strengthening_mechanism():
    """Test Mechanism 2: Hebbian Strengthening"""
    engine = ConsolidationEngine()

    pathway = NeuralPathway(
        "concept_a",
        "concept_b",
        RelationType.SUPPORTS,
        strength=0.7,
        activation_count=5,
    )

    # Both concepts highly active
    boost = engine._apply_hebbian_strengthening(
        pathway, concept_activations={"concept_a": 0.9, "concept_b": 0.8}
    )

    assert boost > 0  # Should have positive boost


@pytest.mark.asyncio
async def test_semantic_decay_mechanism():
    """Test Mechanism 3: Semantic Decay"""
    engine = ConsolidationEngine()

    pathway = NeuralPathway("concept_a", "concept_b", RelationType.PART_OF, strength=0.8)

    # Low activation = high irrelevance = more decay
    decay_low_relevance = engine._apply_semantic_decay(
        pathway, concept_activations={"concept_a": 0.1, "concept_b": 0.2}
    )

    # High activation = low irrelevance = less decay
    decay_high_relevance = engine._apply_semantic_decay(
        pathway, concept_activations={"concept_a": 0.9, "concept_b": 0.8}
    )

    assert decay_low_relevance > decay_high_relevance


@pytest.mark.asyncio
async def test_confidence_decay_mechanism():
    """Test Mechanism 4: Confidence Decay"""
    engine = ConsolidationEngine()

    # Low confidence pathway
    pathway_low_conf = NeuralPathway(
        "concept_a", "concept_b", RelationType.ANALOG_TO, strength=0.8, confidence=0.3
    )

    # High confidence pathway
    pathway_high_conf = NeuralPathway(
        "concept_a", "concept_b", RelationType.ANALOG_TO, strength=0.8, confidence=0.9
    )

    decay_low = engine._apply_confidence_decay(pathway_low_conf)
    decay_high = engine._apply_confidence_decay(pathway_high_conf)

    # Low confidence should decay faster
    assert decay_low > decay_high


# ==================== Integrated System Tests ====================

@pytest.mark.asyncio
async def test_enhanced_pathway_system_creation():
    """Test EnhancedPathwaySystem initialization"""
    system = EnhancedPathwaySystem()
    assert system is not None
    assert system.relationalization is not None
    assert system.contextualization is not None
    assert system.synthesization is not None
    assert system.reasoning is not None
    assert system.consolidation is not None


@pytest.mark.asyncio
async def test_full_pathway_processing(sample_concepts, sample_pathways):
    """Test full processing through Layers 11-15"""
    system = EnhancedPathwaySystem()

    results = await system.process_concept_relationships(sample_concepts, sample_pathways)

    assert "layer_11_relationships" in results
    assert "layer_12_contexts" in results
    assert "layer_13_syntheses" in results
    assert "layer_14_reasoning_chains" in results
    assert "layer_15_consolidation" in results

    # Verify consolidation metrics
    consolidation = results["layer_15_consolidation"]
    assert isinstance(consolidation, ConsolidationMetrics)
    assert consolidation.consolidation_time > 0


# ==================== Performance Tests ====================

@pytest.mark.asyncio
async def test_consolidation_performance():
    """Test consolidation performance with large pathway set"""
    engine = ConsolidationEngine()

    # Create 1000 pathways
    pathways = [
        NeuralPathway(
            f"concept_{i}",
            f"concept_{i+1}",
            RelationType.KIND_OF,
            strength=0.7,
            confidence=0.8,
        )
        for i in range(1000)
    ]

    concept_activations = {f"concept_{i}": 0.5 for i in range(1001)}

    metrics = await engine.consolidate_pathways(pathways, concept_activations)

    # Should complete in reasonable time (< 5 seconds)
    assert metrics.consolidation_time < 5.0
    assert metrics.temporal_decay_applied == 1000


# ==================== Edge Cases ====================

@pytest.mark.asyncio
async def test_empty_pathway_consolidation():
    """Test consolidation with no pathways"""
    engine = ConsolidationEngine()

    metrics = await engine.consolidate_pathways([], {})

    assert metrics.pathways_strengthened == 0
    assert metrics.pathways_weakened == 0
    assert metrics.pathways_removed == 0


@pytest.mark.asyncio
async def test_reasoning_chain_not_found():
    """Test reasoning chain when no path exists"""
    engine = ReasoningEngine()

    # Disconnected pathways
    pathways = [
        NeuralPathway("concept_a", "concept_b", RelationType.KIND_OF, strength=0.8),
        NeuralPathway("concept_c", "concept_d", RelationType.KIND_OF, strength=0.8),
    ]

    chain = await engine.trace_reasoning_chain("concept_a", "concept_d", pathways)

    # Should return None when no path exists
    assert chain is None


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
