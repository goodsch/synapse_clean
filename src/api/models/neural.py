"""
Pydantic models for neural text processing API endpoints.
"""
from typing import List, Dict, Any, Optional, Union
from datetime import datetime
from pydantic import BaseModel, Field, validator
from enum import Enum


class ProcessingMode(str, Enum):
    """Neural processing modes."""
    ANALYZE = "analyze"
    EXTRACT = "extract"
    SYNTHESIZE = "synthesize"
    TRANSFORM = "transform"


class PathwayType(str, Enum):
    """Types of neural pathways."""
    CONCEPTUAL = "conceptual"
    ASSOCIATIVE = "associative"
    HIERARCHICAL = "hierarchical"
    TEMPORAL = "temporal"


class ProcessingRequest(BaseModel):
    """Request model for neural text processing."""
    text: str = Field(..., min_length=1, max_length=200000, description="Text to process")
    mode: ProcessingMode = Field(default=ProcessingMode.ANALYZE, description="Processing mode")
    options: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Processing options")
    context: Optional[str] = Field(None, max_length=5000, description="Additional context")
    
    @validator('text')
    def validate_text(cls, v):
        if not v.strip():
            raise ValueError("Text cannot be empty or whitespace only")
        return v.strip()


class NeuralConcept(BaseModel):
    """Represents a neural concept extracted from text."""
    id: str
    label: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    category: Optional[str] = None
    attributes: Dict[str, Any] = Field(default_factory=dict)
    position: Optional[Dict[str, int]] = None  # start, end positions in text


class NeuralPathway(BaseModel):
    """Represents a connection between neural concepts."""
    id: str
    source_concept: str
    target_concept: str
    relationship_type: str
    strength: float = Field(..., ge=0.0, le=1.0)
    pathway_type: PathwayType
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ProcessingResult(BaseModel):
    """Result of neural text processing."""
    request_id: str
    processed_at: datetime
    concepts: List[NeuralConcept]
    pathways: List[NeuralPathway]
    summary: Optional[str] = None
    metrics: Dict[str, float] = Field(default_factory=dict)
    processing_time_ms: float


class PathwayQuery(BaseModel):
    """Query parameters for pathway retrieval."""
    concept_id: Optional[str] = None
    relationship_type: Optional[str] = None
    pathway_type: Optional[PathwayType] = None
    min_strength: float = Field(default=0.0, ge=0.0, le=1.0)
    max_results: int = Field(default=100, ge=1, le=1000)


class PathwayResponse(BaseModel):
    """Response containing pathway information."""
    pathways: List[NeuralPathway]
    total_count: int
    query_time_ms: float
    metadata: Dict[str, Any] = Field(default_factory=dict)


class AnalysisRequest(BaseModel):
    """Request for text relationship analysis."""
    texts: List[str] = Field(..., min_items=2, max_items=10)
    analysis_depth: str = Field(default="medium", pattern="^(shallow|medium|deep)$")
    include_sentiment: bool = Field(default=True)
    include_themes: bool = Field(default=True)
    
    @validator('texts')
    def validate_texts(cls, v):
        for text in v:
            if not text.strip():
                raise ValueError("All texts must be non-empty")
            if len(text) > 10000:
                raise ValueError("Each text must be under 10,000 characters")
        return [text.strip() for text in v]


class RelationshipEdge(BaseModel):
    """Represents a relationship between text segments."""
    source_index: int
    target_index: int
    relationship: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    evidence: Optional[List[str]] = None


class AnalysisResult(BaseModel):
    """Result of relationship analysis."""
    request_id: str
    analyzed_at: datetime
    text_summaries: List[str]
    relationships: List[RelationshipEdge]
    shared_themes: List[str]
    sentiment_analysis: Optional[Dict[str, Any]] = None
    analysis_time_ms: float


class TaxonomyLevel(BaseModel):
    """Represents a level in the hierarchical taxonomy."""
    level: int
    name: str
    concepts: List[str]
    subcategories: List[str] = Field(default_factory=list)


class TaxonomyResponse(BaseModel):
    """Response containing hierarchical taxonomy."""
    taxonomy: List[TaxonomyLevel]
    total_concepts: int
    last_updated: datetime
    version: str = Field(default="1.0")


class ErrorDetail(BaseModel):
    """Detailed error information."""
    code: str
    message: str
    details: Optional[Dict[str, Any]] = None
    timestamp: datetime = Field(default_factory=datetime.now)


class ValidationError(BaseModel):
    """Validation error details."""
    field: str
    message: str
    invalid_value: Any