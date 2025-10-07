"""
Pydantic models for Ingestion API
"""

from typing import Optional, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, HttpUrl, Field

from src.cortex.models.content import ProcessingStatus


class TextIngestionRequest(BaseModel):
    """Request model for text ingestion"""
    text: str = Field(..., description="Text content to ingest", min_length=1)
    title: str = Field(..., description="Document title", min_length=1)
    metadata: Optional[Dict[str, Any]] = Field(default=None, description="Optional metadata")

    class Config:
        json_schema_extra = {
            "example": {
                "text": "This is my document content that I want to ingest...",
                "title": "My Research Document",
                "metadata": {"author": "John Doe", "tags": ["research", "ai"]}
            }
        }


class UrlIngestionRequest(BaseModel):
    """Request model for URL ingestion"""
    url: HttpUrl = Field(..., description="URL to scrape and ingest")
    title: Optional[str] = Field(default=None, description="Optional custom title")
    metadata: Optional[Dict[str, Any]] = Field(default=None, description="Optional metadata")

    class Config:
        json_schema_extra = {
            "example": {
                "url": "https://example.com/article",
                "title": "Example Article",
                "metadata": {"source": "web", "category": "technology"}
            }
        }


class IngestionResponse(BaseModel):
    """Response model for ingestion operations"""
    document_id: UUID = Field(..., description="Created document ID")
    job_id: Optional[UUID] = Field(default=None, description="Processing job ID")
    status: ProcessingStatus = Field(..., description="Initial processing status")
    message: str = Field(..., description="Status message")

    class Config:
        json_schema_extra = {
            "example": {
                "document_id": "123e4567-e89b-12d3-a456-426614174000",
                "job_id": "987fcdeb-51d2-43a1-b123-456789abcdef",
                "status": "pending",
                "message": "Document 'My Document' ingested successfully"
            }
        }


class ProcessingStatusResponse(BaseModel):
    """Response model for processing status"""
    job_id: UUID = Field(..., description="Processing job ID")
    document_id: UUID = Field(..., description="Document being processed")
    status: ProcessingStatus = Field(..., description="Current status")
    progress: float = Field(..., description="Progress percentage (0-1)")
    error_message: Optional[str] = Field(default=None, description="Error message if failed")
    created_at: datetime = Field(..., description="Job creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    completed_at: Optional[datetime] = Field(default=None, description="Completion timestamp")

    class Config:
        json_schema_extra = {
            "example": {
                "job_id": "987fcdeb-51d2-43a1-b123-456789abcdef",
                "document_id": "123e4567-e89b-12d3-a456-426614174000",
                "status": "completed",
                "progress": 1.0,
                "error_message": None,
                "created_at": "2024-01-15T10:30:00Z",
                "updated_at": "2024-01-15T10:31:00Z",
                "completed_at": "2024-01-15T10:31:00Z"
            }
        }