"""
Hierarchical Taxonomy Manager for Synapse Knowledge Graph
Implements 4-tier taxonomy (Topics → Themes → Concepts → Terms) with dynamic evolution,
cross-reference management, and domain-specific adaptations.
"""

import json
import asyncio
from datetime import datetime, timedelta
from typing import Dict, List, Set, Optional, Any, Tuple, Union
from dataclasses import dataclass, field
from collections import defaultdict, Counter
from enum import Enum
import logging
import pickle
from pathlib import Path

# Import neural components
from .enhanced_graph import RelationshipType, NeuralPathway, TaxonomyLevel
from .relationship_extractor import ExtractedRelationship

# Try to import advanced libraries
try:
    import networkx as nx
    from networkx.algorithms import community
    NETWORKX_AVAILABLE = True
except ImportError:
    NETWORKX_AVAILABLE = False
    logging.warning("NetworkX not available - limited graph analysis")

try:
    from sklearn.cluster import KMeans
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    import numpy as np
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False
    logging.warning("Scikit-learn not available - using basic clustering")


class TaxonomyEvolutionStrategy(Enum):
    """Strategy for taxonomy evolution"""
    
    CONSERVATIVE = "conservative"  # Minimal changes, high threshold
    BALANCED = "balanced"  # Moderate changes, balanced threshold
    AGGRESSIVE = "aggressive"  # Frequent changes, low threshold


@dataclass
class TaxonomyNode:
    """Node in the hierarchical taxonomy"""
    
    id: str
    name: str
    level: TaxonomyLevel
    parent_id: Optional[str] = None
    children_ids: Set[str] = field(default_factory=set)
    aliases: Set[str] = field(default_factory=set)
    description: str = ""
    metadata: Dict[str, Any] = field(default_factory=dict)
    
    # Evolution tracking
    creation_date: datetime = field(default_factory=datetime.now)
    last_modified: datetime = field(default_factory=datetime.now)
    usage_count: int = 0
    confidence_score: float = 0.8
    
    # Cross-references
    related_nodes: Set[str] = field(default_factory=set)
    domain_tags: Set[str] = field(default_factory=set)
    
    # Neural pathway connections
    pathway_connections: Dict[str, float] = field(default_factory=dict)


@dataclass
class TaxonomyDomain:
    """Domain-specific taxonomy configuration"""
    
    name: str
    description: str
    root_topics: Set[str] = field(default_factory=set)
    domain_vocabulary: Set[str] = field(default_factory=set)
    classification_rules: Dict[str, Any] = field(default_factory=dict)
    evolution_strategy: TaxonomyEvolutionStrategy = TaxonomyEvolutionStrategy.BALANCED


@dataclass
class TaxonomyEvolutionEvent:
    """Event representing a change in the taxonomy"""
    
    event_id: str
    event_type: str  # create, update, merge, split, delete
    timestamp: datetime
    affected_nodes: List[str]
    changes: Dict[str, Any]
    confidence: float
    triggering_evidence: List[str] = field(default_factory=list)


class TaxonomyClassifier:
    """Classifier for automatic taxonomy assignment"""
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        self.config = config or {}
        self.vectorizer = None
        self.node_vectors = {}
        self.classification_model = None
        self.logger = logging.getLogger(__name__)
        
        if SKLEARN_AVAILABLE:
            self._initialize_classifier()
    
    def _initialize_classifier(self):
        """Initialize the classification components"""
        try:
            self.vectorizer = TfidfVectorizer(
                max_features=1000,
                stop_words='english',
                ngram_range=(1, 2)
            )
            self.logger.info("Initialized TF-IDF vectorizer for taxonomy classification")
        except Exception as e:
            self.logger.error(f"Failed to initialize classifier: {e}")
    
    def train_classifier(self, nodes: List[TaxonomyNode], texts: List[str]):
        """Train classifier on existing taxonomy nodes and associated texts"""
        
        if not SKLEARN_AVAILABLE or not self.vectorizer:
            return False
        
        try:
            # Create training data
            node_texts = []
            node_levels = []
            
            for node, text in zip(nodes, texts):
                # Combine node name, description, and text
                combined_text = f"{node.name} {node.description} {text}".strip()
                node_texts.append(combined_text)
                node_levels.append(node.level.value)
            
            # Fit vectorizer and create node vectors
            if node_texts:
                text_vectors = self.vectorizer.fit_transform(node_texts)
                
                # Store vectors for similarity computation
                for i, node in enumerate(nodes):
                    self.node_vectors[node.id] = text_vectors[i]
                
                self.logger.info(f"Trained classifier on {len(nodes)} nodes")
                return True
        
        except Exception as e:
            self.logger.error(f"Failed to train classifier: {e}")
        
        return False
    
    def classify_text(self, text: str, candidate_nodes: List[TaxonomyNode]) -> List[Tuple[str, float]]:
        """Classify text against candidate taxonomy nodes"""
        
        if not SKLEARN_AVAILABLE or not self.vectorizer or not candidate_nodes:
            return []
        
        try:
            # Vectorize input text
            text_vector = self.vectorizer.transform([text])
            
            # Calculate similarities with candidate nodes
            similarities = []
            
            for node in candidate_nodes:
                if node.id in self.node_vectors:
                    similarity = cosine_similarity(text_vector, self.node_vectors[node.id])[0][0]
                    similarities.append((node.id, float(similarity)))
            
            # Sort by similarity
            similarities.sort(key=lambda x: x[1], reverse=True)
            return similarities
        
        except Exception as e:
            self.logger.error(f"Failed to classify text: {e}")
            return []


class HierarchicalTaxonomyManager:
    """
    Main taxonomy manager implementing 4-tier hierarchy with dynamic evolution.
    Manages Topics → Themes → Concepts → Terms with cross-references and domain adaptation.
    """
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        self.config = config or {}
        
        # Core data structures
        self.nodes: Dict[str, TaxonomyNode] = {}
        self.domains: Dict[str, TaxonomyDomain] = {}
        self.evolution_history: List[TaxonomyEvolutionEvent] = []
        
        # Hierarchical indices
        self.by_level: Dict[TaxonomyLevel, Set[str]] = {
            level: set() for level in TaxonomyLevel
        }
        self.parent_child_map: Dict[str, Set[str]] = defaultdict(set)
        self.child_parent_map: Dict[str, str] = {}
        
        # Cross-reference indices
        self.alias_to_node: Dict[str, str] = {}
        self.domain_to_nodes: Dict[str, Set[str]] = defaultdict(set)
        
        # Configuration
        self.evolution_strategy = TaxonomyEvolutionStrategy(
            self.config.get("evolution_strategy", "balanced")
        )
        self.auto_evolution_enabled = self.config.get("auto_evolution", True)
        self.confidence_threshold = self.config.get("confidence_threshold", 0.7)
        
        # Components
        self.classifier = TaxonomyClassifier(config)
        
        # Graph analysis
        self.taxonomy_graph = None
        if NETWORKX_AVAILABLE:
            self.taxonomy_graph = nx.DiGraph()
        
        self.logger = logging.getLogger(__name__)
        
        # Initialize default domains
        self._initialize_default_domains()
    
    def _initialize_default_domains(self):
        """Initialize default taxonomy domains"""
        
        default_domains = [
            TaxonomyDomain(
                name="general",
                description="General knowledge domain",
                evolution_strategy=TaxonomyEvolutionStrategy.BALANCED
            ),
            TaxonomyDomain(
                name="scientific",
                description="Scientific and technical knowledge",
                evolution_strategy=TaxonomyEvolutionStrategy.CONSERVATIVE
            ),
            TaxonomyDomain(
                name="business",
                description="Business and commercial knowledge",
                evolution_strategy=TaxonomyEvolutionStrategy.AGGRESSIVE
            )
        ]
        
        for domain in default_domains:
            self.domains[domain.name] = domain
    
    def create_node(
        self,
        name: str,
        level: TaxonomyLevel,
        parent_id: Optional[str] = None,
        description: str = "",
        domain: str = "general",
        aliases: Optional[Set[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaxonomyNode:
        """Create a new taxonomy node"""
        
        # Generate unique ID
        node_id = self._generate_node_id(name, level)
        
        # Validate hierarchy constraints
        if parent_id and not self._validate_hierarchy(level, parent_id):
            raise ValueError(f"Invalid hierarchy: {level.value} cannot be child of {self.nodes[parent_id].level.value}")
        
        # Create node
        node = TaxonomyNode(
            id=node_id,
            name=name,
            level=level,
            parent_id=parent_id,
            description=description,
            aliases=aliases or set(),
            metadata=metadata or {},
            domain_tags={domain}
        )
        
        # Store node
        self.nodes[node_id] = node
        self.by_level[level].add(node_id)
        
        # Update hierarchy indices
        if parent_id:
            self.parent_child_map[parent_id].add(node_id)
            self.child_parent_map[node_id] = parent_id
            self.nodes[parent_id].children_ids.add(node_id)
        
        # Update alias index
        self.alias_to_node[name.lower()] = node_id
        for alias in node.aliases:
            self.alias_to_node[alias.lower()] = node_id
        
        # Update domain index
        self.domain_to_nodes[domain].add(node_id)
        
        # Update graph
        if self.taxonomy_graph is not None:
            self.taxonomy_graph.add_node(node_id, **node.metadata)
            if parent_id:
                self.taxonomy_graph.add_edge(parent_id, node_id, relationship="child_of")
        
        # Log evolution event
        self._log_evolution_event("create", [node_id], {"name": name, "level": level.value})
        
        self.logger.info(f"Created taxonomy node: {name} ({level.value}) -> {node_id}")
        return node
    
    def _generate_node_id(self, name: str, level: TaxonomyLevel) -> str:
        """Generate unique node ID"""
        import hashlib
        
        # Create base ID from name and level
        base_id = f"{level.value}:{name.lower().replace(' ', '_')}"
        
        # Add timestamp to ensure uniqueness
        timestamp = str(int(datetime.now().timestamp() * 1000))
        full_string = f"{base_id}:{timestamp}"
        
        # Generate hash
        hash_id = hashlib.sha256(full_string.encode()).hexdigest()[:12]
        return f"{level.value[0]}{hash_id}"
    
    def _validate_hierarchy(self, level: TaxonomyLevel, parent_id: str) -> bool:
        """Validate hierarchical constraints"""
        
        if parent_id not in self.nodes:
            return False
        
        parent_level = self.nodes[parent_id].level
        
        # Define valid parent-child relationships
        valid_relationships = {
            TaxonomyLevel.THEME: {TaxonomyLevel.TOPIC},
            TaxonomyLevel.CONCEPT: {TaxonomyLevel.THEME},
            TaxonomyLevel.TERM: {TaxonomyLevel.CONCEPT}
        }
        
        return level in valid_relationships and parent_level in valid_relationships[level]
    
    def get_node(self, identifier: str) -> Optional[TaxonomyNode]:
        """Get node by ID or alias"""
        
        # Try direct ID lookup
        if identifier in self.nodes:
            return self.nodes[identifier]
        
        # Try alias lookup
        identifier_lower = identifier.lower()
        if identifier_lower in self.alias_to_node:
            node_id = self.alias_to_node[identifier_lower]
            return self.nodes[node_id]
        
        return None
    
    def get_children(self, node_id: str, recursive: bool = False) -> List[TaxonomyNode]:
        """Get child nodes"""
        
        if node_id not in self.nodes:
            return []
        
        children = []
        direct_children = self.parent_child_map.get(node_id, set())
        
        for child_id in direct_children:
            if child_id in self.nodes:
                children.append(self.nodes[child_id])
                
                # Recursively get grandchildren if requested
                if recursive:
                    children.extend(self.get_children(child_id, recursive=True))
        
        return children
    
    def get_ancestors(self, node_id: str) -> List[TaxonomyNode]:
        """Get all ancestor nodes up the hierarchy"""
        
        ancestors = []
        current_id = node_id
        
        while current_id and current_id in self.child_parent_map:
            parent_id = self.child_parent_map[current_id]
            if parent_id in self.nodes:
                ancestors.append(self.nodes[parent_id])
                current_id = parent_id
            else:
                break
        
        return ancestors
    
    def get_path_to_root(self, node_id: str) -> List[TaxonomyNode]:
        """Get full path from node to root"""
        
        if node_id not in self.nodes:
            return []
        
        path = [self.nodes[node_id]]
        path.extend(self.get_ancestors(node_id))
        
        return path
    
    def classify_concept(
        self, 
        concept: str, 
        context: str = "", 
        domain: str = "general"
    ) -> List[Tuple[TaxonomyNode, float]]:
        """Classify a concept into the taxonomy"""
        
        # Prepare classification text
        classification_text = f"{concept} {context}".strip()
        
        # Get candidate nodes from the specified domain
        candidate_nodes = [
            self.nodes[node_id] 
            for node_id in self.domain_to_nodes.get(domain, set())
            if node_id in self.nodes
        ]
        
        # Use classifier if available
        if self.classifier and candidate_nodes:
            similarities = self.classifier.classify_text(classification_text, candidate_nodes)
            
            # Convert to TaxonomyNode results
            results = []
            for node_id, similarity in similarities:
                if node_id in self.nodes and similarity > 0.3:  # Minimum similarity threshold
                    results.append((self.nodes[node_id], similarity))
            
            return results[:10]  # Top 10 results
        
        # Fallback: simple text matching
        return self._classify_concept_simple(concept, domain)
    
    def _classify_concept_simple(self, concept: str, domain: str) -> List[Tuple[TaxonomyNode, float]]:
        """Simple text-based classification fallback"""
        
        concept_lower = concept.lower()
        results = []
        
        # Check exact matches and aliases
        for node_id in self.domain_to_nodes.get(domain, set()):
            if node_id not in self.nodes:
                continue
            
            node = self.nodes[node_id]
            
            # Exact name match
            if node.name.lower() == concept_lower:
                results.append((node, 1.0))
                continue
            
            # Alias match
            if concept_lower in [alias.lower() for alias in node.aliases]:
                results.append((node, 0.9))
                continue
            
            # Partial match in name or description
            if concept_lower in node.name.lower():
                results.append((node, 0.7))
            elif concept_lower in node.description.lower():
                results.append((node, 0.5))
        
        # Sort by confidence
        results.sort(key=lambda x: x[1], reverse=True)
        return results[:5]
    
    def add_cross_reference(self, node_id1: str, node_id2: str, relationship_type: str = "related"):
        """Add cross-reference between nodes"""
        
        if node_id1 not in self.nodes or node_id2 not in self.nodes:
            return False
        
        # Add bidirectional cross-reference
        self.nodes[node_id1].related_nodes.add(node_id2)
        self.nodes[node_id2].related_nodes.add(node_id1)
        
        # Update graph if available
        if self.taxonomy_graph is not None:
            self.taxonomy_graph.add_edge(node_id1, node_id2, relationship=relationship_type)
            self.taxonomy_graph.add_edge(node_id2, node_id1, relationship=relationship_type)
        
        self.logger.debug(f"Added cross-reference: {node_id1} <-> {node_id2} ({relationship_type})")
        return True
    
    def suggest_taxonomy_improvements(self) -> List[Dict[str, Any]]:
        """Analyze taxonomy and suggest improvements"""
        
        suggestions = []
        
        # 1. Find orphaned nodes (no children, low usage)
        for level in [TaxonomyLevel.TOPIC, TaxonomyLevel.THEME, TaxonomyLevel.CONCEPT]:
            for node_id in self.by_level[level]:
                node = self.nodes[node_id]
                if (not node.children_ids and 
                    node.usage_count < 5 and 
                    (datetime.now() - node.creation_date).days > 30):
                    
                    suggestions.append({
                        "type": "remove_orphaned",
                        "node_id": node_id,
                        "reason": "Low usage orphaned node",
                        "confidence": 0.7
                    })
        
        # 2. Find potential merges (similar names/aliases)
        similar_pairs = self._find_similar_nodes()
        for node_id1, node_id2, similarity in similar_pairs:
            if similarity > 0.8:
                suggestions.append({
                    "type": "merge_nodes",
                    "nodes": [node_id1, node_id2],
                    "reason": f"High similarity ({similarity:.2f})",
                    "confidence": similarity
                })
        
        # 3. Suggest new intermediate levels for dense branches
        dense_branches = self._find_dense_branches()
        for parent_id, child_count in dense_branches:
            if child_count > 10:
                suggestions.append({
                    "type": "add_intermediate_level",
                    "parent_id": parent_id,
                    "child_count": child_count,
                    "reason": f"Dense branch with {child_count} children",
                    "confidence": 0.6
                })
        
        return suggestions
    
    def _find_similar_nodes(self) -> List[Tuple[str, str, float]]:
        """Find potentially similar nodes for merging"""
        
        similar_pairs = []
        
        # Compare nodes at the same level
        for level in TaxonomyLevel:
            level_nodes = [self.nodes[nid] for nid in self.by_level[level] if nid in self.nodes]
            
            for i, node1 in enumerate(level_nodes):
                for j, node2 in enumerate(level_nodes[i+1:], i+1):
                    similarity = self._calculate_node_similarity(node1, node2)
                    if similarity > 0.5:
                        similar_pairs.append((node1.id, node2.id, similarity))
        
        return sorted(similar_pairs, key=lambda x: x[2], reverse=True)
    
    def _calculate_node_similarity(self, node1: TaxonomyNode, node2: TaxonomyNode) -> float:
        """Calculate similarity between two nodes"""
        
        # Simple similarity based on name and aliases
        all_names1 = {node1.name.lower()} | {alias.lower() for alias in node1.aliases}
        all_names2 = {node2.name.lower()} | {alias.lower() for alias in node2.aliases}
        
        # Jaccard similarity
        intersection = len(all_names1 & all_names2)
        union = len(all_names1 | all_names2)
        
        return intersection / union if union > 0 else 0.0
    
    def _find_dense_branches(self) -> List[Tuple[str, int]]:
        """Find branches with too many direct children"""
        
        dense_branches = []
        
        for node_id, children in self.parent_child_map.items():
            if len(children) > 5:  # Threshold for "dense"
                dense_branches.append((node_id, len(children)))
        
        return sorted(dense_branches, key=lambda x: x[1], reverse=True)
    
    def auto_evolve_taxonomy(self, trigger_data: Dict[str, Any]) -> List[TaxonomyEvolutionEvent]:
        """Automatically evolve taxonomy based on usage patterns"""
        
        if not self.auto_evolution_enabled:
            return []
        
        events = []
        
        # Get suggestions
        suggestions = self.suggest_taxonomy_improvements()
        
        # Apply suggestions based on evolution strategy
        confidence_threshold = {
            TaxonomyEvolutionStrategy.CONSERVATIVE: 0.9,
            TaxonomyEvolutionStrategy.BALANCED: 0.7,
            TaxonomyEvolutionStrategy.AGGRESSIVE: 0.5
        }[self.evolution_strategy]
        
        for suggestion in suggestions:
            if suggestion["confidence"] >= confidence_threshold:
                event = self._apply_suggestion(suggestion, trigger_data)
                if event:
                    events.append(event)
        
        return events
    
    def _apply_suggestion(self, suggestion: Dict[str, Any], trigger_data: Dict[str, Any]) -> Optional[TaxonomyEvolutionEvent]:
        """Apply a taxonomy evolution suggestion"""
        
        try:
            if suggestion["type"] == "remove_orphaned":
                return self._remove_node(suggestion["node_id"], suggestion)
            
            elif suggestion["type"] == "merge_nodes":
                return self._merge_nodes(suggestion["nodes"], suggestion)
            
            elif suggestion["type"] == "add_intermediate_level":
                return self._add_intermediate_level(suggestion["parent_id"], suggestion)
        
        except Exception as e:
            self.logger.error(f"Failed to apply suggestion {suggestion['type']}: {e}")
        
        return None
    
    def _remove_node(self, node_id: str, suggestion: Dict[str, Any]) -> Optional[TaxonomyEvolutionEvent]:
        """Remove an orphaned node"""
        
        if node_id not in self.nodes:
            return None
        
        node = self.nodes[node_id]
        
        # Remove from all indices
        del self.nodes[node_id]
        self.by_level[node.level].discard(node_id)
        
        # Clean up hierarchy
        if node.parent_id:
            self.parent_child_map[node.parent_id].discard(node_id)
            if node.parent_id in self.nodes:
                self.nodes[node.parent_id].children_ids.discard(node_id)
        
        # Clean up aliases
        for alias in [node.name.lower()] + list(node.aliases):
            if self.alias_to_node.get(alias.lower()) == node_id:
                del self.alias_to_node[alias.lower()]
        
        # Clean up domain mapping
        for domain in node.domain_tags:
            self.domain_to_nodes[domain].discard(node_id)
        
        # Update graph
        if self.taxonomy_graph is not None:
            self.taxonomy_graph.remove_node(node_id)
        
        # Create evolution event
        event = TaxonomyEvolutionEvent(
            event_id=self._generate_event_id(),
            event_type="remove",
            timestamp=datetime.now(),
            affected_nodes=[node_id],
            changes={"removed_node": node.name, "reason": suggestion["reason"]},
            confidence=suggestion["confidence"]
        )
        
        self.evolution_history.append(event)
        return event
    
    def _merge_nodes(self, node_ids: List[str], suggestion: Dict[str, Any]) -> Optional[TaxonomyEvolutionEvent]:
        """Merge similar nodes"""
        
        if len(node_ids) != 2 or not all(nid in self.nodes for nid in node_ids):
            return None
        
        node1 = self.nodes[node_ids[0]]
        node2 = self.nodes[node_ids[1]]
        
        # Keep the node with higher usage
        primary_node = node1 if node1.usage_count >= node2.usage_count else node2
        secondary_node = node2 if primary_node == node1 else node1
        
        # Merge aliases
        primary_node.aliases.update(secondary_node.aliases)
        primary_node.aliases.add(secondary_node.name)
        
        # Merge metadata
        primary_node.metadata.update(secondary_node.metadata)
        
        # Merge children
        primary_node.children_ids.update(secondary_node.children_ids)
        for child_id in secondary_node.children_ids:
            if child_id in self.nodes:
                self.nodes[child_id].parent_id = primary_node.id
                self.child_parent_map[child_id] = primary_node.id
        
        # Update usage
        primary_node.usage_count += secondary_node.usage_count
        primary_node.last_modified = datetime.now()
        
        # Remove secondary node
        self._remove_node(secondary_node.id, {"reason": "merged", "confidence": 1.0})
        
        # Create evolution event
        event = TaxonomyEvolutionEvent(
            event_id=self._generate_event_id(),
            event_type="merge",
            timestamp=datetime.now(),
            affected_nodes=[primary_node.id, secondary_node.id],
            changes={
                "primary_node": primary_node.id,
                "merged_node": secondary_node.id,
                "reason": suggestion["reason"]
            },
            confidence=suggestion["confidence"]
        )
        
        self.evolution_history.append(event)
        return event
    
    def _generate_event_id(self) -> str:
        """Generate unique event ID"""
        import uuid
        return str(uuid.uuid4())[:8]
    
    def get_taxonomy_statistics(self) -> Dict[str, Any]:
        """Get comprehensive taxonomy statistics"""
        
        stats = {
            "total_nodes": len(self.nodes),
            "by_level": {level.value: len(nodes) for level, nodes in self.by_level.items()},
            "domains": list(self.domains.keys()),
            "evolution_events": len(self.evolution_history),
            "avg_depth": self._calculate_average_depth(),
            "cross_references": sum(len(node.related_nodes) for node in self.nodes.values()) // 2,
            "orphaned_nodes": self._count_orphaned_nodes(),
            "dense_branches": len(self._find_dense_branches())
        }
        
        return stats
    
    def _calculate_average_depth(self) -> float:
        """Calculate average depth of taxonomy"""
        
        depths = []
        
        for level in [TaxonomyLevel.TERM]:  # Start from leaf level
            for node_id in self.by_level[level]:
                path = self.get_path_to_root(node_id)
                depths.append(len(path))
        
        return sum(depths) / len(depths) if depths else 0.0
    
    def _count_orphaned_nodes(self) -> int:
        """Count nodes with no children and low usage"""
        
        count = 0
        for node in self.nodes.values():
            if (not node.children_ids and 
                node.usage_count < 3 and 
                node.level != TaxonomyLevel.TERM):
                count += 1
        
        return count
    
    def export_taxonomy(self, format: str = "json") -> Union[str, Dict[str, Any]]:
        """Export taxonomy in specified format"""
        
        export_data = {
            "export_timestamp": datetime.now().isoformat(),
            "taxonomy_stats": self.get_taxonomy_statistics(),
            "domains": {
                name: {
                    "name": domain.name,
                    "description": domain.description,
                    "root_topics": list(domain.root_topics),
                    "domain_vocabulary": list(domain.domain_vocabulary),
                    "evolution_strategy": domain.evolution_strategy.value
                }
                for name, domain in self.domains.items()
            },
            "nodes": {
                node_id: {
                    "id": node.id,
                    "name": node.name,
                    "level": node.level.value,
                    "parent_id": node.parent_id,
                    "children_ids": list(node.children_ids),
                    "aliases": list(node.aliases),
                    "description": node.description,
                    "metadata": node.metadata,
                    "creation_date": node.creation_date.isoformat(),
                    "last_modified": node.last_modified.isoformat(),
                    "usage_count": node.usage_count,
                    "confidence_score": node.confidence_score,
                    "related_nodes": list(node.related_nodes),
                    "domain_tags": list(node.domain_tags)
                }
                for node_id, node in self.nodes.items()
            },
            "evolution_history": [
                {
                    "event_id": event.event_id,
                    "event_type": event.event_type,
                    "timestamp": event.timestamp.isoformat(),
                    "affected_nodes": event.affected_nodes,
                    "changes": event.changes,
                    "confidence": event.confidence,
                    "triggering_evidence": event.triggering_evidence
                }
                for event in self.evolution_history
            ]
        }
        
        if format.lower() == "json":
            return json.dumps(export_data, indent=2)
        else:
            return export_data
    
    async def import_taxonomy(self, data: Union[str, Dict[str, Any]]) -> bool:
        """Import taxonomy from exported data"""
        
        try:
            if isinstance(data, str):
                import_data = json.loads(data)
            else:
                import_data = data
            
            # Clear existing data
            self.nodes.clear()
            self.domains.clear()
            self.evolution_history.clear()
            
            # Reset indices
            for level in TaxonomyLevel:
                self.by_level[level].clear()
            self.parent_child_map.clear()
            self.child_parent_map.clear()
            self.alias_to_node.clear()
            self.domain_to_nodes.clear()
            
            # Import domains
            for domain_data in import_data.get("domains", {}).values():
                domain = TaxonomyDomain(
                    name=domain_data["name"],
                    description=domain_data["description"],
                    root_topics=set(domain_data.get("root_topics", [])),
                    domain_vocabulary=set(domain_data.get("domain_vocabulary", [])),
                    evolution_strategy=TaxonomyEvolutionStrategy(domain_data.get("evolution_strategy", "balanced"))
                )
                self.domains[domain.name] = domain
            
            # Import nodes
            for node_data in import_data.get("nodes", {}).values():
                node = TaxonomyNode(
                    id=node_data["id"],
                    name=node_data["name"],
                    level=TaxonomyLevel(node_data["level"]),
                    parent_id=node_data.get("parent_id"),
                    children_ids=set(node_data.get("children_ids", [])),
                    aliases=set(node_data.get("aliases", [])),
                    description=node_data.get("description", ""),
                    metadata=node_data.get("metadata", {}),
                    creation_date=datetime.fromisoformat(node_data["creation_date"]),
                    last_modified=datetime.fromisoformat(node_data["last_modified"]),
                    usage_count=node_data.get("usage_count", 0),
                    confidence_score=node_data.get("confidence_score", 0.8),
                    related_nodes=set(node_data.get("related_nodes", [])),
                    domain_tags=set(node_data.get("domain_tags", ["general"]))
                )
                
                # Store node and update indices
                self.nodes[node.id] = node
                self.by_level[node.level].add(node.id)
                
                if node.parent_id:
                    self.parent_child_map[node.parent_id].add(node.id)
                    self.child_parent_map[node.id] = node.parent_id
                
                # Update alias index
                self.alias_to_node[node.name.lower()] = node.id
                for alias in node.aliases:
                    self.alias_to_node[alias.lower()] = node.id
                
                # Update domain index
                for domain in node.domain_tags:
                    self.domain_to_nodes[domain].add(node.id)
            
            # Import evolution history
            for event_data in import_data.get("evolution_history", []):
                event = TaxonomyEvolutionEvent(
                    event_id=event_data["event_id"],
                    event_type=event_data["event_type"],
                    timestamp=datetime.fromisoformat(event_data["timestamp"]),
                    affected_nodes=event_data["affected_nodes"],
                    changes=event_data["changes"],
                    confidence=event_data["confidence"],
                    triggering_evidence=event_data.get("triggering_evidence", [])
                )
                self.evolution_history.append(event)
            
            # Rebuild graph if NetworkX is available
            if self.taxonomy_graph is not None:
                self.taxonomy_graph.clear()
                for node in self.nodes.values():
                    self.taxonomy_graph.add_node(node.id, **node.metadata)
                    if node.parent_id:
                        self.taxonomy_graph.add_edge(node.parent_id, node.id, relationship="child_of")
                    for related_id in node.related_nodes:
                        if related_id in self.nodes:
                            self.taxonomy_graph.add_edge(node.id, related_id, relationship="related")
            
            self.logger.info(f"Successfully imported taxonomy with {len(self.nodes)} nodes")
            return True
            
        except Exception as e:
            self.logger.error(f"Failed to import taxonomy: {e}")
            return False
    
    def _log_evolution_event(self, event_type: str, affected_nodes: List[str], changes: Dict[str, Any]):
        """Log a taxonomy evolution event"""
        
        event = TaxonomyEvolutionEvent(
            event_id=self._generate_event_id(),
            event_type=event_type,
            timestamp=datetime.now(),
            affected_nodes=affected_nodes,
            changes=changes,
            confidence=1.0  # Manual operations have full confidence
        )
        
        self.evolution_history.append(event)
        
        # Keep history manageable
        if len(self.evolution_history) > 1000:
            self.evolution_history = self.evolution_history[-800:]  # Keep last 800 events