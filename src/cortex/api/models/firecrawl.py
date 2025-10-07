"""
Pydantic models for Firecrawl API endpoints
"""

from pydantic import BaseModel, Field, validator, HttpUrl
from typing import Optional, List
from datetime import datetime
from enum import Enum


class CrawlFormatEnum(str, Enum):
    """Crawl output format options"""
    MARKDOWN = "markdown"
    HTML = "html"
    LINKS = "links"
    ALL = "all"


# ==================== Request Models ====================

class CrawlUrlRequest(BaseModel):
    """Request to crawl single URL"""
    url: HttpUrl = Field(..., description="URL to crawl")
    formats: List[CrawlFormatEnum] = Field(
        default=[CrawlFormatEnum.MARKDOWN, CrawlFormatEnum.LINKS],
        description="Output formats to extract"
    )
    exclude_tags: Optional[List[str]] = Field(default=None, description="HTML tags to exclude")
    include_tags: Optional[List[str]] = Field(default=None, description="HTML tags to include")

    class Config:
        json_schema_extra = {
            "example": {
                "url": "https://docs.example.com/api/authentication",
                "formats": ["markdown", "links"],
                "exclude_tags": ["script", "style"]
            }
        }


class CrawlSiteRequest(BaseModel):
    """Request to crawl entire site"""
    url: HttpUrl = Field(..., description="Starting URL")
    max_depth: int = Field(default=3, ge=1, le=10, description="Maximum crawl depth")
    max_pages: int = Field(default=100, ge=1, le=1000, description="Maximum pages to crawl")
    formats: List[CrawlFormatEnum] = Field(
        default=[CrawlFormatEnum.MARKDOWN, CrawlFormatEnum.LINKS],
        description="Output formats to extract"
    )
    exclude_tags: Optional[List[str]] = Field(default=None, description="HTML tags to exclude")
    include_tags: Optional[List[str]] = Field(default=None, description="HTML tags to include")
    exclude_paths: Optional[List[str]] = Field(
        default=None,
        description="URL path patterns to exclude (e.g., '/admin/', '/api/')"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "url": "https://docs.example.com",
                "max_depth": 3,
                "max_pages": 100,
                "formats": ["markdown", "links"],
                "exclude_paths": ["/blog/", "/downloads/"]
            }
        }


class CrawlStatusRequest(BaseModel):
    """Request to check crawl job status"""
    job_id: str = Field(..., description="Crawl job ID")


# ==================== Response Models ====================

class CrawlResultResponse(BaseModel):
    """Single crawl result"""
    url: str
    title: str
    markdown: Optional[str] = None
    html: Optional[str] = None
    links: List[str] = Field(default_factory=list)
    metadata: dict = Field(default_factory=dict)
    crawled_at: datetime

    class Config:
        json_schema_extra = {
            "example": {
                "url": "https://docs.example.com/api/auth",
                "title": "API Authentication",
                "markdown": "# API Authentication\n\nThis guide explains...",
                "links": ["https://docs.example.com/api/tokens", "https://docs.example.com/api/oauth"],
                "metadata": {"author": "Example Team", "last_updated": "2025-01-03"},
                "crawled_at": "2025-01-03T12:00:00Z"
            }
        }


class CrawlUrlResponse(BaseModel):
    """Response from URL crawl"""
    success: bool
    document_id: str
    url: str
    title: str
    link_count: int
    quality_score: float
    structure_score: float
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "document_id": "doc_123",
                "url": "https://docs.example.com/api/auth",
                "title": "API Authentication",
                "link_count": 15,
                "quality_score": 0.85,
                "structure_score": 0.78,
                "message": "Successfully crawled and ingested URL"
            }
        }


class CrawlSiteResponse(BaseModel):
    """Response from site crawl"""
    success: bool
    job_id: str
    url: str
    pages_crawled: int
    documents_created: int
    documents: List[str] = Field(default_factory=list, description="Document IDs")
    average_quality: float
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "job_id": "crawl_20250103_120000_docs.example.com",
                "url": "https://docs.example.com",
                "pages_crawled": 45,
                "documents_created": 42,
                "documents": ["doc_1", "doc_2", "doc_3"],
                "average_quality": 0.82,
                "message": "Successfully crawled 45 pages and created 42 documents"
            }
        }


class CrawlJobStatus(BaseModel):
    """Crawl job status"""
    job_id: str
    url: str
    status: str  # 'pending', 'running', 'completed', 'failed', 'cancelled'
    total_pages: int
    pages_crawled: int
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error: Optional[str] = None

    class Config:
        json_schema_extra = {
            "example": {
                "job_id": "crawl_20250103_120000_docs.example.com",
                "url": "https://docs.example.com",
                "status": "running",
                "total_pages": 100,
                "pages_crawled": 45,
                "started_at": "2025-01-03T12:00:00Z",
                "completed_at": None,
                "error": None
            }
        }


class CrawlStatusResponse(BaseModel):
    """Response for crawl status check"""
    success: bool
    job: CrawlJobStatus
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "job": {
                    "job_id": "crawl_20250103_120000_docs.example.com",
                    "url": "https://docs.example.com",
                    "status": "completed",
                    "total_pages": 45,
                    "pages_crawled": 45,
                    "started_at": "2025-01-03T12:00:00Z",
                    "completed_at": "2025-01-03T12:05:32Z"
                },
                "message": "Crawl job completed successfully"
            }
        }


class HealthCheckResponse(BaseModel):
    """Firecrawl API health check response"""
    status: str
    connected: bool
    message: str
    api_key_valid: bool

    class Config:
        json_schema_extra = {
            "example": {
                "status": "healthy",
                "connected": True,
                "message": "Successfully connected to Firecrawl API",
                "api_key_valid": True
            }
        }
