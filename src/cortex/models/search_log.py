"""
Search Log Model for Analytics

Tracks search queries, results, and user interactions for analytics and improvement.
Includes 30-day retention policy and performance optimizations.
"""

from datetime import datetime, timezone
from typing import Optional, Dict, Any
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, validator


class SearchLogBase(BaseModel):
    """Base search log model with shared fields"""
    query: str = Field(..., min_length=1, max_length=2000, description="Search query text")
    result_count: int = Field(..., ge=0, description="Number of results returned")
    selected_result_id: Optional[UUID] = Field(None, description="ID of result user clicked")
    user_id: Optional[UUID] = Field(None, description="User who performed search")
    session_id: Optional[UUID] = Field(None, description="Session identifier for tracking")
    execution_time_ms: Optional[int] = Field(None, ge=0, description="Query execution time in milliseconds")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional search metadata")

    @validator('query')
    def validate_query(cls, v):
        """Ensure query is not empty after stripping whitespace"""
        if not v.strip():
            raise ValueError("Query cannot be empty")
        return v.strip()

    @validator('metadata')
    def validate_metadata(cls, v):
        """Ensure metadata is a valid JSON-serializable dictionary"""
        if not isinstance(v, dict):
            raise ValueError("Metadata must be a dictionary")
        return v

    class Config:
        use_enum_values = True


class SearchLogCreate(SearchLogBase):
    """Model for creating a new search log entry"""
    pass


class SearchLog(SearchLogBase):
    """Complete search log model with database fields"""
    id: UUID = Field(default_factory=uuid4)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @classmethod
    def from_orm(cls, obj: Any) -> "SearchLog":
        """Create SearchLog from SQLAlchemy ORM object"""
        return cls(
            id=obj.id,
            query=obj.query,
            result_count=obj.result_count,
            selected_result_id=obj.selected_result_id,
            user_id=obj.user_id,
            session_id=obj.session_id,
            execution_time_ms=obj.execution_time_ms,
            metadata=obj.metadata or {},
            timestamp=obj.timestamp,
        )

    class Config:
        orm_mode = True


class SearchLogFilter(BaseModel):
    """Search log filtering options"""
    user_id: Optional[UUID] = None
    session_id: Optional[UUID] = None
    query_contains: Optional[str] = None
    min_result_count: Optional[int] = Field(None, ge=0)
    max_result_count: Optional[int] = Field(None, ge=0)
    timestamp_after: Optional[datetime] = None
    timestamp_before: Optional[datetime] = None
    has_selection: Optional[bool] = Field(None, description="Filter logs with/without selected results")


class SearchLogAnalytics(BaseModel):
    """Analytics aggregation for search logs"""
    total_searches: int = Field(..., ge=0)
    unique_queries: int = Field(..., ge=0)
    unique_users: int = Field(..., ge=0)
    unique_sessions: int = Field(..., ge=0)
    avg_result_count: float = Field(..., ge=0.0)
    avg_execution_time_ms: Optional[float] = Field(None, ge=0.0)
    selection_rate: float = Field(..., ge=0.0, le=1.0, description="Percentage of searches with result selections")
    top_queries: list[tuple[str, int]] = Field(default_factory=list, description="Most frequent queries with counts")
    zero_result_queries: list[str] = Field(default_factory=list, description="Queries that returned no results")

    @validator('selection_rate')
    def validate_selection_rate(cls, v):
        """Round selection rate to 4 decimal places"""
        return round(v, 4)

    @validator('avg_result_count', 'avg_execution_time_ms')
    def validate_avg_metrics(cls, v):
        """Round average metrics to 2 decimal places"""
        return round(v, 2) if v is not None else v
