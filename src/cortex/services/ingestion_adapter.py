"""
Schema Adapter for Synapse Database

Adapts the simplified ingestion API to the full Synapse neural schema.
"""

import hashlib
import json
from uuid import UUID, uuid4
from typing import Optional, Dict, Any
from datetime import datetime

from sqlalchemy import text
from src.cortex.models.content import Document, SourceType, ProcessingStatus
from src.cortex.core.database import get_db_session


async def create_document_with_schema(
    title: str,
    content: str,
    source_type: str,
    source_uri: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None
) -> Document:
    """
    Create document using the full Synapse schema.

    This adapter:
    1. Calculates SHA-256 content hash for deduplication
    2. Creates document record with metadata
    3. Stores actual content in chunks table
    4. Returns a Document model compatible with the ingestion API
    """

    # Calculate content hash
    content_hash = hashlib.sha256(content.encode('utf-8')).hexdigest()

    # Map source type to document_type enum
    type_mapping = {
        'text': 'text',
        'file': 'text',
        'pdf': 'pdf',
        'epub': 'epub',
        'url': 'url',
        'web': 'html',
        'youtube': 'youtube'
    }
    db_source_type = type_mapping.get(source_type.lower(), 'text')

    # Calculate content stats
    word_count = len(content.split())
    character_count = len(content)

    async with get_db_session() as session:
        # Create document record using actual database schema
        doc_id = uuid4()
        doc_query = text("""
            INSERT INTO documents (
                id, title, content, source_type, source_uri,
                word_count, language, metadata, processed
            )
            VALUES (
                :id, :title, :content, :source_type, :source_uri,
                :word_count, :language, CAST(:metadata AS jsonb), false
            )
            RETURNING id, title, source_type, created_at, updated_at
        """)

        # Prepare metadata with content_hash for tracking
        doc_metadata = metadata.copy() if metadata else {}
        doc_metadata['content_hash'] = content_hash
        doc_metadata['character_count'] = character_count

        result = await session.execute(
            doc_query,
            {
                "id": doc_id,
                "title": title,
                "content": content,  # Store full content in documents table
                "source_type": db_source_type,
                "source_uri": source_uri,
                "word_count": word_count,
                "language": doc_metadata.get("language", "en"),
                "metadata": json.dumps(doc_metadata)
            }
        )

        doc_row = result.fetchone()

        # Content is already stored in documents table, no need for chunks
        # (Chunking can be done later if needed for vector search)

        await session.commit()

        # Return Document model for API compatibility
        return Document(
            id=doc_row.id,
            title=doc_row.title,
            content=content,  # Not stored in DB but needed for API response
            source_type=SourceType(doc_row.source_type),
            source_uri=source_uri,
            metadata=metadata or {},
            created_at=doc_row.created_at,
            updated_at=doc_row.updated_at,
            processed=False,  # Maps to status='pending'
            chunk_count=1
        )


async def create_processing_job_with_schema(document_id: UUID) -> UUID:
    """
    Create processing job using the full Synapse schema.

    Returns job_id for tracking.
    """
    async with get_db_session() as session:
        job_query = text("""
            INSERT INTO processing_jobs (
                id, document_id, status, current_stage, progress, metadata
            )
            VALUES (
                :id, :document_id, :status, :current_stage, :progress, CAST(:metadata AS jsonb)
            )
            RETURNING id
        """)

        job_id = uuid4()
        result = await session.execute(
            job_query,
            {
                "id": job_id,
                "document_id": document_id,
                "status": "pending",
                "current_stage": "ingestion",
                "progress": 0.0,
                "metadata": json.dumps({"job_type": "ingest"})
            }
        )

        await session.commit()
        return job_id