"""
Shared schema definitions for Synapse Cortex

Re-exports and extends models from content.py for backward compatibility
and specialized use cases.
"""

from .content import SourceType as _SourceType, DocumentCreate
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from enum import Enum


class SourceType(str, Enum):
    """Extended source type enumeration including integration-specific types"""
    FILE = "file"
    URL = "url"
    API = "api"
    TEXT = "text"
    EPUB = "epub"
    EBOOK = "ebook"
    PDF = "pdf"
    WEB = "web"
    YOUTUBE = "youtube"
    CALIBRE = "calibre"
    # Karakeep integration
    KARAKEEP_BOOKMARK = "karakeep_bookmark"
    # Logseq integration
    LOGSEQ_PAGE = "logseq_page"
    LOGSEQ_BLOCK = "logseq_block"
    # Obsidian integration
    OBSIDIAN_NOTE = "obsidian_note"
    # Reddit integration
    REDDIT_POST = "reddit_post"
    REDDIT_COMMENT = "reddit_comment"


class SourceCreate(BaseModel):
    """Schema for creating a new source/document"""
    url: Optional[str] = Field(None, max_length=2000, description="Source URL or identifier")
    title: str = Field(..., min_length=1, max_length=500, description="Document title")
    source_type: SourceType = Field(..., description="Type of source")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional metadata")

    class Config:
        use_enum_values = True


class Source(SourceCreate):
    """Alias for SourceCreate for backward compatibility"""
    pass


# Re-export for convenience
__all__ = [
    'SourceType',
    'SourceCreate',
    'Source',
    'DocumentCreate'
]
