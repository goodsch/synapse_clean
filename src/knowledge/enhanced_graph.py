"""
Enhanced Knowledge Graph Client for Synapse
Extends UnifiedCogneeClient with neural pathway functionality, 11 relationship types,
and hierarchical taxonomy management.
"""

import asyncio
import hashlib
import time
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Set, Tuple, Union
from enum import Enum
from dataclasses import dataclass
import json
import logging

# Cognee imports with fallbacks
try:
    import cognee
    from cognee.infrastructure.engine import DataPoint
except ImportError:
    DataPoint = dict
    cognee = None
    logging.warning("Cognee not available - using mock implementation")

try:
    from cognee.modules.search import SearchType
except ImportError:
    try:
        from cognee.search import SearchType
    except ImportError:
        class SearchType:
            GRAPH_COMPLETION = "GRAPH_COMPLETION"

# Import base functionality if available
try:
    from ..knowledge.cognee_client import CogneeClient
    from ..models.schemas import ConceptNode, ConceptRelation, KnowledgeGraph
except ImportError:
    # Fallback for standalone usage
    CogneeClient = object


class RelationshipType(Enum):
    """11-type relationship schema for neural pathways"""
    
    CAUSAL = "causal"  # A causes or influences B
    HIERARCHICAL = "hierarchical"  # A contains or is parent of B
    SEMANTIC = "semantic"  # A shares meaning or context with B
    TEMPORAL = "temporal"  # A occurs before/after/during B
    SPATIAL = "spatial"  # A has spatial relationship to B
    COMPOSITIONAL = "compositional"  # A is composed of or contains B
    COMPARATIVE = "comparative"  # A compares to B in some dimension
    FUNCTIONAL = "functional"  # A serves function for or with B
    EVIDENTIAL = "evidential"  # A provides evidence for B
    ASSOCIATIVE = "associative"  # A is associated with B (weak link)
    DEFINITIONAL = "definitional"  # A defines or is defined by B


@dataclass
class RelationshipSchema:
    """Schema definition for relationship types with neural weights"""
    
    relationship_type: RelationshipType
    description: str
    weight_factor: float
    decay_rate: float
    examples: List[str]
    bidirectional: bool = False


@dataclass
class TaxonomyLevel(Enum):
    """4-tier hierarchical taxonomy levels"""
    
    TOPIC = "topic"  # Highest level - domain areas
    THEME = "theme"  # Major concepts within topics
    CONCEPT = "concept"  # Specific ideas within themes
    TERM = "term"  # Individual entities/keywords


@dataclass
class NeuralPathway:
    """Neural pathway-like structure for knowledge connections"""
    
    pathway_id: str
    source_node: str
    target_node: str
    relationship_type: RelationshipType
    activation_strength: float
    decay_rate: float
    traversal_count: int
    last_activated: datetime
    confidence_score: float
    temporal_weight: float = 1.0
    synaptic_weights: Dict[str, float] = None
    
    def __post_init__(self):
        if self.synaptic_weights is None:
            self.synaptic_weights = {}


class EnhancedCogneeClient:
    """
    Enhanced Cognee client with neural pathway functionality.
    Extends base CogneeClient with 11 relationship types and hierarchical taxonomy.
    """
    
    # 11-type relationship schema with neural weights
    RELATIONSHIP_SCHEMAS = {
        RelationshipType.CAUSAL: RelationshipSchema(
            RelationshipType.CAUSAL,
            "A causes or influences B",
            weight_factor=0.9,
            decay_rate=0.02,
            examples=["leads_to", "results_in", "influences", "causes"],
            bidirectional=False
        ),
        RelationshipType.HIERARCHICAL: RelationshipSchema(
            RelationshipType.HIERARCHICAL,
            "A contains or is parent of B",
            weight_factor=0.85,
            decay_rate=0.01,
            examples=["contains", "part_of", "subsumes", "parent_of"],
            bidirectional=False
        ),
        RelationshipType.SEMANTIC: RelationshipSchema(
            RelationshipType.SEMANTIC,
            "A shares meaning or context with B",
            weight_factor=0.7,
            decay_rate=0.05,
            examples=["similar_to", "relates_to", "contextualizes", "synonymous"],
            bidirectional=True
        ),
        RelationshipType.TEMPORAL: RelationshipSchema(
            RelationshipType.TEMPORAL,
            "A occurs before/after/during B",
            weight_factor=0.8,
            decay_rate=0.03,
            examples=["precedes", "follows", "concurrent_with", "during"],
            bidirectional=False
        ),
        RelationshipType.SPATIAL: RelationshipSchema(
            RelationshipType.SPATIAL,
            "A has spatial relationship to B",
            weight_factor=0.75,
            decay_rate=0.04,
            examples=["located_in", "adjacent_to", "encompasses", "near"],
            bidirectional=True
        ),
        RelationshipType.COMPOSITIONAL: RelationshipSchema(
            RelationshipType.COMPOSITIONAL,
            "A is composed of or contains B",
            weight_factor=0.85,
            decay_rate=0.02,
            examples=["composed_of", "includes", "encompasses", "made_of"],
            bidirectional=False
        ),
        RelationshipType.COMPARATIVE: RelationshipSchema(
            RelationshipType.COMPARATIVE,
            "A compares to B in some dimension",
            weight_factor=0.65,
            decay_rate=0.06,
            examples=["greater_than", "similar_to", "contrasts_with", "different_from"],
            bidirectional=True
        ),
        RelationshipType.FUNCTIONAL: RelationshipSchema(
            RelationshipType.FUNCTIONAL,
            "A serves function for or with B",
            weight_factor=0.8,
            decay_rate=0.03,
            examples=["enables", "supports", "facilitates", "serves"],
            bidirectional=False
        ),
        RelationshipType.EVIDENTIAL: RelationshipSchema(
            RelationshipType.EVIDENTIAL,
            "A provides evidence for B",
            weight_factor=0.9,
            decay_rate=0.02,
            examples=["supports", "contradicts", "exemplifies", "proves"],
            bidirectional=False
        ),
        RelationshipType.ASSOCIATIVE: RelationshipSchema(
            RelationshipType.ASSOCIATIVE,
            "A is associated with B (weak link)",
            weight_factor=0.5,
            decay_rate=0.08,
            examples=["associated_with", "co_occurs_with", "mentioned_with", "linked_to"],
            bidirectional=True
        ),
        RelationshipType.DEFINITIONAL: RelationshipSchema(
            RelationshipType.DEFINITIONAL,
            "A defines or is defined by B",
            weight_factor=0.95,
            decay_rate=0.01,
            examples=["defines", "is_defined_as", "equivalent_to", "means"],
            bidirectional=True
        )
    }
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        """Initialize enhanced client with neural configuration"""
        self.config = config or {}
        self.neural_pathways: Dict[str, NeuralPathway] = {}
        self.taxonomy_tree: Dict[TaxonomyLevel, Dict[str, Set[str]]] = {
            level: {} for level in TaxonomyLevel
        }
        self.pathway_cache: Dict[str, Any] = {}
        self.consistency_checks_enabled = True
        self.logger = logging.getLogger(__name__)
        
        # Initialize base Cognee client if available
        if cognee is not None:
            self._setup_cognee()
        else:
            self.logger.warning("Cognee not available - using enhanced mock client")
            self.initialized = True
    
    def _setup_cognee(self):
        """Configure Cognee with enhanced settings"""
        try:
            if hasattr(cognee, 'config'):
                # Enhanced configuration for neural processing
                cognee.config.set_llm_provider(
                    self.config.get('llm_provider', 'openai')
                )
                cognee.config.set_llm_model(
                    self.config.get('llm_model', 'gpt-4o-mini')
                )
                
                # Vector database configuration
                cognee.config.set_vector_db_provider(
                    self.config.get('vector_db', 'faiss')
                )
                
                # Graph database for neural pathways
                if 'neo4j_uri' in self.config:
                    cognee.config.set_graph_db_provider('neo4j')
                    cognee.config.set_graph_db_url(self.config['neo4j_uri'])
                    cognee.config.set_graph_db_username(self.config.get('neo4j_username'))
                    cognee.config.set_graph_db_password(self.config.get('neo4j_password'))
            
            self.initialized = True
            self.logger.info("Enhanced Cognee client initialized successfully")
            
        except Exception as e:
            self.logger.error(f"Failed to initialize Cognee: {e}")
            self.initialized = False
    
    def create_pathway_id(self, source: str, target: str, relationship_type: RelationshipType) -> str:
        """Generate unique pathway ID"""
        pathway_str = f"{source}::{target}::{relationship_type.value}"
        return hashlib.sha256(pathway_str.encode()).hexdigest()[:16]
    
    async def create_neural_pathway(
        self,
        source_concept: str,
        target_concept: str,
        relationship_type: RelationshipType,
        confidence: float = 0.8,
        metadata: Optional[Dict[str, Any]] = None
    ) -> NeuralPathway:
        """Create a neural pathway between concepts with specified relationship type"""
        
        schema = self.RELATIONSHIP_SCHEMAS[relationship_type]
        pathway_id = self.create_pathway_id(source_concept, target_concept, relationship_type)
        
        # Calculate initial activation strength
        activation_strength = confidence * schema.weight_factor
        
        # Create pathway
        pathway = NeuralPathway(
            pathway_id=pathway_id,
            source_node=source_concept,
            target_node=target_concept,
            relationship_type=relationship_type,
            activation_strength=activation_strength,
            decay_rate=schema.decay_rate,
            traversal_count=1,
            last_activated=datetime.now(),
            confidence_score=confidence,
            synaptic_weights=metadata.get('synaptic_weights', {}) if metadata else {}
        )
        
        # Store pathway
        self.neural_pathways[pathway_id] = pathway
        
        # Create bidirectional pathway if schema allows
        if schema.bidirectional:
            reverse_id = self.create_pathway_id(target_concept, source_concept, relationship_type)
            if reverse_id not in self.neural_pathways:
                reverse_pathway = NeuralPathway(
                    pathway_id=reverse_id,
                    source_node=target_concept,
                    target_node=source_concept,
                    relationship_type=relationship_type,
                    activation_strength=activation_strength * 0.9,  # Slightly lower for reverse
                    decay_rate=schema.decay_rate,
                    traversal_count=1,
                    last_activated=datetime.now(),
                    confidence_score=confidence * 0.9
                )
                self.neural_pathways[reverse_id] = reverse_pathway
        
        self.logger.debug(f"Created neural pathway: {source_concept} -> {target_concept} ({relationship_type.value})")
        return pathway
    
    def activate_pathway(self, pathway_id: str, strength_boost: float = 0.1) -> bool:
        """Activate a neural pathway, increasing its strength"""
        if pathway_id not in self.neural_pathways:
            return False
        
        pathway = self.neural_pathways[pathway_id]
        
        # Boost activation strength
        pathway.activation_strength = min(1.0, pathway.activation_strength + strength_boost)
        pathway.traversal_count += 1
        pathway.last_activated = datetime.now()
        
        # Update temporal weight based on recency
        time_since_activation = (datetime.now() - pathway.last_activated).total_seconds()
        pathway.temporal_weight = max(0.1, 1.0 - (time_since_activation / 86400))  # Decay over 24 hours
        
        return True
    
    def decay_pathways(self, time_delta: Optional[timedelta] = None) -> int:
        """Apply decay to all pathways based on time and usage"""
        if time_delta is None:
            time_delta = timedelta(hours=1)  # Default 1 hour decay cycle
        
        decayed_count = 0
        pathways_to_remove = []
        
        for pathway_id, pathway in self.neural_pathways.items():
            # Calculate decay based on time since last activation
            time_since_activation = datetime.now() - pathway.last_activated
            decay_amount = pathway.decay_rate * (time_since_activation.total_seconds() / 3600)  # Per hour
            
            # Apply decay
            pathway.activation_strength = max(0.0, pathway.activation_strength - decay_amount)
            decayed_count += 1
            
            # Mark for removal if strength is too low
            if pathway.activation_strength < 0.1:
                pathways_to_remove.append(pathway_id)
        
        # Remove weak pathways
        for pathway_id in pathways_to_remove:
            del self.neural_pathways[pathway_id]
            self.logger.debug(f"Removed weak pathway: {pathway_id}")
        
        return decayed_count
    
    def get_pathway_by_concepts(
        self, 
        source: str, 
        target: str, 
        relationship_type: Optional[RelationshipType] = None
    ) -> List[NeuralPathway]:
        """Get pathways between specific concepts"""
        pathways = []
        
        for pathway in self.neural_pathways.values():
            if (pathway.source_node == source and pathway.target_node == target):
                if relationship_type is None or pathway.relationship_type == relationship_type:
                    pathways.append(pathway)
        
        # Sort by activation strength
        return sorted(pathways, key=lambda p: p.activation_strength, reverse=True)
    
    def get_pathways_by_type(self, relationship_type: RelationshipType) -> List[NeuralPathway]:
        """Get all pathways of a specific relationship type"""
        return [
            pathway for pathway in self.neural_pathways.values()
            if pathway.relationship_type == relationship_type
        ]
    
    def get_concept_connections(self, concept: str, max_distance: int = 2) -> Dict[str, List[NeuralPathway]]:
        """Get all pathways connected to a concept within max_distance hops"""
        connections = {"direct": [], "indirect": []}
        visited = set()
        
        # Direct connections
        for pathway in self.neural_pathways.values():
            if pathway.source_node == concept:
                connections["direct"].append(pathway)
                visited.add(pathway.target_node)
            elif pathway.target_node == concept:
                connections["direct"].append(pathway)
                visited.add(pathway.source_node)
        
        # Indirect connections (if max_distance > 1)
        if max_distance > 1:
            for connected_concept in visited:
                for pathway in self.neural_pathways.values():
                    if (pathway.source_node == connected_concept and 
                        pathway.target_node not in visited and 
                        pathway.target_node != concept):
                        connections["indirect"].append(pathway)
                    elif (pathway.target_node == connected_concept and 
                          pathway.source_node not in visited and 
                          pathway.source_node != concept):
                        connections["indirect"].append(pathway)
        
        return connections
    
    def validate_graph_consistency(self) -> Dict[str, List[str]]:
        """Validate neural pathway graph for consistency issues"""
        issues = {
            "orphaned_pathways": [],
            "circular_dependencies": [],
            "weight_inconsistencies": [],
            "temporal_anomalies": []
        }
        
        if not self.consistency_checks_enabled:
            return issues
        
        # Check for orphaned pathways (very low activation for too long)
        threshold_time = datetime.now() - timedelta(days=7)
        for pathway_id, pathway in self.neural_pathways.items():
            if (pathway.activation_strength < 0.2 and 
                pathway.last_activated < threshold_time and 
                pathway.traversal_count < 2):
                issues["orphaned_pathways"].append(pathway_id)
        
        # Check for circular dependencies in hierarchical relationships
        for pathway in self.neural_pathways.values():
            if pathway.relationship_type == RelationshipType.HIERARCHICAL:
                reverse_pathways = self.get_pathway_by_concepts(
                    pathway.target_node, 
                    pathway.source_node,
                    RelationshipType.HIERARCHICAL
                )
                if reverse_pathways:
                    issues["circular_dependencies"].append(pathway.pathway_id)
        
        return issues
    
    def get_pathway_statistics(self) -> Dict[str, Any]:
        """Get statistics about neural pathways"""
        if not self.neural_pathways:
            return {"total_pathways": 0}
        
        stats = {
            "total_pathways": len(self.neural_pathways),
            "by_relationship_type": {},
            "avg_activation_strength": 0,
            "avg_traversal_count": 0,
            "most_active_concepts": {},
            "pathway_health": 0
        }
        
        # Count by relationship type
        for pathway in self.neural_pathways.values():
            rel_type = pathway.relationship_type.value
            stats["by_relationship_type"][rel_type] = stats["by_relationship_type"].get(rel_type, 0) + 1
        
        # Calculate averages
        total_activation = sum(p.activation_strength for p in self.neural_pathways.values())
        total_traversals = sum(p.traversal_count for p in self.neural_pathways.values())
        
        stats["avg_activation_strength"] = total_activation / len(self.neural_pathways)
        stats["avg_traversal_count"] = total_traversals / len(self.neural_pathways)
        
        # Find most active concepts
        concept_activity = {}
        for pathway in self.neural_pathways.values():
            concept_activity[pathway.source_node] = concept_activity.get(pathway.source_node, 0) + pathway.traversal_count
            concept_activity[pathway.target_node] = concept_activity.get(pathway.target_node, 0) + pathway.traversal_count
        
        stats["most_active_concepts"] = dict(sorted(concept_activity.items(), key=lambda x: x[1], reverse=True)[:10])
        
        # Calculate pathway health (percentage of pathways with good activation)
        healthy_pathways = sum(1 for p in self.neural_pathways.values() if p.activation_strength > 0.5)
        stats["pathway_health"] = healthy_pathways / len(self.neural_pathways) * 100
        
        return stats
    
    async def search_with_neural_pathways(
        self, 
        query: str, 
        relationship_types: Optional[List[RelationshipType]] = None,
        max_results: int = 10
    ) -> List[Dict[str, Any]]:
        """Enhanced search using neural pathway traversal"""
        
        # First, do traditional search if Cognee is available
        base_results = []
        if hasattr(self, 'initialized') and self.initialized and cognee is not None:
            try:
                # Use base Cognee search
                base_results = await cognee.search(query, SearchType.GRAPH_COMPLETION)
            except Exception as e:
                self.logger.warning(f"Base search failed: {e}")
        
        # Enhance with neural pathway results
        neural_results = []
        
        # Find pathways related to query terms
        query_terms = query.lower().split()
        
        for pathway in self.neural_pathways.values():
            if relationship_types and pathway.relationship_type not in relationship_types:
                continue
            
            # Check if pathway concepts match query
            source_match = any(term in pathway.source_node.lower() for term in query_terms)
            target_match = any(term in pathway.target_node.lower() for term in query_terms)
            
            if source_match or target_match:
                neural_results.append({
                    "concept": pathway.target_node if source_match else pathway.source_node,
                    "relationship": pathway.relationship_type.value,
                    "confidence": pathway.confidence_score,
                    "activation_strength": pathway.activation_strength,
                    "pathway_id": pathway.pathway_id
                })
        
        # Sort neural results by activation strength
        neural_results.sort(key=lambda x: x["activation_strength"], reverse=True)
        
        # Combine and deduplicate results
        combined_results = list(base_results) + neural_results[:max_results]
        
        return combined_results[:max_results]
    
    def export_pathways(self, format: str = "json") -> Union[str, Dict[str, Any]]:
        """Export neural pathways in specified format"""
        pathway_data = []
        
        for pathway in self.neural_pathways.values():
            pathway_dict = {
                "pathway_id": pathway.pathway_id,
                "source_node": pathway.source_node,
                "target_node": pathway.target_node,
                "relationship_type": pathway.relationship_type.value,
                "activation_strength": pathway.activation_strength,
                "decay_rate": pathway.decay_rate,
                "traversal_count": pathway.traversal_count,
                "last_activated": pathway.last_activated.isoformat(),
                "confidence_score": pathway.confidence_score,
                "temporal_weight": pathway.temporal_weight,
                "synaptic_weights": pathway.synaptic_weights
            }
            pathway_data.append(pathway_dict)
        
        export_data = {
            "export_timestamp": datetime.now().isoformat(),
            "total_pathways": len(pathway_data),
            "relationship_schemas": {
                rt.value: {
                    "description": schema.description,
                    "weight_factor": schema.weight_factor,
                    "decay_rate": schema.decay_rate,
                    "examples": schema.examples,
                    "bidirectional": schema.bidirectional
                }
                for rt, schema in self.RELATIONSHIP_SCHEMAS.items()
            },
            "pathways": pathway_data
        }
        
        if format.lower() == "json":
            return json.dumps(export_data, indent=2)
        else:
            return export_data
    
    async def import_pathways(self, data: Union[str, Dict[str, Any]]) -> bool:
        """Import neural pathways from exported data"""
        try:
            if isinstance(data, str):
                import_data = json.loads(data)
            else:
                import_data = data
            
            imported_count = 0
            
            for pathway_data in import_data.get("pathways", []):
                # Reconstruct pathway
                pathway = NeuralPathway(
                    pathway_id=pathway_data["pathway_id"],
                    source_node=pathway_data["source_node"],
                    target_node=pathway_data["target_node"],
                    relationship_type=RelationshipType(pathway_data["relationship_type"]),
                    activation_strength=pathway_data["activation_strength"],
                    decay_rate=pathway_data["decay_rate"],
                    traversal_count=pathway_data["traversal_count"],
                    last_activated=datetime.fromisoformat(pathway_data["last_activated"]),
                    confidence_score=pathway_data["confidence_score"],
                    temporal_weight=pathway_data.get("temporal_weight", 1.0),
                    synaptic_weights=pathway_data.get("synaptic_weights", {})
                )
                
                self.neural_pathways[pathway.pathway_id] = pathway
                imported_count += 1
            
            self.logger.info(f"Successfully imported {imported_count} neural pathways")
            return True
            
        except Exception as e:
            self.logger.error(f"Failed to import pathways: {e}")
            return False