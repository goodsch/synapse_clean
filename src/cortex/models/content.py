"""
Content Models for Synapse Cortex

Pydantic models for documents, chunks, concepts, relationships, and processing jobs.
All models include validators, serializers, and ORM conversion methods.
"""

from datetime import datetime
from enum import Enum
from typing import Dict, Any, Optional, List
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, validator, model_validator


class SourceType(str, Enum):
    """Source type enumeration"""
    FILE = "file"
    URL = "url"
    API = "api"
    TEXT = "text"
    EPUB = "epub"
    EBOOK = "ebook"  # Alias for EPUB
    PDF = "pdf"
    WEB = "web"
    YOUTUBE = "youtube"
    CALIBRE = "calibre"


class ConceptType(str, Enum):
    """Concept type enumeration matching hierarchical taxonomy"""
    DOMAIN = "domain"
    CATEGORY = "category"
    THEME = "theme"  # Added for Layer 8 thematization
    TOPIC = "topic"
    ENTITY = "entity"


class RelationshipType(str, Enum):
    """Relationship type enumeration"""
    CONTAINS = "contains"
    MENTIONS = "mentions"
    RELATED_TO = "related_to"
    DERIVES_FROM = "derives_from"
    CONTRADICTS = "contradicts"
    SUPPORTS = "supports"
    CAUSES = "causes"
    PRECEDES = "precedes"
    PART_OF = "part_of"
    INSTANCE_OF = "instance_of"
    SIMILAR_TO = "similar_to"


class ProcessingStatus(str, Enum):
    """Processing job status enumeration"""
    PENDING = "pending"
    RUNNING = "running"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
    RETRYING = "retrying"


# ==================== Document Models ====================

class DocumentBase(BaseModel):
    """Base document model with shared fields"""
    title: str = Field(..., min_length=1, max_length=500)
    content: str = Field(..., min_length=1)
    source_type: SourceType
    source_uri: Optional[str] = Field(None, max_length=2000)
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @validator('content')
    def validate_content(cls, v):
        """Ensure content is not empty after stripping whitespace"""
        if not v.strip():
            raise ValueError("Content cannot be empty")
        return v.strip()

    @validator('metadata')
    def validate_metadata(cls, v):
        """Ensure metadata is a valid JSON-serializable dictionary"""
        if not isinstance(v, dict):
            raise ValueError("Metadata must be a dictionary")
        return v

    class Config:
        use_enum_values = True


class DocumentCreate(DocumentBase):
    """Model for creating a new document"""
    pass


class DocumentUpdate(BaseModel):
    """Model for updating an existing document"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    content: Optional[str] = Field(None, min_length=1)
    metadata: Optional[Dict[str, Any]] = None

    @validator('content')
    def validate_content(cls, v):
        """Ensure content is not empty if provided"""
        if v is not None and not v.strip():
            raise ValueError("Content cannot be empty")
        return v.strip() if v else v


class Document(DocumentBase):
    """Complete document model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    processed: bool = False
    chunk_count: int = 0
    word_count: Optional[int] = None
    language: Optional[str] = None

    @classmethod
    def from_orm(cls, obj: Any) -> "Document":
        """Create Document from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            title=obj.title,
            content=obj.content,
            source_type=obj.source_type,
            source_uri=obj.source_uri,
            metadata=obj.metadata or {},
            created_at=obj.created_at,
            updated_at=obj.updated_at,
            processed=obj.processed,
            chunk_count=obj.chunk_count,
            word_count=getattr(obj, 'word_count', None),
            language=getattr(obj, 'language', None),
        )

    class Config:
        orm_mode = True
        use_enum_values = True


class DocumentFilter(BaseModel):
    """Document filtering options"""
    source_type: Optional[SourceType] = None
    processed: Optional[bool] = None
    created_after: Optional[datetime] = None
    created_before: Optional[datetime] = None
    search_text: Optional[str] = None


class DocumentList(BaseModel):
    """Document list response"""
    documents: List[Document]
    total: int
    offset: int = 0
    limit: int = 100


# ==================== Chunk Models ====================

class ChunkBase(BaseModel):
    """Base chunk model with shared fields"""
    content: str = Field(..., min_length=1)
    chunk_index: int = Field(..., ge=0)
    token_count: int = Field(..., ge=0)
    start_char: int = Field(..., ge=0)
    end_char: int = Field(..., gt=0)
    semantic_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    coherence_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @validator('content')
    def validate_content(cls, v):
        """Ensure chunk content is not empty"""
        if not v.strip():
            raise ValueError("Chunk content cannot be empty")
        return v.strip()

    @model_validator(mode='after')
    def validate_char_positions(self) -> 'ChunkBase':
        """Ensure start_char < end_char"""
        if self.start_char is not None and self.end_char is not None and self.start_char >= self.end_char:
            raise ValueError("start_char must be less than end_char")
        return self


class ChunkCreate(ChunkBase):
    """Model for creating a new chunk"""
    document_id: UUID


class Chunk(ChunkBase):
    """Complete chunk model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    document_id: UUID
    embedding_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    @classmethod
    def from_orm(cls, obj: Any) -> "Chunk":
        """Create Chunk from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            document_id=obj.document_id,
            content=obj.content,
            chunk_index=obj.chunk_index,
            token_count=obj.token_count,
            start_char=obj.start_char,
            end_char=obj.end_char,
            embedding_id=obj.embedding_id,
            metadata=obj.metadata or {},
            created_at=obj.created_at,
        )

    class Config:
        orm_mode = True


# ==================== Concept Models ====================

class ConceptBase(BaseModel):
    """Base concept model with shared fields"""
    label: str = Field(..., min_length=1, max_length=200)
    concept_type: ConceptType
    level: int = Field(..., ge=0, le=10)
    confidence: float = Field(..., ge=0.0, le=1.0)
    frequency: int = Field(default=1, ge=1)
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @validator('label')
    def validate_label(cls, v):
        """Normalize concept label"""
        return v.strip().lower()

    @validator('confidence')
    def validate_confidence(cls, v):
        """Round confidence to 4 decimal places"""
        return round(v, 4)


class ConceptCreate(ConceptBase):
    """Model for creating a new concept"""
    pass


class ConceptUpdate(BaseModel):
    """Model for updating an existing concept"""
    label: Optional[str] = Field(None, min_length=1, max_length=200)
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    frequency: Optional[int] = Field(None, ge=1)
    metadata: Optional[Dict[str, Any]] = None

    @validator('label')
    def validate_label(cls, v):
        """Normalize concept label if provided"""
        return v.strip().lower() if v else v

    @validator('confidence')
    def validate_confidence(cls, v):
        """Round confidence to 4 decimal places if provided"""
        return round(v, 4) if v is not None else v


class Concept(ConceptBase):
    """Complete concept model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    @classmethod
    def from_orm(cls, obj: Any) -> "Concept":
        """Create Concept from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            label=obj.label,
            concept_type=obj.concept_type,
            level=obj.level,
            confidence=obj.confidence,
            frequency=obj.frequency,
            metadata=obj.metadata or {},
            created_at=obj.created_at,
            updated_at=obj.updated_at,
        )

    class Config:
        orm_mode = True
        use_enum_values = True


# ==================== Relationship Models ====================

class RelationshipBase(BaseModel):
    """Base relationship model with shared fields"""
    relationship_type: RelationshipType
    strength: float = Field(..., ge=0.0, le=1.0)
    confidence: float = Field(..., ge=0.0, le=1.0)
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @validator('strength', 'confidence')
    def validate_float_precision(cls, v):
        """Round float values to 4 decimal places"""
        return round(v, 4)


class RelationshipCreate(RelationshipBase):
    """Model for creating a new relationship"""
    source_id: UUID
    target_id: UUID

    @model_validator(mode='after')
    def validate_different_nodes(self) -> 'RelationshipBase':
        """Ensure source and target are different"""
        if self.source_id and self.target_id and self.source_id == self.target_id:
            raise ValueError("Source and target must be different")
        return self


class Relationship(RelationshipBase):
    """Complete relationship model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    source_id: UUID
    target_id: UUID
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    @classmethod
    def from_orm(cls, obj: Any) -> "Relationship":
        """Create Relationship from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            source_id=obj.source_id,
            target_id=obj.target_id,
            relationship_type=obj.relationship_type,
            strength=obj.strength,
            confidence=obj.confidence,
            metadata=obj.metadata or {},
            created_at=obj.created_at,
            updated_at=obj.updated_at,
        )

    class Config:
        orm_mode = True
        use_enum_values = True


# ==================== Processing Job Models ====================

class ProcessingJobBase(BaseModel):
    """Base processing job model with shared fields"""
    status: ProcessingStatus = ProcessingStatus.PENDING
    progress: float = Field(default=0.0, ge=0.0, le=100.0)
    error_message: Optional[str] = None
    current_stage: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)

    @validator('progress')
    def validate_progress(cls, v):
        """Round progress to 2 decimal places"""
        return round(v, 2)


class ProcessingJobCreate(ProcessingJobBase):
    """Model for creating a new processing job"""
    document_id: UUID


class ProcessingJobUpdate(BaseModel):
    """Model for updating an existing processing job"""
    status: Optional[ProcessingStatus] = None
    progress: Optional[float] = Field(None, ge=0.0, le=100.0)
    error_message: Optional[str] = None
    current_stage: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

    @validator('progress')
    def validate_progress(cls, v):
        """Round progress to 2 decimal places if provided"""
        return round(v, 2) if v is not None else v


class ProcessingJob(ProcessingJobBase):
    """Complete processing job model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    document_id: UUID
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

    @classmethod
    def from_orm(cls, obj: Any) -> "ProcessingJob":
        """Create ProcessingJob from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            document_id=obj.document_id,
            status=obj.status,
            progress=obj.progress,
            error_message=obj.error_message,
            current_stage=getattr(obj, 'current_stage', None),
            metadata=obj.metadata or {},
            created_at=obj.created_at,
            updated_at=obj.updated_at,
            started_at=obj.started_at,
            completed_at=obj.completed_at,
        )

    class Config:
        orm_mode = True
        use_enum_values = True


class ProcessingJobList(BaseModel):
    """Processing job list response"""
    jobs: List[ProcessingJob]
    total: int


# ==================== Search & Query Models ====================

class SearchFilters(BaseModel):
    """Search filtering options"""
    source_types: Optional[List[SourceType]] = None
    date_range: Optional[Dict[str, datetime]] = None
    concepts: Optional[List[str]] = None
    min_confidence: Optional[float] = Field(None, ge=0.0, le=1.0)


class SearchResult(BaseModel):
    """Individual search result"""
    type: str  # 'document', 'chunk', 'concept'
    id: str
    score: float
    content: Dict[str, Any]
    highlights: Optional[List[str]] = None


class SearchResponse(BaseModel):
    """Search response model"""
    query: str
    results: List[SearchResult]
    total_results: int
    execution_time: float
    facets: Dict[str, Any] = Field(default_factory=dict)


# ==================== WebSocket Update Models ====================

class ProcessingUpdate(BaseModel):
    """Processing update for WebSocket"""
    document_id: UUID
    status: ProcessingStatus
    progress: float
    current_stage: Optional[str] = None
    message: Optional[str] = None


class KnowledgeUpdate(BaseModel):
    """Knowledge update for WebSocket"""
    type: str  # 'concept_discovered', 'relationship_found', etc.
    data: Dict[str, Any]
    document_id: Optional[UUID] = None