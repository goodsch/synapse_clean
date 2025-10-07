"""
Synapse Neural Processor
A sophisticated text processing system that mimics neural pathways for understanding and organizing information.
"""

from .core.neural_engine import NeuralEngine, RelationType, NeuralPathway, ConceptNode
from .core.pathway_manager import PathwayManager
from .core.enhanced_pathway_mechanisms import (
    RelationshipCategory,
    RELATIONSHIP_CATEGORIES,
    DECAY_RATES,
    INITIAL_STRENGTHS,
    EnhancedPathwaySystem,
    ConsolidationEngine,
)
from .pipelines.text_pipeline import TextProcessingPipeline

__version__ = "1.0.0"
__all__ = [
    "NeuralEngine",
    "PathwayManager",
    "TextProcessingPipeline",
    "RelationType",
    "NeuralPathway",
    "ConceptNode",
    "RelationshipCategory",
    "RELATIONSHIP_CATEGORIES",
    "DECAY_RATES",
    "INITIAL_STRENGTHS",
    "EnhancedPathwaySystem",
    "ConsolidationEngine",
]