"""
Neural Pathway Manager - Advanced pathway creation, activation decay, and memory consolidation
Manages neural pathways with sophisticated decay mechanisms and connection strength updates.
"""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Set, Tuple
from dataclasses import dataclass, field
from collections import defaultdict, Counter
import json
import pickle
from pathlib import Path
import numpy as np
from concurrent.futures import ThreadPoolExecutor

from .neural_engine import NeuralPathway, RelationType, ConceptNode
from .enhanced_pathway_mechanisms import (
    DECAY_RATES,
    INITIAL_STRENGTHS,
    ConsolidationEngine,
    ConsolidationMetrics
)

logger = logging.getLogger(__name__)


@dataclass
class PathwayCluster:
    """Cluster of related neural pathways for efficient processing"""
    cluster_id: str
    pathways: List[NeuralPathway] = field(default_factory=list)
    cluster_strength: float = 0.0
    last_consolidation: datetime = field(default_factory=datetime.utcnow)
    consolidation_count: int = 0
    
    @property
    def average_strength(self) -> float:
        if not self.pathways:
            return 0.0
        return sum(p.current_strength for p in self.pathways) / len(self.pathways)
    
    def update_cluster_strength(self):
        """Update cluster strength based on pathway strengths"""
        self.cluster_strength = self.average_strength


@dataclass
class ConsolidationPattern:
    """Memory consolidation pattern for pathway strengthening"""
    pattern_id: str
    pattern_type: str  # hebbian, temporal, semantic, contextual
    activation_threshold: float = 0.7
    consolidation_boost: float = 0.2
    decay_resistance: float = 0.1
    success_rate: float = 0.0
    usage_count: int = 0


class PathwayDecayManager:
    """
    Manages sophisticated decay mechanisms for neural pathways.
    Implements 4 biological-inspired decay mechanisms:
    1. Temporal Decay - time-based weakening
    2. Usage-Based Strengthening - Hebbian learning
    3. Semantic Decay - relevance-based weakening
    4. Confidence Decay - uncertainty-based weakening
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}

        # Decay mechanism weights (should sum to ~1.0)
        self.temporal_weight = self.config.get('temporal_weight', 0.4)
        self.usage_weight = self.config.get('usage_weight', 0.3)
        self.semantic_weight = self.config.get('semantic_weight', 0.2)
        self.confidence_weight = self.config.get('confidence_weight', 0.1)

        # Biological realism factors
        self.hebbian_factor = self.config.get('hebbian_factor', 0.1)  # Strengthening rate
        self.min_strength = self.config.get('min_strength', 0.1)  # Prevent complete decay

        # Initialize enhanced consolidation engine
        self.consolidation_engine = ConsolidationEngine(config)

    def calculate_decay(self, pathway: NeuralPathway, context: Dict[str, Any] = None) -> float:
        """
        Calculate sophisticated decay based on 4 biological mechanisms.

        Args:
            pathway: Neural pathway to calculate decay for
            context: Context including semantic_importance and concept_activations

        Returns:
            Total decay amount (bounded to prevent instant collapse)
        """
        context = context or {}

        # 1. TEMPORAL DECAY: Time-based weakening (biological forgetting curve)
        # Pathways decay over time if not activated
        days_since_activation = (datetime.utcnow() - pathway.last_activation).days

        # Use relationship-type-specific decay rate
        base_decay_rate = DECAY_RATES.get(pathway.relation_type, 0.01)
        temporal_decay = base_decay_rate * days_since_activation

        # Limit temporal decay to prevent instant collapse
        temporal_decay = min(temporal_decay, pathway.strength * 0.5)

        # 2. USAGE-BASED STRENGTHENING (Hebbian Learning)
        # "Neurons that fire together, wire together"
        # Frequently activated pathways resist decay
        usage_resistance = 0.0
        if pathway.activation_count > 0:
            # More activations = stronger resistance to decay
            usage_factor = min(1.0, pathway.activation_count / 10.0)
            usage_resistance = self.hebbian_factor * usage_factor

        # 3. SEMANTIC DECAY: Relevance-based weakening
        # Pathways to irrelevant concepts decay faster
        semantic_importance = context.get('semantic_importance', 0.5)
        irrelevance_factor = 1.0 - semantic_importance
        semantic_decay = 0.05 * irrelevance_factor

        # 4. CONFIDENCE DECAY: Uncertainty-based weakening
        # Low-confidence pathways decay faster (uncertain knowledge fades)
        confidence_factor = 1.0 - pathway.confidence
        confidence_decay = 0.03 * confidence_factor

        # Combine all mechanisms with configurable weights
        total_decay = (
            (temporal_decay * self.temporal_weight) +
            (semantic_decay * self.semantic_weight) +
            (confidence_decay * self.confidence_weight)
        ) - (usage_resistance * self.usage_weight)  # Subtract resistance

        # Ensure decay is bounded and non-negative
        return max(0.001, min(0.9, total_decay))

    def apply_decay(self, pathway: NeuralPathway, context: Dict[str, Any] = None) -> float:
        """
        Apply decay to pathway and return new strength.
        Implements biological realism by preventing complete decay.

        Args:
            pathway: Neural pathway to decay
            context: Context for decay calculation

        Returns:
            New strength value after decay
        """
        decay_amount = self.calculate_decay(pathway, context)
        new_strength = max(self.min_strength, pathway.strength - decay_amount)
        pathway.strength = new_strength
        return new_strength

    def apply_hebbian_strengthening(
        self,
        pathway: NeuralPathway,
        source_activation: float,
        target_activation: float
    ) -> float:
        """
        Apply Hebbian strengthening when both concepts are active.
        "Neurons that fire together, wire together"

        Args:
            pathway: Neural pathway to strengthen
            source_activation: Source concept activation level (0-1)
            target_activation: Target concept activation level (0-1)

        Returns:
            New strength value after strengthening
        """
        # Both concepts must be significantly active
        if source_activation > 0.5 and target_activation > 0.5:
            # Proportional to activation levels
            boost = self.hebbian_factor * source_activation * target_activation

            # Scale by activation count (frequently co-activated = stronger)
            usage_factor = min(1.0, pathway.activation_count / 10.0)
            boost *= (1.0 + usage_factor)

            # Apply boost with ceiling at 1.0
            pathway.strength = min(1.0, pathway.strength + boost)
            pathway.activate(boost)  # Update activation tracking

            logger.debug(
                f"Hebbian strengthening applied to {pathway.relation_type.value} pathway: "
                f"+{boost:.3f} (new strength: {pathway.strength:.3f})"
            )

        return pathway.strength


class PathwayStrengthOptimizer:
    """Optimizes connection strengths using various algorithms"""
    
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.hebbian_factor = self.config.get('hebbian_factor', 0.1)
        self.competitive_factor = self.config.get('competitive_factor', 0.05)
        self.normalization_factor = self.config.get('normalization_factor', 1.0)
        
    def hebbian_strengthening(self, pathways: List[NeuralPathway], activation_pattern: Dict[str, float]) -> None:
        """Apply Hebbian learning: neurons that fire together, wire together"""
        for pathway in pathways:
            source_activation = activation_pattern.get(pathway.source_concept, 0.0)
            target_activation = activation_pattern.get(pathway.target_concept, 0.0)
            
            # Hebbian rule: strengthen if both concepts are active
            if source_activation > 0.5 and target_activation > 0.5:
                strength_increase = self.hebbian_factor * source_activation * target_activation
                pathway.strength = min(1.0, pathway.strength + strength_increase)
                pathway.activate(strength_increase)
    
    def competitive_normalization(self, pathways: List[NeuralPathway], concept_id: str) -> None:
        """Apply competitive normalization to prevent runaway strengthening"""
        # Find all pathways connected to this concept
        connected_pathways = [p for p in pathways 
                            if p.source_concept == concept_id or p.target_concept == concept_id]
        
        if not connected_pathways:
            return
        
        # Calculate total strength
        total_strength = sum(p.strength for p in connected_pathways)
        
        if total_strength > self.normalization_factor:
            # Normalize to prevent dominance
            normalization_ratio = self.normalization_factor / total_strength
            for pathway in connected_pathways:
                pathway.strength *= normalization_ratio
    
    def temporal_strengthening(self, pathways: List[NeuralPathway], temporal_window: timedelta) -> None:
        """Strengthen pathways based on temporal activation patterns"""
        recent_activations = [p for p in pathways 
                            if datetime.utcnow() - p.last_activation <= temporal_window]
        
        # Group by concept pairs for temporal correlation
        concept_pairs = defaultdict(list)
        for pathway in recent_activations:
            pair_key = tuple(sorted([pathway.source_concept, pathway.target_concept]))
            concept_pairs[pair_key].append(pathway)
        
        # Strengthen frequently co-activated pathways
        for pair, pair_pathways in concept_pairs.items():
            if len(pair_pathways) > 1:
                for pathway in pair_pathways:
                    boost = 0.05 * len(pair_pathways)  # More co-activations = stronger boost
                    pathway.strength = min(1.0, pathway.strength + boost)


class PathwayManager:
    """
    Advanced neural pathway management system with decay, consolidation, and optimization.
    Implements sophisticated memory management patterns inspired by neuroscience.
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        
        # Core pathway storage
        self.pathways: Dict[str, NeuralPathway] = {}
        self.concept_nodes: Dict[str, ConceptNode] = {}
        self.pathway_clusters: Dict[str, PathwayCluster] = {}
        
        # Indexing for efficient retrieval
        self.concept_to_pathways: Dict[str, Set[str]] = defaultdict(set)
        self.relation_type_index: Dict[RelationType, Set[str]] = defaultdict(set)
        self.strength_index: Dict[float, Set[str]] = defaultdict(set)
        
        # Management components
        self.decay_manager = PathwayDecayManager(config.get('decay_config', {}))
        self.strength_optimizer = PathwayStrengthOptimizer(config.get('optimizer_config', {}))
        
        # Consolidation patterns
        self.consolidation_patterns: Dict[str, ConsolidationPattern] = {}
        self._init_consolidation_patterns()
        
        # Performance settings
        self.max_pathways = self.config.get('max_pathways', 10000)
        self.consolidation_interval = self.config.get('consolidation_interval', 3600)  # 1 hour
        self.cleanup_threshold = self.config.get('cleanup_threshold', 0.1)
        
        # Background tasks
        self.executor = ThreadPoolExecutor(max_workers=2)
        self.last_consolidation = datetime.utcnow()
        
        logger.info(f"Pathway Manager initialized with {len(self.consolidation_patterns)} consolidation patterns")
    
    def _init_consolidation_patterns(self):
        """Initialize memory consolidation patterns"""
        patterns = [
            ConsolidationPattern(
                pattern_id="hebbian",
                pattern_type="hebbian",
                activation_threshold=0.7,
                consolidation_boost=0.2,
                decay_resistance=0.15
            ),
            ConsolidationPattern(
                pattern_id="temporal",
                pattern_type="temporal",
                activation_threshold=0.6,
                consolidation_boost=0.15,
                decay_resistance=0.1
            ),
            ConsolidationPattern(
                pattern_id="semantic",
                pattern_type="semantic",
                activation_threshold=0.8,
                consolidation_boost=0.25,
                decay_resistance=0.2
            ),
            ConsolidationPattern(
                pattern_id="contextual",
                pattern_type="contextual",
                activation_threshold=0.65,
                consolidation_boost=0.18,
                decay_resistance=0.12
            )
        ]
        
        for pattern in patterns:
            self.consolidation_patterns[pattern.pattern_id] = pattern
    
    async def create_pathway(self, 
                           source_concept: str, 
                           target_concept: str,
                           relation_type: RelationType,
                           strength: float = 0.8,
                           confidence: float = 0.8,
                           provenance: List[str] = None) -> str:
        """Create a new neural pathway with indexing"""
        
        pathway_id = f"{source_concept}:{relation_type.value}:{target_concept}"
        
        # Check if pathway already exists
        if pathway_id in self.pathways:
            # Strengthen existing pathway
            existing = self.pathways[pathway_id]
            existing.activate(0.1)
            return pathway_id
        
        # Create new pathway
        pathway = NeuralPathway(
            source_concept=source_concept,
            target_concept=target_concept,
            relation_type=relation_type,
            strength=strength,
            confidence=confidence,
            provenance=provenance or []
        )
        
        # Store and index
        self.pathways[pathway_id] = pathway
        self._index_pathway(pathway_id, pathway)
        
        # Check capacity and cleanup if needed
        if len(self.pathways) > self.max_pathways:
            await self._cleanup_weak_pathways()
        
        logger.debug(f"Created pathway: {pathway_id}")
        return pathway_id
    
    def _index_pathway(self, pathway_id: str, pathway: NeuralPathway):
        """Add pathway to various indices for efficient retrieval"""
        # Concept-based index
        self.concept_to_pathways[pathway.source_concept].add(pathway_id)
        self.concept_to_pathways[pathway.target_concept].add(pathway_id)
        
        # Relation type index
        self.relation_type_index[pathway.relation_type].add(pathway_id)
        
        # Strength index (rounded for efficiency)
        strength_bucket = round(pathway.strength, 1)
        self.strength_index[strength_bucket].add(pathway_id)
    
    def _unindex_pathway(self, pathway_id: str, pathway: NeuralPathway):
        """Remove pathway from indices"""
        self.concept_to_pathways[pathway.source_concept].discard(pathway_id)
        self.concept_to_pathways[pathway.target_concept].discard(pathway_id)
        self.relation_type_index[pathway.relation_type].discard(pathway_id)
        
        strength_bucket = round(pathway.strength, 1)
        self.strength_index[strength_bucket].discard(pathway_id)
    
    async def activate_pathway(self, pathway_id: str, activation_context: Dict[str, Any] = None) -> bool:
        """Activate a pathway with contextual strengthening"""
        if pathway_id not in self.pathways:
            return False
        
        pathway = self.pathways[pathway_id]
        context = activation_context or {}
        
        # Apply activation boost
        boost = context.get('activation_boost', 0.1)
        pathway.activate(boost)
        
        # Update strength index
        old_bucket = round(pathway.strength - boost, 1)
        new_bucket = round(pathway.strength, 1)
        if old_bucket != new_bucket:
            self.strength_index[old_bucket].discard(pathway_id)
            self.strength_index[new_bucket].add(pathway_id)
        
        # Apply contextual strengthening
        if context.get('semantic_importance', 0) > 0.7:
            pathway.strength = min(1.0, pathway.strength + 0.05)
        
        logger.debug(f"Activated pathway {pathway_id}, strength: {pathway.strength:.3f}")
        return True
    
    async def get_pathways_for_concept(self, concept_id: str, 
                                     relation_types: List[RelationType] = None,
                                     min_strength: float = 0.1) -> List[NeuralPathway]:
        """Retrieve pathways connected to a concept with filtering"""
        pathway_ids = self.concept_to_pathways.get(concept_id, set())
        
        pathways = []
        for pathway_id in pathway_ids:
            if pathway_id not in self.pathways:
                continue
            
            pathway = self.pathways[pathway_id]
            
            # Filter by relation type
            if relation_types and pathway.relation_type not in relation_types:
                continue
            
            # Filter by strength
            if pathway.current_strength < min_strength:
                continue
            
            pathways.append(pathway)
        
        # Sort by current strength
        pathways.sort(key=lambda p: p.current_strength, reverse=True)
        return pathways
    
    async def find_pathway_clusters(self, min_cluster_size: int = 3) -> List[PathwayCluster]:
        """Identify clusters of related pathways for consolidation"""
        concept_groups = defaultdict(list)
        
        # Group pathways by shared concepts
        for pathway_id, pathway in self.pathways.items():
            key = tuple(sorted([pathway.source_concept, pathway.target_concept]))
            concept_groups[key].append(pathway)
        
        clusters = []
        for group_key, group_pathways in concept_groups.items():
            if len(group_pathways) >= min_cluster_size:
                cluster = PathwayCluster(
                    cluster_id=f"cluster_{hash(group_key)}",
                    pathways=group_pathways
                )
                cluster.update_cluster_strength()
                clusters.append(cluster)
        
        return sorted(clusters, key=lambda c: c.cluster_strength, reverse=True)
    
    async def consolidate_pathways(self, consolidation_type: str = "adaptive") -> Dict[str, Any]:
        """
        Memory consolidation process - strengthen important pathways, weaken unused ones
        
        Args:
            consolidation_type: Type of consolidation ("hebbian", "temporal", "semantic", "adaptive")
        """
        start_time = datetime.utcnow()
        consolidation_stats = {
            'strengthened': 0,
            'weakened': 0,
            'removed': 0,
            'clustered': 0
        }
        
        # Get current concept activations
        concept_activations = self._calculate_concept_activations()
        
        # Apply decay to all pathways
        for pathway_id, pathway in list(self.pathways.items()):
            context = {'semantic_importance': concept_activations.get(pathway.source_concept, 0.5)}
            new_strength = self.decay_manager.apply_decay(pathway, context)
            
            if new_strength < self.cleanup_threshold:
                await self._remove_pathway(pathway_id)
                consolidation_stats['removed'] += 1
            else:
                consolidation_stats['weakened'] += 1
        
        # Apply strengthening based on consolidation type
        if consolidation_type == "adaptive" or consolidation_type == "hebbian":
            self.strength_optimizer.hebbian_strengthening(
                list(self.pathways.values()), 
                concept_activations
            )
        
        if consolidation_type == "adaptive" or consolidation_type == "temporal":
            temporal_window = timedelta(hours=24)
            self.strength_optimizer.temporal_strengthening(
                list(self.pathways.values()),
                temporal_window
            )
        
        # Competitive normalization for all concepts
        unique_concepts = set()
        for pathway in self.pathways.values():
            unique_concepts.add(pathway.source_concept)
            unique_concepts.add(pathway.target_concept)
        
        for concept_id in unique_concepts:
            self.strength_optimizer.competitive_normalization(
                list(self.pathways.values()),
                concept_id
            )
        
        # Update consolidation patterns success rates
        pattern = self.consolidation_patterns.get(consolidation_type)
        if pattern:
            pattern.usage_count += 1
            pattern.success_rate = min(1.0, pattern.success_rate + 0.01)
        
        # Find and update clusters
        clusters = await self.find_pathway_clusters()
        self.pathway_clusters = {c.cluster_id: c for c in clusters}
        consolidation_stats['clustered'] = len(clusters)
        
        consolidation_time = (datetime.utcnow() - start_time).total_seconds()
        self.last_consolidation = datetime.utcnow()
        
        logger.info(f"Pathway consolidation completed in {consolidation_time:.2f}s: {consolidation_stats}")
        
        return {
            **consolidation_stats,
            'consolidation_time': consolidation_time,
            'total_pathways': len(self.pathways),
            'total_clusters': len(clusters)
        }
    
    def _calculate_concept_activations(self) -> Dict[str, float]:
        """Calculate current activation levels for all concepts"""
        activations = {}
        
        for concept_id, pathway_ids in self.concept_to_pathways.items():
            if concept_id in self.concept_nodes:
                activations[concept_id] = self.concept_nodes[concept_id].activation_level
            else:
                # Calculate activation based on connected pathways
                total_strength = sum(
                    self.pathways[pid].current_strength 
                    for pid in pathway_ids 
                    if pid in self.pathways
                )
                activations[concept_id] = min(1.0, total_strength / len(pathway_ids) if pathway_ids else 0.0)
        
        return activations
    
    async def _remove_pathway(self, pathway_id: str):
        """Remove pathway and update indices"""
        if pathway_id not in self.pathways:
            return
        
        pathway = self.pathways[pathway_id]
        self._unindex_pathway(pathway_id, pathway)
        del self.pathways[pathway_id]
        
        logger.debug(f"Removed weak pathway: {pathway_id}")
    
    async def _cleanup_weak_pathways(self):
        """Remove weakest pathways to maintain capacity"""
        if len(self.pathways) <= self.max_pathways:
            return
        
        # Sort pathways by current strength
        sorted_pathways = sorted(
            self.pathways.items(),
            key=lambda x: x[1].current_strength
        )
        
        # Remove weakest 10%
        removal_count = int(len(self.pathways) * 0.1)
        for pathway_id, _ in sorted_pathways[:removal_count]:
            await self._remove_pathway(pathway_id)
        
        logger.info(f"Cleaned up {removal_count} weak pathways")
    
    async def save_state(self, filepath: Path):
        """Save pathway manager state to disk"""
        state = {
            'pathways': {pid: {
                'source_concept': p.source_concept,
                'target_concept': p.target_concept,
                'relation_type': p.relation_type.value,
                'strength': p.strength,
                'activation_count': p.activation_count,
                'last_activation': p.last_activation.isoformat(),
                'confidence': p.confidence,
                'provenance': p.provenance,
                'decay_rate': p.decay_rate
            } for pid, p in self.pathways.items()},
            'concept_nodes': {cid: {
                'name': c.name,
                'node_type': c.node_type,
                'content': c.content,
                'taxonomy_path': c.taxonomy_path,
                'attributes': c.attributes,
                'activation_level': c.activation_level,
                'created_at': c.created_at.isoformat(),
                'updated_at': c.updated_at.isoformat()
            } for cid, c in self.concept_nodes.items()},
            'consolidation_patterns': {pid: {
                'pattern_type': p.pattern_type,
                'activation_threshold': p.activation_threshold,
                'consolidation_boost': p.consolidation_boost,
                'decay_resistance': p.decay_resistance,
                'success_rate': p.success_rate,
                'usage_count': p.usage_count
            } for pid, p in self.consolidation_patterns.items()},
            'last_consolidation': self.last_consolidation.isoformat(),
            'config': self.config
        }
        
        with open(filepath, 'w') as f:
            json.dump(state, f, indent=2)
        
        logger.info(f"Pathway manager state saved to {filepath}")
    
    async def load_state(self, filepath: Path):
        """Load pathway manager state from disk"""
        if not filepath.exists():
            logger.warning(f"State file {filepath} does not exist")
            return
        
        with open(filepath, 'r') as f:
            state = json.load(f)
        
        # Restore pathways
        for pid, p_data in state['pathways'].items():
            pathway = NeuralPathway(
                source_concept=p_data['source_concept'],
                target_concept=p_data['target_concept'],
                relation_type=RelationType(p_data['relation_type']),
                strength=p_data['strength'],
                activation_count=p_data['activation_count'],
                last_activation=datetime.fromisoformat(p_data['last_activation']),
                confidence=p_data['confidence'],
                provenance=p_data['provenance'],
                decay_rate=p_data['decay_rate']
            )
            self.pathways[pid] = pathway
            self._index_pathway(pid, pathway)
        
        # Restore concept nodes
        for cid, c_data in state['concept_nodes'].items():
            concept = ConceptNode(
                id=cid,
                name=c_data['name'],
                node_type=c_data['node_type'],
                content=c_data['content'],
                taxonomy_path=c_data['taxonomy_path'],
                attributes=c_data['attributes'],
                created_at=datetime.fromisoformat(c_data['created_at']),
                updated_at=datetime.fromisoformat(c_data['updated_at']),
                activation_level=c_data['activation_level']
            )
            self.concept_nodes[cid] = concept
        
        # Restore consolidation patterns
        for pid, p_data in state['consolidation_patterns'].items():
            pattern = ConsolidationPattern(
                pattern_id=pid,
                pattern_type=p_data['pattern_type'],
                activation_threshold=p_data['activation_threshold'],
                consolidation_boost=p_data['consolidation_boost'],
                decay_resistance=p_data['decay_resistance'],
                success_rate=p_data['success_rate'],
                usage_count=p_data['usage_count']
            )
            self.consolidation_patterns[pid] = pattern
        
        self.last_consolidation = datetime.fromisoformat(state['last_consolidation'])
        self.config.update(state.get('config', {}))
        
        logger.info(f"Pathway manager state loaded from {filepath}")
    
    def get_stats(self) -> Dict[str, Any]:
        """Get comprehensive pathway manager statistics"""
        return {
            'total_pathways': len(self.pathways),
            'total_concepts': len(self.concept_nodes),
            'total_clusters': len(self.pathway_clusters),
            'relation_type_distribution': {
                rt.value: len(pathway_ids) 
                for rt, pathway_ids in self.relation_type_index.items()
            },
            'strength_distribution': {
                f"{strength:.1f}": len(pathway_ids)
                for strength, pathway_ids in self.strength_index.items()
            },
            'consolidation_patterns': {
                pid: {
                    'success_rate': p.success_rate,
                    'usage_count': p.usage_count
                }
                for pid, p in self.consolidation_patterns.items()
            },
            'last_consolidation': self.last_consolidation.isoformat(),
            'memory_usage': {
                'pathways_mb': len(self.pathways) * 0.001,  # Rough estimate
                'concepts_mb': len(self.concept_nodes) * 0.0005,
                'indices_mb': sum(len(idx) for idx in self.concept_to_pathways.values()) * 0.0001
            }
        }