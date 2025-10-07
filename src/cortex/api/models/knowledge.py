"""
Pydantic models for knowledge management API endpoints.
"""
from typing import List, Dict, Any, Optional, Union, Set
from datetime import datetime
from pydantic import BaseModel, Field, validator, HttpUrl
from enum import Enum


class ContentType(str, Enum):
    """Types of content that can be ingested."""
    TEXT = "text"
    PDF = "pdf"
    HTML = "html"
    MARKDOWN = "markdown"
    JSON = "json"


class IngestionMode(str, Enum):
    """Content ingestion processing modes."""
    FAST = "fast"
    COMPREHENSIVE = "comprehensive"
    SEMANTIC = "semantic"


class ContentSource(BaseModel):
    """Information about content source."""
    url: Optional[HttpUrl] = None
    title: Optional[str] = None
    author: Optional[str] = None
    publication_date: Optional[datetime] = None
    domain: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class IngestionRequest(BaseModel):
    """Request model for content ingestion."""
    content: str = Field(..., min_length=1, max_length=100000, description="Content to ingest")
    content_type: ContentType = Field(default=ContentType.TEXT, description="Type of content")
    mode: IngestionMode = Field(default=IngestionMode.COMPREHENSIVE, description="Processing mode")
    source: Optional[ContentSource] = None
    tags: Set[str] = Field(default_factory=set, description="Content tags")
    extract_entities: bool = Field(default=True, description="Whether to extract named entities")
    generate_embeddings: bool = Field(default=True, description="Whether to generate embeddings")
    
    @validator('content')
    def validate_content(cls, v):
        if not v.strip():
            raise ValueError("Content cannot be empty or whitespace only")
        return v.strip()
    
    @validator('tags')
    def validate_tags(cls, v):
        if len(v) > 20:
            raise ValueError("Maximum 20 tags allowed")
        for tag in v:
            if len(tag) > 50:
                raise ValueError("Tags must be under 50 characters")
        return v


class KnowledgeChunk(BaseModel):
    """Represents a chunk of processed knowledge."""
    id: str
    content: str
    embedding_vector: Optional[List[float]] = None
    start_position: int
    end_position: int
    importance_score: float = Field(..., ge=0.0, le=1.0)
    chunk_type: str = Field(default="text")


class ExtractedEntity(BaseModel):
    """Named entity extracted from content."""
    text: str
    label: str
    start_pos: int
    end_pos: int
    confidence: float = Field(..., ge=0.0, le=1.0)
    entity_id: Optional[str] = None


class IngestionResult(BaseModel):
    """Result of content ingestion."""
    content_id: str
    ingested_at: datetime
    chunks: List[KnowledgeChunk]
    entities: List[ExtractedEntity]
    summary: Optional[str] = None
    key_concepts: List[str] = Field(default_factory=list)
    processing_stats: Dict[str, Any] = Field(default_factory=dict)
    ingestion_time_ms: float


class SearchRequest(BaseModel):
    """Request model for semantic search."""
    query: str = Field(..., min_length=1, max_length=500, description="Search query")
    max_results: int = Field(default=20, ge=1, le=100, description="Maximum results to return")
    similarity_threshold: float = Field(default=0.7, ge=0.0, le=1.0, description="Minimum similarity score")
    content_types: Optional[List[ContentType]] = None
    tags: Optional[Set[str]] = None
    date_range: Optional[Dict[str, datetime]] = None
    include_context: bool = Field(default=True, description="Include surrounding context")
    context_window: int = Field(default=200, ge=50, le=500, description="Context window size")
    
    @validator('query')
    def validate_query(cls, v):
        if not v.strip():
            raise ValueError("Query cannot be empty or whitespace only")
        return v.strip()


class SearchResult(BaseModel):
    """Individual search result."""
    content_id: str
    chunk_id: str
    text: str
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    context_before: Optional[str] = None
    context_after: Optional[str] = None
    source: Optional[ContentSource] = None
    tags: Set[str] = Field(default_factory=set)
    highlight_positions: List[Dict[str, int]] = Field(default_factory=list)


class SearchResponse(BaseModel):
    """Response containing search results."""
    query: str
    results: List[SearchResult]
    total_found: int
    search_time_ms: float
    suggestions: List[str] = Field(default_factory=list)
    filters_applied: Dict[str, Any] = Field(default_factory=dict)


class GraphNode(BaseModel):
    """Node in the knowledge graph."""
    id: str
    label: str
    node_type: str
    size: float = Field(default=1.0, ge=0.1, le=10.0)
    color: Optional[str] = None
    properties: Dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    """Edge in the knowledge graph."""
    source: str
    target: str
    relationship: str
    weight: float = Field(default=1.0, ge=0.0, le=10.0)
    color: Optional[str] = None
    properties: Dict[str, Any] = Field(default_factory=dict)


class GraphVisualizationRequest(BaseModel):
    """Request for graph visualization data."""
    center_concept: Optional[str] = None
    max_nodes: int = Field(default=50, ge=5, le=200)
    max_depth: int = Field(default=2, ge=1, le=4)
    node_types: Optional[List[str]] = None
    relationship_types: Optional[List[str]] = None
    min_edge_weight: float = Field(default=0.1, ge=0.0, le=1.0)


class GraphVisualizationResponse(BaseModel):
    """Response containing graph visualization data."""
    nodes: List[GraphNode]
    edges: List[GraphEdge]
    layout_algorithm: str = Field(default="force_directed")
    metadata: Dict[str, Any] = Field(default_factory=dict)
    generation_time_ms: float


class SynthesisRequest(BaseModel):
    """Request for knowledge synthesis."""
    topic: str = Field(..., min_length=1, max_length=200, description="Topic to synthesize")
    source_content_ids: Optional[List[str]] = None
    synthesis_type: str = Field(default="summary", pattern="^(summary|analysis|comparison|timeline)$")
    max_length: int = Field(default=1000, ge=100, le=5000, description="Maximum synthesis length")
    include_citations: bool = Field(default=True, description="Include source citations")
    focus_areas: Optional[List[str]] = None
    
    @validator('topic')
    def validate_topic(cls, v):
        if not v.strip():
            raise ValueError("Topic cannot be empty or whitespace only")
        return v.strip()


class Citation(BaseModel):
    """Source citation for synthesized content."""
    content_id: str
    chunk_id: str
    relevance_score: float = Field(..., ge=0.0, le=1.0)
    excerpt: str
    source: Optional[ContentSource] = None


class SynthesisResult(BaseModel):
    """Result of knowledge synthesis."""
    topic: str
    synthesis: str
    synthesis_type: str
    citations: List[Citation]
    key_insights: List[str] = Field(default_factory=list)
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    generated_at: datetime
    synthesis_time_ms: float
    word_count: int


class KnowledgeStats(BaseModel):
    """Statistics about the knowledge base."""
    total_documents: int
    total_chunks: int
    total_entities: int
    content_type_distribution: Dict[ContentType, int]
    last_updated: datetime
    storage_size_mb: float