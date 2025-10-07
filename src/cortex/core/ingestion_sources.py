"""
Ingestion Source Configuration

Defines ingestion sources, quality scoring, and metadata schema
for multi-source document ingestion.
"""

from enum import Enum
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field


class IngestionSource(str, Enum):
    """Supported document ingestion sources"""
    CALIBRE = "calibre"
    READEST = "readest"
    LOGSEQ = "logseq"
    OBSIDIAN = "obsidian"
    WEB_CLIPPER = "web_clipper"
    KARAKEEP = "karakeep"
    REDDIT = "reddit"
    EBOOK = "ebook"
    MANUAL = "manual"
    API = "api"
    FILESYSTEM = "filesystem"


class QualityMetrics(BaseModel):
    """Quality assessment metrics for ingested documents"""
    completeness: float = Field(default=1.0, ge=0, le=1, description="Content completeness score")
    readability: float = Field(default=1.0, ge=0, le=1, description="Text readability score")
    structure: float = Field(default=1.0, ge=0, le=1, description="Document structure quality")
    metadata_richness: float = Field(default=1.0, ge=0, le=1, description="Metadata completeness")

    def overall_score(self) -> float:
        """Calculate weighted overall quality score"""
        weights = {
            'completeness': 0.3,
            'readability': 0.25,
            'structure': 0.25,
            'metadata_richness': 0.2
        }
        return (
            self.completeness * weights['completeness'] +
            self.readability * weights['readability'] +
            self.structure * weights['structure'] +
            self.metadata_richness * weights['metadata_richness']
        )


class HierarchyConfig(BaseModel):
    """Configuration for hierarchical path management"""
    separator: str = Field(default="/", description="Path separator")
    max_depth: int = Field(default=10, ge=1, le=20, description="Maximum hierarchy depth")
    include_source: bool = Field(default=True, description="Include source in path")
    include_category: bool = Field(default=True, description="Include category in path")


class SourceMetadata(BaseModel):
    """Extended metadata schema for each source type"""
    required_fields: List[str] = Field(default_factory=list)
    optional_fields: List[str] = Field(default_factory=list)
    custom_fields: Dict[str, Any] = Field(default_factory=dict)


class SourceConfig(BaseModel):
    """Configuration for each ingestion source"""
    source_type: IngestionSource
    enabled: bool = Field(default=True, description="Whether source is enabled")
    quality_threshold: float = Field(default=0.7, ge=0, le=1, description="Minimum quality score")
    enable_hierarchy: bool = Field(default=True, description="Use hierarchical paths")
    hierarchy_config: HierarchyConfig = Field(default_factory=HierarchyConfig)
    metadata_schema: SourceMetadata = Field(default_factory=SourceMetadata)
    auto_categorize: bool = Field(default=True, description="Automatic categorization")
    priority: int = Field(default=5, ge=1, le=10, description="Processing priority (1=highest)")

    class Config:
        use_enum_values = True


# Default configurations for each source type
DEFAULT_SOURCE_CONFIGS: Dict[str, SourceConfig] = {
    "calibre": SourceConfig(
        source_type=IngestionSource.CALIBRE,
        quality_threshold=0.8,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=5,
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["title", "author", "isbn"],
            optional_fields=["publisher", "publication_date", "series", "tags"],
            custom_fields={"library_id": "string", "format": "string"}
        ),
        priority=3
    ),

    "readest": SourceConfig(
        source_type=IngestionSource.READEST,
        quality_threshold=0.75,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=4,
            include_source=True,
            include_category=False
        ),
        metadata_schema=SourceMetadata(
            required_fields=["title", "file_path"],
            optional_fields=["author", "reading_progress", "highlights", "annotations"],
            custom_fields={"reading_session_id": "string", "last_position": "integer"}
        ),
        priority=2
    ),

    "logseq": SourceConfig(
        source_type=IngestionSource.LOGSEQ,
        quality_threshold=0.7,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=8,
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["page_name", "namespace"],
            optional_fields=["tags", "references", "created_at", "updated_at"],
            custom_fields={"graph_name": "string", "journal_entry": "boolean"}
        ),
        priority=1
    ),

    "web_clipper": SourceConfig(
        source_type=IngestionSource.WEB_CLIPPER,
        quality_threshold=0.65,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=3,
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["url", "title"],
            optional_fields=["author", "site_name", "excerpt", "clipped_at"],
            custom_fields={"clip_type": "string", "selector": "string"}
        ),
        priority=4
    ),

    "karakeep": SourceConfig(
        source_type=IngestionSource.KARAKEEP,
        quality_threshold=0.7,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=5,
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["bookmark_id", "title"],
            optional_fields=[
                "url", "bookmark_type", "note", "summary",
                "favourited", "archived", "tags", "ai_tags",
                "human_tags", "assets", "screenshot_url",
                "ocr_text", "tagging_status", "summarization_status"
            ],
            custom_fields={
                "bookmark_id": "string",
                "bookmark_type": "string",
                "content_type": "string",
                "ai_summary": "string",
                "quality_score": "float",
                "has_assets": "boolean",
                "asset_count": "integer"
            }
        ),
        priority=3
    ),

    "manual": SourceConfig(
        source_type=IngestionSource.MANUAL,
        quality_threshold=0.6,
        enable_hierarchy=False,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=3,
            include_source=False,
            include_category=False
        ),
        metadata_schema=SourceMetadata(
            required_fields=["title"],
            optional_fields=["description", "tags"],
            custom_fields={}
        ),
        priority=5
    ),

    "api": SourceConfig(
        source_type=IngestionSource.API,
        quality_threshold=0.75,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=5,
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["source_id", "content"],
            optional_fields=["timestamp", "user_id", "session_id"],
            custom_fields={"api_version": "string", "endpoint": "string"}
        ),
        priority=3
    ),

    "filesystem": SourceConfig(
        source_type=IngestionSource.FILESYSTEM,
        quality_threshold=0.7,
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=10,
            include_source=False,
            include_category=False
        ),
        metadata_schema=SourceMetadata(
            required_fields=["file_path"],
            optional_fields=["file_size", "mime_type", "created_at", "modified_at"],
            custom_fields={"watched_directory": "string"}
        ),
        priority=6
    ),

    "reddit": SourceConfig(
        source_type=IngestionSource.REDDIT,
        quality_threshold=0.6,  # Lower due to varying comment quality
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=8,  # Deep comment nesting
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["post_id", "subreddit"],
            optional_fields=[
                "author", "score", "upvote_ratio", "num_comments",
                "over_18", "is_self", "link_flair", "author_flair",
                "awards", "engagement_score", "permalink", "created_utc"
            ],
            custom_fields={
                "post_id": "string",
                "subreddit": "string",
                "engagement_score": "float",
                "neo4j_relationships": "object",  # Hierarchical comment relationships
                "award_count": "integer",
                "over_18": "boolean"
            }
        ),
        priority=4
    ),

    "ebook": SourceConfig(
        source_type=IngestionSource.EBOOK,
        quality_threshold=0.8,  # High quality threshold for published books
        enable_hierarchy=True,
        hierarchy_config=HierarchyConfig(
            separator="/",
            max_depth=6,  # book → author → series → volume → chapter → section
            include_source=True,
            include_category=True
        ),
        metadata_schema=SourceMetadata(
            required_fields=["file_path"],
            optional_fields=[
                "title", "author", "publisher", "language", "identifier",
                "date", "description", "subject", "isbn", "chapters_count",
                "total_words", "table_of_contents", "chapters", "ebook_format"
            ],
            custom_fields={
                "ebook_format": "string",  # EPUB, MOBI, etc.
                "isbn": "string",
                "publisher": "string",
                "publication_date": "string",
                "chapters_count": "integer",
                "total_words": "integer",
                "extraction_method": "string",
                "hierarchical_structure": "object",  # Book → chapters → sections
                "quality_score": "float",
                "chapters": "array",  # Chapter metadata list
                "table_of_contents": "array",  # TOC structure
                "hierarchical_chunks": "array",  # Neo4j relationship data
            }
        ),
        priority=2  # High priority for ebooks
    )
}


def get_source_config(source_type: str) -> SourceConfig:
    """
    Get configuration for a specific ingestion source.

    Args:
        source_type: Name of the ingestion source

    Returns:
        SourceConfig instance for the specified source

    Raises:
        ValueError: If source type is not recognized
    """
    if source_type not in DEFAULT_SOURCE_CONFIGS:
        raise ValueError(f"Unknown ingestion source: {source_type}")

    return DEFAULT_SOURCE_CONFIGS[source_type]


def build_hierarchical_path(
    source: IngestionSource,
    category: Optional[str] = None,
    subcategories: Optional[List[str]] = None,
    config: Optional[HierarchyConfig] = None
) -> str:
    """
    Build hierarchical path for document organization.

    Args:
        source: Ingestion source type
        category: Primary category
        subcategories: List of subcategories (ordered from general to specific)
        config: Hierarchy configuration (uses default if None)

    Returns:
        Formatted hierarchical path string
    """
    if config is None:
        config = HierarchyConfig()

    path_parts = []

    # Add source if configured
    if config.include_source:
        path_parts.append(source.value)

    # Add category if configured and provided
    if config.include_category and category:
        path_parts.append(category)

    # Add subcategories up to max depth
    if subcategories:
        remaining_depth = config.max_depth - len(path_parts)
        path_parts.extend(subcategories[:remaining_depth])

    return config.separator.join(path_parts)


def calculate_quality_score(
    content_length: int,
    has_metadata: bool,
    has_structure: bool,
    readability_score: Optional[float] = None
) -> float:
    """
    Calculate quality score for ingested document.

    Args:
        content_length: Length of document content
        has_metadata: Whether document has metadata
        has_structure: Whether document has structural elements
        readability_score: Optional readability assessment (0-1)

    Returns:
        Overall quality score (0-1)
    """
    metrics = QualityMetrics()

    # Completeness based on content length
    if content_length < 100:
        metrics.completeness = 0.3
    elif content_length < 500:
        metrics.completeness = 0.6
    elif content_length < 2000:
        metrics.completeness = 0.8
    else:
        metrics.completeness = 1.0

    # Metadata richness
    metrics.metadata_richness = 1.0 if has_metadata else 0.3

    # Structure quality
    metrics.structure = 1.0 if has_structure else 0.5

    # Readability
    if readability_score is not None:
        metrics.readability = readability_score

    return metrics.overall_score()
