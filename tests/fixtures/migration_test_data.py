"""
Test fixtures for migration testing

Provides sample data for:
- Old schema documents (pre-migration)
- New schema documents (post-migration)
- Calibre-style documents
- Edge cases and boundary conditions
"""

from uuid import uuid4
from datetime import datetime, timedelta
from typing import List, Dict, Any


# ==================== Old Schema Data (Pre-Migration) ====================

OLD_SCHEMA_DOCUMENTS = [
    {
        "id": uuid4(),
        "title": "Introduction to Machine Learning",
        "content": "Machine learning is a subset of artificial intelligence...",
        "source_type": "pdf",
        "source_uri": "/books/machine-learning-intro.pdf",
        "metadata": {"author": "Smith, J.", "year": 2020},
        "created_at": datetime.utcnow() - timedelta(days=30),
        "processed": True,
    },
    {
        "id": uuid4(),
        "title": "Neural Networks Deep Dive",
        "content": "Deep learning employs multi-layered neural networks...",
        "source_type": "epub",
        "source_uri": "/books/neural-networks.epub",
        "metadata": {"publisher": "Tech Books", "isbn": "978-1234567890"},
        "created_at": datetime.utcnow() - timedelta(days=60),
        "processed": True,
    },
    {
        "id": uuid4(),
        "title": "Natural Language Processing Guide",
        "content": "NLP enables computers to understand human language...",
        "source_type": "text",
        "source_uri": None,
        "metadata": {"category": "AI", "tags": ["nlp", "text-mining"]},
        "created_at": datetime.utcnow() - timedelta(days=15),
        "processed": False,
    },
]


# ==================== New Schema Data (Post-Migration) ====================

NEW_SCHEMA_DOCUMENTS = [
    {
        "id": uuid4(),
        "title": "Web Article: Latest AI Trends",
        "content": "Artificial intelligence continues to evolve rapidly...",
        "source_type": "web",
        "source_uri": "https://example.com/ai-trends",
        "metadata": {"site": "TechNews", "author": "Jane Doe"},
        # New fields
        "ingestion_source": "web_scraper",
        "quality_score": 0.85,
        "hierarchical_level": 2,
        "source_metadata": {
            "url": "https://example.com/ai-trends",
            "scrape_date": datetime.utcnow().isoformat(),
            "word_count": 1500,
        },
        "created_at": datetime.utcnow() - timedelta(hours=12),
        "processed": True,
    },
    {
        "id": uuid4(),
        "title": "GitHub Repository README",
        "content": "## AI Framework\n\nThis repository contains an AI framework...",
        "source_type": "markdown",
        "source_uri": "https://github.com/example/ai-framework",
        "metadata": {"repo": "example/ai-framework", "stars": 1234},
        # New fields
        "ingestion_source": "github",
        "quality_score": 0.92,
        "hierarchical_level": 1,
        "source_metadata": {
            "repo_url": "https://github.com/example/ai-framework",
            "commit_sha": "abc123",
            "file_path": "README.md",
        },
        "created_at": datetime.utcnow() - timedelta(hours=6),
        "processed": True,
    },
    {
        "id": uuid4(),
        "title": "RSS Feed: Tech Updates",
        "content": "Latest technology news and updates from around the web...",
        "source_type": "rss",
        "source_uri": "https://technews.com/feed.xml",
        "metadata": {"feed_title": "Tech News Daily"},
        # New fields
        "ingestion_source": "rss_feed",
        "quality_score": 0.75,
        "hierarchical_level": 3,
        "source_metadata": {
            "feed_url": "https://technews.com/feed.xml",
            "pubDate": datetime.utcnow().isoformat(),
            "category": "technology",
        },
        "created_at": datetime.utcnow() - timedelta(hours=2),
        "processed": False,
    },
]


# ==================== Calibre-Style Documents ====================

CALIBRE_DOCUMENTS = [
    {
        "id": uuid4(),
        "title": "Thinking, Fast and Slow",
        "content": "Daniel Kahneman explores two systems of thinking...",
        "source_type": "epub",
        "source_uri": "/calibre/library/Kahneman, Daniel/Thinking, Fast and Slow.epub",
        "metadata": {
            "author": "Daniel Kahneman",
            "publisher": "Farrar, Straus and Giroux",
            "isbn": "978-0374533557",
            "published_date": "2011-10-25",
            "language": "en",
            "tags": ["psychology", "economics", "behavioral-science"],
            "calibre_id": 42,
        },
        "created_at": datetime.utcnow() - timedelta(days=90),
        "processed": True,
        "chunk_count": 156,
        "word_count": 175000,
    },
    {
        "id": uuid4(),
        "title": "The Attention Merchants",
        "content": "Tim Wu chronicles the epic scramble to get inside our heads...",
        "source_type": "pdf",
        "source_uri": "/calibre/library/Wu, Tim/The Attention Merchants.pdf",
        "metadata": {
            "author": "Tim Wu",
            "publisher": "Knopf",
            "isbn": "978-0385352017",
            "published_date": "2016-10-18",
            "language": "en",
            "tags": ["media", "advertising", "technology"],
            "calibre_id": 127,
        },
        "created_at": datetime.utcnow() - timedelta(days=120),
        "processed": True,
        "chunk_count": 98,
        "word_count": 95000,
    },
]


# ==================== Edge Case Documents ====================

EDGE_CASE_DOCUMENTS = [
    # Minimum quality score
    {
        "id": uuid4(),
        "title": "Low Quality Document",
        "content": "Very short content with minimal information.",
        "source_type": "text",
        "source_uri": None,
        "metadata": {},
        "ingestion_source": "manual",
        "quality_score": 0.0,  # Minimum boundary
        "hierarchical_level": 5,  # Deepest level
        "source_metadata": {},
        "created_at": datetime.utcnow(),
        "processed": False,
    },
    # Maximum quality score
    {
        "id": uuid4(),
        "title": "High Quality Research Paper",
        "content": "Comprehensive peer-reviewed research with extensive citations...",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/example.pdf",
        "metadata": {"citations": 5000, "peer_reviewed": True},
        "ingestion_source": "academic_db",
        "quality_score": 1.0,  # Maximum boundary
        "hierarchical_level": 0,  # Top level
        "source_metadata": {
            "doi": "10.1234/example",
            "journal": "Nature",
            "impact_factor": 42.778,
        },
        "created_at": datetime.utcnow(),
        "processed": True,
    },
    # Null new fields (backward compatibility)
    {
        "id": uuid4(),
        "title": "Legacy Document",
        "content": "Document created before migration with no new fields...",
        "source_type": "pdf",
        "source_uri": "/legacy/document.pdf",
        "metadata": {"legacy": True},
        "ingestion_source": None,
        "quality_score": None,
        "hierarchical_level": None,
        "source_metadata": None,
        "created_at": datetime.utcnow() - timedelta(days=365),
        "processed": True,
    },
    # Complex source_metadata (JSONB GIN index test)
    {
        "id": uuid4(),
        "title": "Complex Metadata Document",
        "content": "Document with deeply nested metadata for testing GIN index...",
        "source_type": "api",
        "source_uri": "https://api.example.com/data/123",
        "metadata": {"api_version": "v2"},
        "ingestion_source": "api_crawler",
        "quality_score": 0.88,
        "hierarchical_level": 2,
        "source_metadata": {
            "api": {
                "endpoint": "/data/123",
                "method": "GET",
                "status_code": 200,
                "headers": {
                    "Content-Type": "application/json",
                    "X-RateLimit-Remaining": "4999",
                },
            },
            "extraction": {
                "timestamp": datetime.utcnow().isoformat(),
                "parser": "json_parser_v1",
                "confidence": 0.95,
            },
            "validation": {
                "schema_version": "2.1",
                "errors": [],
                "warnings": ["Missing optional field: description"],
            },
        },
        "created_at": datetime.utcnow(),
        "processed": True,
    },
]


# ==================== Qdrant Test Data ====================

QDRANT_CHUNKS_OLD_SCHEMA = [
    {
        "id": str(uuid4()),
        "document_id": str(OLD_SCHEMA_DOCUMENTS[0]["id"]),
        "text": "Machine learning is a subset of AI...",
        "chunk_index": 0,
        "metadata": {
            "source_type": "pdf",
            "title": "Introduction to Machine Learning",
        },
    },
    {
        "id": str(uuid4()),
        "document_id": str(OLD_SCHEMA_DOCUMENTS[1]["id"]),
        "text": "Neural networks consist of layers...",
        "chunk_index": 0,
        "metadata": {
            "source_type": "epub",
            "title": "Neural Networks Deep Dive",
        },
    },
]

QDRANT_CHUNKS_NEW_SCHEMA = [
    {
        "id": str(uuid4()),
        "document_id": str(NEW_SCHEMA_DOCUMENTS[0]["id"]),
        "text": "AI continues to evolve...",
        "chunk_index": 0,
        "metadata": {
            "source_type": "web",
            "title": "Web Article: Latest AI Trends",
            # New metadata fields
            "ingestion_source": "web_scraper",
            "quality_score": 0.85,
            "hierarchical_level": 2,
        },
    },
    {
        "id": str(uuid4()),
        "document_id": str(NEW_SCHEMA_DOCUMENTS[1]["id"]),
        "text": "This repository contains an AI framework...",
        "chunk_index": 0,
        "metadata": {
            "source_type": "markdown",
            "title": "GitHub Repository README",
            # New metadata fields
            "ingestion_source": "github",
            "quality_score": 0.92,
            "hierarchical_level": 1,
        },
    },
]


# ==================== Helper Functions ====================

def get_all_documents() -> List[Dict[str, Any]]:
    """Get all test documents"""
    return (
        OLD_SCHEMA_DOCUMENTS
        + NEW_SCHEMA_DOCUMENTS
        + CALIBRE_DOCUMENTS
        + EDGE_CASE_DOCUMENTS
    )


def get_documents_by_schema(schema: str) -> List[Dict[str, Any]]:
    """Get documents by schema version"""
    if schema == "old":
        return OLD_SCHEMA_DOCUMENTS + CALIBRE_DOCUMENTS
    elif schema == "new":
        return NEW_SCHEMA_DOCUMENTS
    elif schema == "edge":
        return EDGE_CASE_DOCUMENTS
    else:
        raise ValueError(f"Unknown schema: {schema}")


def get_qdrant_chunks(schema: str) -> List[Dict[str, Any]]:
    """Get Qdrant chunks by schema version"""
    if schema == "old":
        return QDRANT_CHUNKS_OLD_SCHEMA
    elif schema == "new":
        return QDRANT_CHUNKS_NEW_SCHEMA
    else:
        raise ValueError(f"Unknown schema: {schema}")
