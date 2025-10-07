"""
Enhanced Pathway Mechanisms - Layers 11-15 Implementation
Implements comprehensive relationship types with biological-inspired decay mechanisms.

This module provides:
- Layer 11: Relationalization (11 relationship types)
- Layer 12: Contextualization (context building)
- Layer 13: Synthesization (knowledge synthesis)
- Layer 14: Reasoning (logical reasoning)
- Layer 15: Consolidation (memory consolidation)
"""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Set, Tuple
from dataclasses import dataclass, field
from collections import defaultdict, Counter
from enum import Enum
import numpy as np

# Use try/except for imports to support both relative and absolute imports
try:
    from .neural_engine import NeuralPathway, RelationType, ConceptNode
except ImportError:
    # Fallback for direct file execution or test imports
    import sys
    import os
    sys.path.insert(0, os.path.dirname(__file__))
    from neural_engine import NeuralPathway, RelationType, ConceptNode

logger = logging.getLogger(__name__)


# ==================== Relationship Type Categorization ====================

class RelationshipCategory(Enum):
    """High-level categorization of relationship types"""
    HIERARCHICAL = "hierarchical"      # KIND_OF, PART_OF
    SEQUENTIAL = "sequential"          # PRECEDES
    DEPENDENCY = "dependency"          # DEPENDS_ON
    EVIDENTIAL = "evidential"          # SUPPORTS, CONTRADICTS
    ANALOGICAL = "analogical"          # ANALOG_TO, EXEMPLIFIES
    IMPLEMENTATION = "implementation"   # IMPLEMENTED_BY, MAPS_TO
    STATISTICAL = "statistical"        # CO_OCCURS_WITH


# Mapping relationship types to categories
RELATIONSHIP_CATEGORIES = {
    RelationType.KIND_OF: RelationshipCategory.HIERARCHICAL,
    RelationType.PART_OF: RelationshipCategory.HIERARCHICAL,
    RelationType.PRECEDES: RelationshipCategory.SEQUENTIAL,
    RelationType.DEPENDS_ON: RelationshipCategory.DEPENDENCY,
    RelationType.SUPPORTS: RelationshipCategory.EVIDENTIAL,
    RelationType.CONTRADICTS: RelationshipCategory.EVIDENTIAL,
    RelationType.ANALOG_TO: RelationshipCategory.ANALOGICAL,
    RelationType.EXEMPLIFIES: RelationshipCategory.ANALOGICAL,
    RelationType.IMPLEMENTED_BY: RelationshipCategory.IMPLEMENTATION,
    RelationType.MAPS_TO: RelationshipCategory.IMPLEMENTATION,
    RelationType.CO_OCCURS_WITH: RelationshipCategory.STATISTICAL,
}


# Decay rates optimized for biological realism (per day)
DECAY_RATES = {
    RelationType.KIND_OF: 0.005,           # Very slow - structural
    RelationType.PART_OF: 0.005,           # Very slow - structural
    RelationType.PRECEDES: 0.01,           # Medium - logical sequence
    RelationType.DEPENDS_ON: 0.01,         # Medium - logical dependency
    RelationType.SUPPORTS: 0.01,           # Medium - evidence
    RelationType.CONTRADICTS: 0.01,        # Medium - conflict
    RelationType.ANALOG_TO: 0.02,          # Fast - associative
    RelationType.EXEMPLIFIES: 0.02,        # Fast - associative
    RelationType.IMPLEMENTED_BY: 0.005,    # Very slow - direct mapping
    RelationType.MAPS_TO: 0.005,           # Very slow - direct mapping
    RelationType.CO_OCCURS_WITH: 0.03,     # Very fast - statistical
}


# Initial strength values by relationship type
INITIAL_STRENGTHS = {
    RelationType.KIND_OF: 0.9,            # High - taxonomic
    RelationType.PART_OF: 0.9,            # High - compositional
    RelationType.PRECEDES: 0.8,           # Medium-high - temporal
    RelationType.DEPENDS_ON: 0.8,         # Medium-high - prerequisite
    RelationType.SUPPORTS: 0.7,           # Medium - positive evidence
    RelationType.CONTRADICTS: 0.7,        # Medium - negative evidence
    RelationType.ANALOG_TO: 0.6,          # Medium-low - metaphorical
    RelationType.EXEMPLIFIES: 0.6,        # Medium-low - exemplification
    RelationType.IMPLEMENTED_BY: 0.8,     # Medium-high - implementation
    RelationType.MAPS_TO: 0.8,            # Medium-high - synonym
    RelationType.CO_OCCURS_WITH: 0.5,     # Low - statistical
}


# ==================== Layer 11: Relationalization ====================

@dataclass
class RelationshipMetadata:
    """Metadata for relationship tracking and optimization"""
    relationship_type: RelationType
    category: RelationshipCategory
    decay_rate: float
    initial_strength: float
    bidirectional: bool = False
    temporal_ordering: Optional[int] = None
    evidence_count: int = 1
    semantic_similarity: float = 0.0
    usage_frequency: int = 0
    created_at: datetime = field(default_factory=datetime.utcnow)
    updated_at: datetime = field(default_factory=datetime.utcnow)


class RelationalizationEngine:
    """
    Layer 11: Relationalization
    Maps all 11 relationship types with appropriate decay rates and categories.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.relationship_metadata: Dict[str, RelationshipMetadata] = {}
        self.relationship_index: Dict[RelationType, Set[str]] = defaultdict(set)
        self.category_index: Dict[RelationshipCategory, Set[str]] = defaultdict(set)

    def create_relationship(
        self,
        source_concept: str,
        target_concept: str,
        relation_type: RelationType,
        confidence: float = 0.8,
        bidirectional: bool = False,
        evidence_count: int = 1,
        semantic_similarity: float = 0.0
    ) -> NeuralPathway:
        """
        Create relationship with appropriate settings for type.

        Args:
            source_concept: Source concept ID
            target_concept: Target concept ID
            relation_type: One of 11 relationship types
            confidence: Confidence score (0-1)
            bidirectional: Whether relationship works both ways
            evidence_count: Number of evidence pieces supporting relationship
            semantic_similarity: Semantic similarity score between concepts

        Returns:
            Configured NeuralPathway
        """
        # Get type-specific configuration
        decay_rate = DECAY_RATES[relation_type]
        initial_strength = INITIAL_STRENGTHS[relation_type] * confidence
        category = RELATIONSHIP_CATEGORIES[relation_type]

        # Create pathway
        pathway = NeuralPathway(
            source_concept=source_concept,
            target_concept=target_concept,
            relation_type=relation_type,
            strength=initial_strength,
            confidence=confidence,
            decay_rate=decay_rate,
            provenance=[f"relationship_type:{relation_type.value}"]
        )

        # Store metadata
        pathway_id = f"{source_concept}:{relation_type.value}:{target_concept}"
        metadata = RelationshipMetadata(
            relationship_type=relation_type,
            category=category,
            decay_rate=decay_rate,
            initial_strength=initial_strength,
            bidirectional=bidirectional,
            evidence_count=evidence_count,
            semantic_similarity=semantic_similarity
        )

        self.relationship_metadata[pathway_id] = metadata
        self.relationship_index[relation_type].add(pathway_id)
        self.category_index[category].add(pathway_id)

        logger.debug(
            f"Created {relation_type.value} relationship: "
            f"{source_concept} -> {target_concept} "
            f"(strength: {initial_strength:.2f}, decay: {decay_rate})"
        )

        return pathway

    def get_relationships_by_category(
        self,
        category: RelationshipCategory
    ) -> List[str]:
        """Get all relationship IDs in a category"""
        return list(self.category_index.get(category, set()))

    def get_relationships_by_type(
        self,
        relation_type: RelationType
    ) -> List[str]:
        """Get all relationship IDs of a specific type"""
        return list(self.relationship_index.get(relation_type, set()))

    def update_relationship_usage(self, pathway_id: str):
        """Update relationship usage statistics"""
        if pathway_id in self.relationship_metadata:
            metadata = self.relationship_metadata[pathway_id]
            metadata.usage_frequency += 1
            metadata.updated_at = datetime.utcnow()


# ==================== Layer 12: Contextualization ====================

@dataclass
class ContextWindow:
    """Context window for relationship contextualization"""
    center_concept: str
    related_concepts: Set[str] = field(default_factory=set)
    active_relationships: List[NeuralPathway] = field(default_factory=list)
    context_strength: float = 0.0
    temporal_window: timedelta = field(default_factory=lambda: timedelta(hours=24))
    semantic_coherence: float = 0.0

    def add_concept(self, concept_id: str, pathway: NeuralPathway):
        """Add concept to context window"""
        self.related_concepts.add(concept_id)
        self.active_relationships.append(pathway)
        self._update_context_strength()

    def _update_context_strength(self):
        """Calculate overall context strength"""
        if not self.active_relationships:
            self.context_strength = 0.0
            return

        strengths = [p.current_strength for p in self.active_relationships]
        self.context_strength = np.mean(strengths)


class ContextualizationEngine:
    """
    Layer 12: Contextualization
    Builds context windows around concepts for reasoning.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.context_windows: Dict[str, ContextWindow] = {}
        self.max_context_size = self.config.get('max_context_size', 20)
        self.temporal_window = timedelta(
            hours=self.config.get('temporal_window_hours', 24)
        )

    async def build_context_window(
        self,
        center_concept: str,
        pathways: List[NeuralPathway],
        min_strength: float = 0.3
    ) -> ContextWindow:
        """
        Build context window around a concept.

        Args:
            center_concept: Central concept ID
            pathways: Available pathways
            min_strength: Minimum strength threshold

        Returns:
            ContextWindow with relevant concepts and relationships
        """
        window = ContextWindow(
            center_concept=center_concept,
            temporal_window=self.temporal_window
        )

        # Find directly connected concepts
        for pathway in pathways:
            if pathway.current_strength < min_strength:
                continue

            if pathway.source_concept == center_concept:
                window.add_concept(pathway.target_concept, pathway)
            elif pathway.target_concept == center_concept:
                window.add_concept(pathway.source_concept, pathway)

        # Calculate semantic coherence
        window.semantic_coherence = self._calculate_semantic_coherence(window)

        self.context_windows[center_concept] = window

        logger.debug(
            f"Built context window for {center_concept}: "
            f"{len(window.related_concepts)} concepts, "
            f"strength: {window.context_strength:.2f}"
        )

        return window

    def _calculate_semantic_coherence(self, window: ContextWindow) -> float:
        """Calculate semantic coherence of context window"""
        if len(window.active_relationships) < 2:
            return 1.0

        # Group by relationship category
        category_distribution = Counter([
            RELATIONSHIP_CATEGORIES[p.relation_type]
            for p in window.active_relationships
        ])

        # Higher coherence when relationships are from similar categories
        num_categories = len(category_distribution)
        coherence = 1.0 / num_categories if num_categories > 0 else 0.0

        return coherence


# ==================== Layer 13: Synthesization ====================

@dataclass
class KnowledgeSynthesis:
    """Synthesized knowledge from multiple pathways"""
    synthesis_id: str
    source_concepts: Set[str] = field(default_factory=set)
    synthesized_insights: List[str] = field(default_factory=list)
    confidence: float = 0.0
    supporting_relationships: List[NeuralPathway] = field(default_factory=list)
    contradicting_relationships: List[NeuralPathway] = field(default_factory=list)
    synthesis_strength: float = 0.0
    created_at: datetime = field(default_factory=datetime.utcnow)


class SynthesizationEngine:
    """
    Layer 13: Synthesization
    Synthesizes knowledge from multiple pathways and relationships.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.syntheses: Dict[str, KnowledgeSynthesis] = {}

    async def synthesize_knowledge(
        self,
        concepts: Set[str],
        pathways: List[NeuralPathway]
    ) -> KnowledgeSynthesis:
        """
        Synthesize knowledge from concept cluster and pathways.

        Args:
            concepts: Set of related concept IDs
            pathways: Pathways connecting concepts

        Returns:
            KnowledgeSynthesis with insights and confidence
        """
        synthesis_id = f"synthesis_{hash(frozenset(concepts))}"

        # Separate supporting and contradicting relationships
        supporting = [
            p for p in pathways
            if p.relation_type in [RelationType.SUPPORTS, RelationType.KIND_OF, RelationType.PART_OF]
        ]
        contradicting = [
            p for p in pathways
            if p.relation_type == RelationType.CONTRADICTS
        ]

        # Calculate synthesis strength
        support_strength = np.mean([p.current_strength for p in supporting]) if supporting else 0.0
        contradict_strength = np.mean([p.current_strength for p in contradicting]) if contradicting else 0.0
        synthesis_strength = max(0.0, support_strength - (contradict_strength * 0.5))

        # Calculate confidence
        confidence = synthesis_strength * (len(supporting) / (len(supporting) + len(contradicting) + 1))

        synthesis = KnowledgeSynthesis(
            synthesis_id=synthesis_id,
            source_concepts=concepts,
            supporting_relationships=supporting,
            contradicting_relationships=contradicting,
            synthesis_strength=synthesis_strength,
            confidence=confidence
        )

        self.syntheses[synthesis_id] = synthesis

        logger.debug(
            f"Synthesized knowledge from {len(concepts)} concepts: "
            f"strength={synthesis_strength:.2f}, confidence={confidence:.2f}"
        )

        return synthesis


# ==================== Layer 14: Reasoning ====================

@dataclass
class ReasoningChain:
    """Chain of logical reasoning through pathways"""
    chain_id: str
    steps: List[Tuple[str, RelationType, str]] = field(default_factory=list)
    chain_strength: float = 0.0
    logical_consistency: float = 0.0
    conclusion: Optional[str] = None


class ReasoningEngine:
    """
    Layer 14: Reasoning
    Performs logical reasoning through relationship chains.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.reasoning_chains: Dict[str, ReasoningChain] = {}
        self.max_chain_length = self.config.get('max_chain_length', 5)

    async def trace_reasoning_chain(
        self,
        start_concept: str,
        target_concept: str,
        pathways: List[NeuralPathway],
        max_depth: int = None
    ) -> Optional[ReasoningChain]:
        """
        Trace logical reasoning chain from start to target concept.

        Args:
            start_concept: Starting concept ID
            target_concept: Target concept ID
            pathways: Available pathways
            max_depth: Maximum chain depth

        Returns:
            ReasoningChain if path found, None otherwise
        """
        max_depth = max_depth or self.max_chain_length

        # Build adjacency map
        adjacency = defaultdict(list)
        for pathway in pathways:
            adjacency[pathway.source_concept].append(
                (pathway.target_concept, pathway.relation_type, pathway.current_strength)
            )

        # BFS to find chain
        queue = [(start_concept, [], 1.0)]
        visited = {start_concept}

        while queue:
            current, path, strength = queue.pop(0)

            if current == target_concept:
                # Found chain
                chain_id = f"chain_{start_concept}_{target_concept}"
                chain = ReasoningChain(
                    chain_id=chain_id,
                    steps=path,
                    chain_strength=strength,
                    conclusion=target_concept
                )
                chain.logical_consistency = self._calculate_logical_consistency(chain)

                self.reasoning_chains[chain_id] = chain

                logger.debug(
                    f"Found reasoning chain: {start_concept} -> {target_concept} "
                    f"({len(path)} steps, strength: {strength:.2f})"
                )

                return chain

            if len(path) >= max_depth:
                continue

            for next_concept, rel_type, pathway_strength in adjacency[current]:
                if next_concept not in visited:
                    visited.add(next_concept)
                    new_path = path + [(current, rel_type, next_concept)]
                    new_strength = strength * pathway_strength
                    queue.append((next_concept, new_path, new_strength))

        return None

    def _calculate_logical_consistency(self, chain: ReasoningChain) -> float:
        """Calculate logical consistency of reasoning chain"""
        if not chain.steps:
            return 0.0

        # Check for contradictions in chain
        relation_types = [step[1] for step in chain.steps]
        has_contradiction = RelationType.CONTRADICTS in relation_types

        # Penalize contradictions
        consistency = 1.0 if not has_contradiction else 0.5

        # Bonus for logical sequences (DEPENDS_ON, PRECEDES)
        logical_types = {RelationType.DEPENDS_ON, RelationType.PRECEDES}
        logical_count = sum(1 for rt in relation_types if rt in logical_types)
        consistency += (logical_count / len(relation_types)) * 0.2

        return min(1.0, consistency)


# ==================== Layer 15: Consolidation ====================

@dataclass
class ConsolidationMetrics:
    """Metrics from memory consolidation process"""
    pathways_strengthened: int = 0
    pathways_weakened: int = 0
    pathways_removed: int = 0
    average_strength_before: float = 0.0
    average_strength_after: float = 0.0
    consolidation_time: float = 0.0
    temporal_decay_applied: int = 0
    hebbian_strengthening_applied: int = 0
    semantic_decay_applied: int = 0
    confidence_decay_applied: int = 0


class ConsolidationEngine:
    """
    Layer 15: Consolidation
    Memory consolidation with 4 biological decay mechanisms.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}

        # Decay mechanism weights
        self.temporal_weight = self.config.get('temporal_weight', 0.4)
        self.usage_weight = self.config.get('usage_weight', 0.3)
        self.semantic_weight = self.config.get('semantic_weight', 0.2)
        self.confidence_weight = self.config.get('confidence_weight', 0.1)

        # Thresholds
        self.removal_threshold = self.config.get('removal_threshold', 0.1)
        self.strengthening_threshold = self.config.get('strengthening_threshold', 0.7)

    async def consolidate_pathways(
        self,
        pathways: List[NeuralPathway],
        concept_activations: Dict[str, float]
    ) -> ConsolidationMetrics:
        """
        Consolidate pathways using 4 biological decay mechanisms.

        Mechanisms:
        1. Temporal Decay: Time-based weakening
        2. Usage-Based Strengthening: Hebbian learning
        3. Semantic Decay: Relevance-based weakening
        4. Confidence Decay: Uncertainty-based weakening

        Args:
            pathways: List of pathways to consolidate
            concept_activations: Current activation levels per concept

        Returns:
            ConsolidationMetrics with statistics
        """
        start_time = datetime.utcnow()
        metrics = ConsolidationMetrics()

        # Calculate average strength before
        metrics.average_strength_before = np.mean([p.current_strength for p in pathways])

        pathways_to_remove = []

        for pathway in pathways:
            original_strength = pathway.strength

            # 1. Temporal Decay
            temporal_decay = self._apply_temporal_decay(pathway)
            metrics.temporal_decay_applied += 1

            # 2. Usage-Based Strengthening (Hebbian)
            if pathway.activation_count > 0:
                hebbian_boost = self._apply_hebbian_strengthening(
                    pathway,
                    concept_activations
                )
                pathway.strength += hebbian_boost
                metrics.hebbian_strengthening_applied += 1

            # 3. Semantic Decay
            semantic_decay = self._apply_semantic_decay(
                pathway,
                concept_activations
            )
            metrics.semantic_decay_applied += 1

            # 4. Confidence Decay
            confidence_decay = self._apply_confidence_decay(pathway)
            metrics.confidence_decay_applied += 1

            # Combine all decay mechanisms
            total_decay = (
                temporal_decay * self.temporal_weight +
                semantic_decay * self.semantic_weight +
                confidence_decay * self.confidence_weight
            )

            # Apply combined decay
            pathway.strength = max(0.0, pathway.strength - total_decay)

            # Track changes
            if pathway.strength > original_strength:
                metrics.pathways_strengthened += 1
            elif pathway.strength < original_strength:
                metrics.pathways_weakened += 1

            # Mark for removal if too weak
            if pathway.strength < self.removal_threshold:
                pathways_to_remove.append(pathway)

        # Remove weak pathways
        for pathway in pathways_to_remove:
            pathways.remove(pathway)
        metrics.pathways_removed = len(pathways_to_remove)

        # Calculate average strength after
        if pathways:
            metrics.average_strength_after = np.mean([p.strength for p in pathways])

        # Consolidation time
        metrics.consolidation_time = (datetime.utcnow() - start_time).total_seconds()

        logger.info(
            f"Consolidation complete: "
            f"strengthened={metrics.pathways_strengthened}, "
            f"weakened={metrics.pathways_weakened}, "
            f"removed={metrics.pathways_removed}, "
            f"time={metrics.consolidation_time:.2f}s"
        )

        return metrics

    def _apply_temporal_decay(self, pathway: NeuralPathway) -> float:
        """
        Mechanism 1: Temporal Decay
        Pathways decay over time if not activated.
        """
        days_since_activation = (datetime.utcnow() - pathway.last_activation).days
        decay_amount = pathway.decay_rate * days_since_activation

        # Limit decay to prevent instant collapse
        return min(decay_amount, pathway.strength * 0.5)

    def _apply_hebbian_strengthening(
        self,
        pathway: NeuralPathway,
        concept_activations: Dict[str, float]
    ) -> float:
        """
        Mechanism 2: Usage-Based Strengthening (Hebbian Learning)
        "Neurons that fire together, wire together"
        """
        source_activation = concept_activations.get(pathway.source_concept, 0.0)
        target_activation = concept_activations.get(pathway.target_concept, 0.0)

        # Both concepts must be active for strengthening
        if source_activation > 0.5 and target_activation > 0.5:
            # Proportional to activation levels and usage
            boost = 0.1 * source_activation * target_activation
            # Scale by activation count (frequently used = stronger boost)
            usage_factor = min(1.0, pathway.activation_count / 10.0)
            return boost * usage_factor

        return 0.0

    def _apply_semantic_decay(
        self,
        pathway: NeuralPathway,
        concept_activations: Dict[str, float]
    ) -> float:
        """
        Mechanism 3: Semantic Decay
        Pathways to less relevant concepts decay faster.
        """
        source_activation = concept_activations.get(pathway.source_concept, 0.0)
        target_activation = concept_activations.get(pathway.target_concept, 0.0)

        # Average activation level indicates semantic relevance
        relevance = (source_activation + target_activation) / 2.0

        # Higher irrelevance = faster decay
        irrelevance = 1.0 - relevance
        semantic_decay = 0.05 * irrelevance

        return semantic_decay

    def _apply_confidence_decay(self, pathway: NeuralPathway) -> float:
        """
        Mechanism 4: Confidence Decay
        Low-confidence pathways decay faster.
        """
        # Lower confidence = faster decay
        confidence_factor = 1.0 - pathway.confidence
        confidence_decay = 0.03 * confidence_factor

        return confidence_decay


# ==================== Integrated Pathway System ====================

class EnhancedPathwaySystem:
    """
    Integrated system for Layers 11-15 pathway mechanisms.
    Coordinates all engines for comprehensive pathway management.
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}

        # Initialize all engines
        self.relationalization = RelationalizationEngine(config)
        self.contextualization = ContextualizationEngine(config)
        self.synthesization = SynthesizationEngine(config)
        self.reasoning = ReasoningEngine(config)
        self.consolidation = ConsolidationEngine(config)

        logger.info("Enhanced Pathway System initialized (Layers 11-15)")

    async def process_concept_relationships(
        self,
        concepts: List[ConceptNode],
        pathways: List[NeuralPathway]
    ) -> Dict[str, Any]:
        """
        Full processing through Layers 11-15.

        Args:
            concepts: List of concept nodes
            pathways: Existing pathways

        Returns:
            Processing results from all layers
        """
        results = {
            'layer_11_relationships': [],
            'layer_12_contexts': {},
            'layer_13_syntheses': [],
            'layer_14_reasoning_chains': [],
            'layer_15_consolidation': None
        }

        # Layer 11: Relationalization
        # (Pathways already created with relationship types)
        for pathway in pathways:
            self.relationalization.relationship_index[pathway.relation_type].add(
                f"{pathway.source_concept}:{pathway.relation_type.value}:{pathway.target_concept}"
            )

        # Layer 12: Contextualization
        concept_activations = {c.id: c.activation_level for c in concepts}
        for concept in concepts[:10]:  # Limit for performance
            context = await self.contextualization.build_context_window(
                concept.id,
                pathways
            )
            results['layer_12_contexts'][concept.id] = context

        # Layer 13: Synthesization
        concept_ids = {c.id for c in concepts}
        synthesis = await self.synthesization.synthesize_knowledge(
            concept_ids,
            pathways
        )
        results['layer_13_syntheses'].append(synthesis)

        # Layer 14: Reasoning
        # Find reasoning chains between high-activation concepts
        high_activation_concepts = sorted(
            concepts,
            key=lambda c: c.activation_level,
            reverse=True
        )[:5]

        if len(high_activation_concepts) >= 2:
            chain = await self.reasoning.trace_reasoning_chain(
                high_activation_concepts[0].id,
                high_activation_concepts[1].id,
                pathways
            )
            if chain:
                results['layer_14_reasoning_chains'].append(chain)

        # Layer 15: Consolidation
        consolidation_metrics = await self.consolidation.consolidate_pathways(
            pathways,
            concept_activations
        )
        results['layer_15_consolidation'] = consolidation_metrics

        logger.info(
            f"Enhanced pathway processing complete: "
            f"contexts={len(results['layer_12_contexts'])}, "
            f"syntheses={len(results['layer_13_syntheses'])}, "
            f"chains={len(results['layer_14_reasoning_chains'])}"
        )

        return results


# ==================== Export ====================

__all__ = [
    'RelationshipCategory',
    'RELATIONSHIP_CATEGORIES',
    'DECAY_RATES',
    'INITIAL_STRENGTHS',
    'RelationshipMetadata',
    'RelationalizationEngine',
    'ContextWindow',
    'ContextualizationEngine',
    'KnowledgeSynthesis',
    'SynthesizationEngine',
    'ReasoningChain',
    'ReasoningEngine',
    'ConsolidationMetrics',
    'ConsolidationEngine',
    'EnhancedPathwaySystem',
]
