"""
Synapse Knowledge Graph Module

Enhanced knowledge graph components with neural pathway functionality,
11 relationship types, and hierarchical taxonomy management.

This module provides:
- Enhanced graph client with neural pathway structures
- Comprehensive relationship extraction with confidence scoring
- Hierarchical taxonomy management (Topics → Themes → Concepts → Terms)
- Cross-reference management and domain-specific adaptations
- Graph consistency validation and temporal tracking
"""

from .enhanced_graph import (
    RelationshipType,
    RelationshipSchema,
    TaxonomyLevel,
    NeuralPathway,
    EnhancedCogneeClient
)

from .relationship_extractor import (
    RelationshipEvidence,
    ExtractedRelationship,
    RelationshipPatternMatcher,
    NeuralRelationshipExtractor,
    ComprehensiveRelationshipExtractor
)

from .taxonomy_manager import (
    TaxonomyEvolutionStrategy,
    TaxonomyNode,
    TaxonomyDomain,
    TaxonomyEvolutionEvent,
    TaxonomyClassifier,
    HierarchicalTaxonomyManager
)

__version__ = "1.0.0"

__all__ = [
    # Enhanced Graph Components
    "RelationshipType",
    "RelationshipSchema", 
    "TaxonomyLevel",
    "NeuralPathway",
    "EnhancedCogneeClient",
    
    # Relationship Extraction
    "RelationshipEvidence",
    "ExtractedRelationship",
    "RelationshipPatternMatcher",
    "NeuralRelationshipExtractor", 
    "ComprehensiveRelationshipExtractor",
    
    # Taxonomy Management
    "TaxonomyEvolutionStrategy",
    "TaxonomyNode",
    "TaxonomyDomain",
    "TaxonomyEvolutionEvent", 
    "TaxonomyClassifier",
    "HierarchicalTaxonomyManager"
]


def create_knowledge_system(config: dict = None):
    """
    Factory function to create a complete knowledge system with all components.
    
    Args:
        config: Optional configuration dictionary
        
    Returns:
        Dictionary containing initialized components:
        - graph_client: EnhancedCogneeClient
        - extractor: ComprehensiveRelationshipExtractor
        - taxonomy: HierarchicalTaxonomyManager
    """
    
    config = config or {}
    
    # Initialize components
    graph_client = EnhancedCogneeClient(config.get('graph', {}))
    extractor = ComprehensiveRelationshipExtractor(config.get('extraction', {}))
    taxonomy = HierarchicalTaxonomyManager(config.get('taxonomy', {}))
    
    return {
        'graph_client': graph_client,
        'extractor': extractor,
        'taxonomy': taxonomy
    }


# Relationship type shortcuts for easier access
CAUSAL = RelationshipType.CAUSAL
HIERARCHICAL = RelationshipType.HIERARCHICAL
SEMANTIC = RelationshipType.SEMANTIC
TEMPORAL = RelationshipType.TEMPORAL
SPATIAL = RelationshipType.SPATIAL
COMPOSITIONAL = RelationshipType.COMPOSITIONAL
COMPARATIVE = RelationshipType.COMPARATIVE
FUNCTIONAL = RelationshipType.FUNCTIONAL
EVIDENTIAL = RelationshipType.EVIDENTIAL
ASSOCIATIVE = RelationshipType.ASSOCIATIVE
DEFINITIONAL = RelationshipType.DEFINITIONAL

# Taxonomy level shortcuts
TOPIC = TaxonomyLevel.TOPIC
THEME = TaxonomyLevel.THEME
CONCEPT = TaxonomyLevel.CONCEPT
TERM = TaxonomyLevel.TERM