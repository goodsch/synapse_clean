"""
Cortex Services

Business logic services for document ingestion, processing,
and knowledge graph management.
"""

from .ingestion import IngestionManager
from .knowledge_graph import KnowledgeGraphService

# Note: fuzzy_search_service and qdrant_schema_manager have complex dependencies
# Import them directly when needed:
#   from cortex.services.fuzzy_search_service import FuzzySearchService
#   from cortex.services.qdrant_schema_manager import QdrantSchemaManager

from .karakeep_selector import (
    KarakeepContentSelector,
    BookmarkContent,
    SelectionCriteria,
    SelectionResult,
    ContentType,
    SelectionStrategy,
    ContentCategory,
    ContentCategorizer,
    QualityAssessor,
    create_bookmark_from_dict,
    select_high_quality_bookmarks,
)

__all__ = [
    # Core services
    "IngestionManager",
    "KnowledgeGraphService",

    # Karakeep content selection
    "KarakeepContentSelector",
    "BookmarkContent",
    "SelectionCriteria",
    "SelectionResult",
    "ContentType",
    "SelectionStrategy",
    "ContentCategory",
    "ContentCategorizer",
    "QualityAssessor",
    "create_bookmark_from_dict",
    "select_high_quality_bookmarks",
]