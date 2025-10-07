# Multi-Source Ingestion Guide

## Overview

Synapse's multi-source ingestion system enables unified knowledge processing from diverse content sources, maintaining provenance and quality metrics while leveraging the powerful 15-layer neural processing pipeline.

**Supported Sources:**
- **Calibre** - E-book library management (existing)
- **Readest** - Web-based EPUB reader with highlights (existing)
- **Logseq** - Graph-based note-taking system (existing)
- **Web Clipper** - Browser extension for article capture (existing)
- **Karakeep** - Bookmark manager with tagging (existing)
- **Reddit** - Social media discussion threads (new)

---

## Architecture

### Ingestion Flow

```
Source → Adapter → Standardization → Quality Scoring → 15-Layer Pipeline → Storage
  ↓         ↓            ↓                  ↓                  ↓             ↓
Calibre  Extract    Document Model    Calculate Score   Neural Processing  PostgreSQL
Readest  Transform  + Metadata        (0.0-1.0)        Layers 1-15      + Neo4j
Logseq   Validate   + Hierarchy                                         + Qdrant
WebClip
Karakeep
Reddit
```

### Multi-Source Database Schema

**documents Table (PostgreSQL):**
```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    source_type VARCHAR(50) NOT NULL,          -- pdf, epub, markdown, html, reddit_post, reddit_comment
    source_uri VARCHAR(2000),

    -- Multi-Source Fields
    ingestion_source VARCHAR(100),              -- calibre, readest, logseq, webclipper, karakeep, reddit
    source_metadata JSONB DEFAULT '{}',         -- Source-specific data
    quality_score FLOAT CHECK (quality_score >= 0 AND quality_score <= 1),
    hierarchical_level INTEGER,                 -- 0=top, 1+=nested

    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    processed BOOLEAN DEFAULT FALSE
);
```

**Qdrant Vector Storage:**
```python
{
    "document_id": str,
    "title": str,
    "ingestion_source": str,
    "quality_score": float,
    "hierarchical_level": int,
    "source_metadata": dict,
    "embedding": [768 floats]     # Semantic vector
}
```

---

## Supported Sources

### 1. Calibre (Existing)

**Description:** E-book library management system with rich metadata

**Data Flow:**
1. User uploads EPUB/PDF to Calibre
2. Calibre extracts metadata (author, title, series, tags)
3. Synapse ingests via file path or Calibre Content Server API
4. Full-text extraction with pypdf/ebooklib
5. Processing through 15-layer neural pipeline

**Metadata Schema:**
```json
{
    "ingestion_source": "calibre",
    "source_metadata": {
        "calibre_id": 12345,
        "author": "Isaac Asimov",
        "series": "Foundation",
        "series_index": 1.0,
        "tags": ["science fiction", "classic", "space opera"],
        "publisher": "Gnome Press",
        "published_date": "1951-06-01",
        "isbn": "978-0553293357",
        "language": "en",
        "rating": 4.5,
        "file_path": "/books/Isaac Asimov/Foundation (1)/Foundation - Isaac Asimov.epub"
    },
    "quality_score": 0.95,
    "hierarchical_level": 0
}
```

**Quality Score Calculation:**
```python
def calculate_calibre_quality(book):
    score = 0.5  # Base score

    # Boost for completeness
    if book.get('author'): score += 0.1
    if book.get('series'): score += 0.05
    if book.get('isbn'): score += 0.05
    if book.get('published_date'): score += 0.05

    # Boost for user curation
    if book.get('rating', 0) >= 4.0: score += 0.15
    if len(book.get('tags', [])) >= 3: score += 0.1

    return min(1.0, score)
```

---

### 2. Readest (Existing)

**Description:** Web-based EPUB reader with highlighting and annotation support

**Data Flow:**
1. User reads EPUB in Readest browser
2. User highlights passages or adds notes
3. Synapse polls Readest export API or watches export directory
4. Import highlights + context as separate documents
5. Link to parent book document (hierarchical)

**Metadata Schema:**
```json
{
    "ingestion_source": "readest",
    "source_metadata": {
        "book_id": "urn:uuid:abc-123",
        "highlight_id": "h-456",
        "chapter": "Chapter 3: The Psychohistorians",
        "page_number": 42,
        "color": "yellow",
        "annotation": "Key concept: Psychohistory predicts large-scale events",
        "created_at": "2025-10-02T14:30:00Z",
        "cfi_range": "epubcfi(/6/14[chap03]!/4/2,/1:0,/1:156)",
        "readest_user_id": "user@example.com"
    },
    "quality_score": 0.85,
    "hierarchical_level": 1
}
```

**Hierarchical Structure:**
```
Foundation (Book)                 [level=0, quality=0.95]
├── Chapter 1 Highlights          [level=1, quality=0.80]
├── Chapter 2 Highlights          [level=1, quality=0.75]
└── Chapter 3 Highlights          [level=1, quality=0.85]
    ├── Highlight 1: "Psychohistory..."  [level=2, quality=0.90]
    └── Highlight 2: "Seldon's plan..."  [level=2, quality=0.85]
```

**Quality Score Calculation:**
```python
def calculate_readest_quality(highlight):
    score = 0.6  # Base for curated content

    # Boost for user engagement
    if highlight.get('annotation'): score += 0.2
    if len(highlight.get('text', '')) > 200: score += 0.1

    # Boost for structured metadata
    if highlight.get('chapter'): score += 0.05
    if highlight.get('page_number'): score += 0.05

    return min(1.0, score)
```

---

### 3. Logseq (Existing)

**Description:** Graph-based note-taking system with bidirectional linking

**Data Flow:**
1. User writes markdown notes in Logseq with [[links]] and #tags
2. Synapse watches Logseq graph directory (or uses Logseq Plugin API)
3. Parse markdown files with frontmatter and block references
4. Extract graph structure (pages → blocks → nested blocks)
5. Preserve bidirectional links in Neo4j knowledge graph

**Metadata Schema:**
```json
{
    "ingestion_source": "logseq",
    "source_metadata": {
        "page_name": "Foundation Series Analysis",
        "block_id": "63f2a8e0-1234-5678-90ab-cdef12345678",
        "parent_block_id": null,
        "properties": {
            "type": "book-notes",
            "created": "2025-10-01",
            "tags": ["#sci-fi", "#asimov"]
        },
        "references": ["[[Isaac Asimov]]", "[[Psychohistory]]", "[[Hari Seldon]]"],
        "backlinks": ["[[Reading List 2025]]"],
        "file_path": "pages/Foundation Series Analysis.md",
        "last_modified": "2025-10-02T20:15:00Z"
    },
    "quality_score": 0.70,
    "hierarchical_level": 1
}
```

**Hierarchical Structure:**
```
Foundation Series Analysis (Page)       [level=0, quality=0.80]
├── Overview (Block)                    [level=1, quality=0.70]
│   ├── Key Themes (Nested Block)       [level=2, quality=0.75]
│   └── Characters (Nested Block)       [level=2, quality=0.70]
└── Psychohistory Concept (Block)       [level=1, quality=0.85]
```

**Quality Score Calculation:**
```python
def calculate_logseq_quality(block):
    score = 0.5  # Base for personal notes

    # Boost for graph richness
    if len(block.get('references', [])) >= 3: score += 0.15
    if len(block.get('backlinks', [])) >= 2: score += 0.10

    # Boost for structure
    if block.get('properties'): score += 0.10
    if len(block.get('content', '')) > 500: score += 0.15

    return min(1.0, score)
```

---

### 4. Web Clipper (Existing)

**Description:** Browser extension for capturing web articles with metadata

**Data Flow:**
1. User clicks browser extension on article page
2. Extension extracts article content using Readability.js
3. Captures metadata (title, author, URL, published date, site name)
4. Sends to Synapse API endpoint `/api/v1/ingest/web-clip`
5. Convert HTML to markdown and process

**Metadata Schema:**
```json
{
    "ingestion_source": "webclipper",
    "source_metadata": {
        "url": "https://example.com/article",
        "domain": "example.com",
        "author": "Jane Doe",
        "published_date": "2025-10-01",
        "site_name": "Tech Blog",
        "word_count": 1250,
        "reading_time_minutes": 5,
        "excerpt": "A comprehensive analysis of modern psychohistory theories...",
        "images": ["https://example.com/image1.jpg"],
        "clipped_at": "2025-10-02T15:45:00Z",
        "user_agent": "Mozilla/5.0..."
    },
    "quality_score": 0.75,
    "hierarchical_level": 0
}
```

**Quality Score Calculation:**
```python
def calculate_webclipper_quality(article):
    score = 0.4  # Base for web content

    # Boost for content quality
    word_count = article.get('word_count', 0)
    if word_count >= 1000: score += 0.2
    elif word_count >= 500: score += 0.1

    # Boost for metadata completeness
    if article.get('author'): score += 0.1
    if article.get('published_date'): score += 0.1
    if article.get('site_name'): score += 0.05

    # Boost for reputable domains
    trusted_domains = ['arxiv.org', 'nature.com', 'science.org']
    if article.get('domain') in trusted_domains: score += 0.15

    return min(1.0, score)
```

---

### 5. Karakeep (Existing)

**Description:** Bookmark manager with rich tagging and categorization

**Data Flow:**
1. User saves bookmarks in Karakeep with tags and categories
2. Synapse polls Karakeep API for new/updated bookmarks
3. Fetch webpage content for each bookmark URL
4. Extract metadata and process through pipeline
5. Store with bookmark metadata (tags, categories, notes)

**Metadata Schema:**
```json
{
    "ingestion_source": "karakeep",
    "source_metadata": {
        "bookmark_id": "bm-123",
        "url": "https://example.com/article",
        "tags": ["python", "async", "tutorial"],
        "category": "Programming",
        "notes": "Great async/await tutorial",
        "created_at": "2025-10-01T10:00:00Z",
        "last_accessed": "2025-10-02T15:30:00Z",
        "access_count": 5
    },
    "quality_score": 0.80,
    "hierarchical_level": 0
}
```

**Quality Score Calculation:**
```python
def calculate_karakeep_quality(bookmark):
    score = 0.5  # Base for curated bookmarks

    # Boost for user curation
    if len(bookmark.get('tags', [])) >= 3: score += 0.15
    if bookmark.get('notes'): score += 0.10
    if bookmark.get('category'): score += 0.05

    # Boost for engagement
    access_count = bookmark.get('access_count', 0)
    if access_count >= 10: score += 0.15
    elif access_count >= 5: score += 0.10
    elif access_count >= 2: score += 0.05

    return min(1.0, score)
```

---

### 6. Reddit (New)

**Description:** Social media platform with discussion threads and community-driven content

**Data Flow:**
1. Synapse polls Reddit API (PRAW) for subreddit posts
2. Filter by time, upvotes, flair, and NSFW status
3. Extract post content and metadata (title, author, score, subreddit)
4. Process comment threads with hierarchical relationships
5. Store in Neo4j with comment tree structure

**Metadata Schema:**

**Reddit Post:**
```json
{
    "ingestion_source": "reddit",
    "source_type": "reddit_post",
    "source_metadata": {
        "reddit_id": "abc123",
        "subreddit": "python",
        "author": "pythonista123",
        "score": 342,
        "num_comments": 67,
        "upvote_ratio": 0.95,
        "flair": "Tutorial",
        "permalink": "/r/python/comments/abc123/how_to_use_async_await/",
        "created_utc": "2025-10-01T10:00:00Z",
        "nsfw": false,
        "spoiler": false,
        "stickied": false
    },
    "quality_score": 0.85,
    "hierarchical_level": 0
}
```

**Reddit Comment:**
```json
{
    "ingestion_source": "reddit",
    "source_type": "reddit_comment",
    "source_metadata": {
        "reddit_id": "def456",
        "parent_id": "abc123",
        "author": "commenter789",
        "score": 45,
        "depth": 1,
        "created_utc": "2025-10-01T11:30:00Z",
        "controversiality": 0,
        "gilded": 0,
        "is_submitter": false
    },
    "quality_score": 0.70,
    "hierarchical_level": 1
}
```

**Hierarchical Structure (Comment Threading):**
```
Post: "How to use async/await"              [level=0, quality=0.85]
├── Comment: "Great explanation!"           [level=1, quality=0.70]
│   ├── Reply: "I agree, very helpful"      [level=2, quality=0.55]
│   └── Reply: "Here's another example..."  [level=2, quality=0.75]
│       └── Reply: "Thanks for sharing!"    [level=3, quality=0.60]
└── Comment: "What about error handling?"   [level=1, quality=0.80]
    └── Reply: "Good point, here's how..."  [level=2, quality=0.85]
```

**Quality Score Calculation:**

**Posts:**
```python
def calculate_reddit_post_quality(post):
    score = 0.4  # Base for Reddit content

    # Boost for engagement
    upvotes = post.get('score', 0)
    if upvotes >= 1000: score += 0.25
    elif upvotes >= 100: score += 0.15
    elif upvotes >= 20: score += 0.05

    # Boost for discussion depth
    num_comments = post.get('num_comments', 0)
    if num_comments >= 100: score += 0.15
    elif num_comments >= 50: score += 0.10
    elif num_comments >= 10: score += 0.05

    # Boost for content quality
    content_length = len(post.get('selftext', ''))
    if content_length >= 2000: score += 0.10
    elif content_length >= 500: score += 0.05

    # Boost for metadata
    if post.get('link_flair_text'): score += 0.05
    if post.get('author_verified'): score += 0.10

    return min(1.0, score)
```

**Comments:**
```python
def calculate_reddit_comment_quality(comment):
    score = 0.3  # Base for comments

    # Boost for engagement
    upvotes = comment.get('score', 0)
    if upvotes >= 100: score += 0.20
    elif upvotes >= 20: score += 0.10
    elif upvotes >= 5: score += 0.05

    # Boost for content length
    content_length = len(comment.get('body', ''))
    if content_length >= 500: score += 0.15
    elif content_length >= 200: score += 0.08

    # Boost for depth (deeper = more specific discussion)
    depth = comment.get('depth', 0)
    if depth >= 3: score += 0.10
    elif depth >= 2: score += 0.05

    # Boost for gilded/awarded comments
    if comment.get('gilded', 0) > 0: score += 0.15

    return min(1.0, score)
```

**Neo4j Relationship Schema:**

Reddit content creates rich graph structures representing conversation threads:

```cypher
// Post Node
(:Document {
  id: "uuid",
  type: "reddit_post",
  title: "How to use async/await in Python",
  subreddit: "python",
  author: "pythonista123",
  score: 342,
  num_comments: 67
})

// Comment Nodes
(:Document {
  id: "uuid",
  type: "reddit_comment",
  content: "Great explanation!",
  author: "coder456",
  score: 45,
  depth: 1
})

// Relationships
(post)-[:HAS_COMMENT {depth: 1, score: 45, created_at: timestamp}]->(comment1)
(comment1)-[:HAS_REPLY {depth: 2, score: 12, created_at: timestamp}]->(comment2)
(comment2)-[:HAS_REPLY {depth: 3, score: 5, created_at: timestamp}]->(comment3)

// Additional Relationships
(post)-[:POSTED_IN]->(subreddit_node)
(comment)-[:AUTHORED_BY]->(user_node)
(comment)-[:MENTIONS_USER]->(mentioned_user)
```

**API Endpoints:**
- `POST /api/reddit/sync` - Sync subreddit posts
- `POST /api/reddit/import` - Import specific Reddit URLs
- `GET /api/reddit/health` - Health check
- `GET /api/reddit/stats` - Statistics

**Documentation:** `/docs/integrations/reddit/README.md`

---

## Configuration

### Ingestion Sources Configuration

**src/cortex/core/config.py:**
```python
from enum import Enum
from pydantic import BaseModel, Field, validator
from typing import Dict, Optional, List

class IngestionSource(str, Enum):
    """Supported ingestion sources"""
    CALIBRE = "calibre"
    READEST = "readest"
    LOGSEQ = "logseq"
    WEBCLIPPER = "webclipper"
    KARAKEEP = "karakeep"
    REDDIT = "reddit"

class RedditConfig(BaseModel):
    """Reddit integration configuration"""
    # API Credentials
    client_id: str
    client_secret: str
    user_agent: str = "Synapse/1.0"
    username: Optional[str] = None
    password: Optional[str] = None

    # Rate Limiting
    rate_limit: int = Field(60, ge=1, le=100)
    rate_limit_window: int = 60  # seconds

    # Ingestion Settings
    default_limit: int = Field(25, ge=1, le=100)
    min_score: int = Field(0, ge=0)
    comment_depth: int = Field(5, ge=1, le=10)
    nsfw_filter: bool = True

    # Quality Weights
    quality_weights: dict = {
        "high_score": 0.2,
        "many_comments": 0.15,
        "has_flair": 0.05,
        "long_content": 0.1,
        "verified_user": 0.1
    }
```

### Environment Variables

**.env Configuration:**
```bash
# Calibre
CALIBRE_LIBRARY_PATH=/data/calibre-library
CALIBRE_CONTENT_SERVER_URL=http://localhost:8080

# Readest
READEST_EXPORT_DIR=/data/readest-exports
READEST_API_ENDPOINT=https://readest.app/api/v1
READEST_API_KEY=your_api_key_here

# Logseq
LOGSEQ_GRAPH_DIR=/home/user/logseq
LOGSEQ_WATCH_CHANGES=true

# Web Clipper
WEBCLIPPER_API_ENDPOINT=/api/v1/ingest/web-clip
WEBCLIPPER_MIN_WORD_COUNT=100

# Karakeep
KARAKEEP_API_URL=http://localhost:3000
KARAKEEP_API_KEY=your_karakeep_api_key

# Reddit
REDDIT_CLIENT_ID=your_client_id
REDDIT_CLIENT_SECRET=your_client_secret
REDDIT_USER_AGENT=Synapse/1.0
REDDIT_RATE_LIMIT=60
REDDIT_MIN_SCORE=10
REDDIT_COMMENT_DEPTH=5
REDDIT_NSFW_FILTER=true

# Global
INGESTION_CONFIG_PATH=config/ingestion.yaml
INGESTION_MAX_WORKERS=4
INGESTION_QUALITY_THRESHOLD=0.3
```

---

## Quality Score Calculation

### Overview

Quality scores (0.0-1.0) determine content relevance and influence:
- **Search ranking** - Higher scores boost result position
- **Decay rates** - High-quality content decays slower
- **User recommendations** - Priority in suggestion algorithms

### Quality Score Thresholds

| Score Range | Quality Level | Use Case | Decay Modifier |
|-------------|---------------|----------|----------------|
| 0.9 - 1.0 | Excellent | Highly curated content (books, papers) | 0.5x (slower) |
| 0.7 - 0.89 | Good | User-highlighted, annotated content | 0.75x |
| 0.5 - 0.69 | Medium | Standard web articles, notes, popular Reddit posts | 1.0x (normal) |
| 0.3 - 0.49 | Low | Short clips, sparse metadata, low-engagement posts | 1.5x (faster) |
| 0.0 - 0.29 | Very Low | Auto-generated, questionable sources | 2.0x (fastest) |

### Integration with Neural Decay

**src/neural-processor/core/pathway_manager.py:**
```python
def calculate_decay_with_quality(pathway, quality_score, days_inactive):
    """Incorporate quality score into decay calculation"""
    base_decay = 0.01 * days_inactive

    # Quality modifier (high quality = slower decay)
    quality_modifier = 2.0 - quality_score  # Range: 1.0 (excellent) to 2.0 (poor)

    adjusted_decay = base_decay * quality_modifier

    return min(0.9, max(0.001, adjusted_decay))
```

---

## Hierarchical Levels

### Purpose

Hierarchical levels represent document nesting depth:
- **Level 0** - Top-level documents (books, web pages, Logseq pages, Reddit posts)
- **Level 1** - Sections (chapters, highlights, top-level blocks, top-level comments)
- **Level 2** - Subsections (nested blocks, annotations, comment replies)
- **Level 3+** - Deeper nesting (deep comment threads)

### Use Cases

**1. Contextual Retrieval:**
```python
# Get Reddit comment with full thread context
comment = get_document(id="comment-123")  # level=2
parent_comment = get_document(id=comment.parent_id)  # level=1
post = get_document(id=parent_comment.parent_id)  # level=0

context = f"{post.title} > {parent_comment.content[:50]}... > {comment.content}"
```

**2. Hierarchical Navigation:**
```python
# Browse Reddit discussion thread
post = get_document(source="reddit", level=0)
top_comments = get_documents(parent_id=post.id, level=1)
replies = get_documents(parent_id=top_comments[0].id, level=2)
```

**3. Relevance Weighting:**
```python
# Boost search results by hierarchy
search_score = base_score * (1 + (0.1 * hierarchical_level))
# Level 0: 1.0x base (general post)
# Level 1: 1.1x base (direct comment)
# Level 2: 1.2x base (specific reply)
```

### Database Schema

**Parent-Child Relationships:**
```sql
-- Add parent_document_id for hierarchical linking
ALTER TABLE documents ADD COLUMN parent_document_id UUID REFERENCES documents(id);
CREATE INDEX idx_documents_parent_id ON documents(parent_document_id);

-- Query all comments in a Reddit thread
SELECT * FROM documents
WHERE parent_document_id = 'post-uuid'
ORDER BY hierarchical_level, created_at;

-- Query full thread hierarchy
WITH RECURSIVE thread AS (
    SELECT id, title, content, hierarchical_level, 0 AS depth
    FROM documents WHERE id = 'post-uuid'
    UNION ALL
    SELECT d.id, d.title, d.content, d.hierarchical_level, t.depth + 1
    FROM documents d
    JOIN thread t ON d.parent_document_id = t.id
)
SELECT * FROM thread ORDER BY depth, hierarchical_level;
```

---

## Best Practices

### 1. Source Adapter Design

**Create clean adapter interfaces:**
```python
from abc import ABC, abstractmethod

class IngestionAdapter(ABC):
    """Base class for source adapters"""

    @abstractmethod
    async def fetch_documents(self) -> List[Document]:
        """Fetch new documents from source"""
        pass

    @abstractmethod
    def calculate_quality_score(self, raw_data) -> float:
        """Calculate quality score for source"""
        pass

    @abstractmethod
    def extract_metadata(self, raw_data) -> dict:
        """Extract source-specific metadata"""
        pass

class RedditAdapter(IngestionAdapter):
    async def fetch_documents(self):
        # Implementation
        pass
```

### 2. Error Handling

**Graceful degradation:**
```python
async def ingest_from_source(source_name, adapter):
    try:
        documents = await adapter.fetch_documents()
        for doc in documents:
            try:
                await process_document(doc)
            except Exception as e:
                logger.error(f"Failed to process {doc.id}: {e}")
                # Continue with next document
    except Exception as e:
        logger.error(f"Source {source_name} fetch failed: {e}")
        # Alert monitoring system
        await send_alert(f"Ingestion failure: {source_name}")
```

### 3. Incremental Sync

**Track last sync timestamps:**
```sql
CREATE TABLE ingestion_sync_state (
    source_name VARCHAR(100) PRIMARY KEY,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    last_sync_success BOOLEAN,
    documents_synced INTEGER,
    error_message TEXT
);

-- Update after each sync
UPDATE ingestion_sync_state
SET last_sync_at = CURRENT_TIMESTAMP,
    last_sync_success = true,
    documents_synced = 42
WHERE source_name = 'reddit';
```

---

## Integration Example

### End-to-End Ingestion Flow

```python
from src.cortex.services.ingestion import IngestionService
from src.cortex.core.config import load_ingestion_config

async def ingest_all_sources():
    """Ingest from all configured sources"""
    config = load_ingestion_config()
    service = IngestionService(config)

    results = {}

    # Calibre
    if config.calibre.enabled:
        results['calibre'] = await service.ingest_calibre()

    # Readest
    if config.readest.enabled:
        results['readest'] = await service.ingest_readest()

    # Logseq
    if config.logseq.enabled:
        results['logseq'] = await service.ingest_logseq()

    # Karakeep
    if config.karakeep.enabled:
        results['karakeep'] = await service.ingest_karakeep()

    # Reddit
    if config.reddit.enabled:
        results['reddit'] = await service.ingest_reddit()

    # Web Clipper (on-demand via API)
    # Handled separately through API endpoint

    return results

# Schedule periodic sync
import asyncio
from apscheduler.schedulers.asyncio import AsyncIOScheduler

scheduler = AsyncIOScheduler()
scheduler.add_job(ingest_all_sources, 'interval', hours=1)
scheduler.start()
```

---

## Resources

- **Migration Guide:** `/docs/database/migration-guide.md`
- **Schema Reference:** `/docs/database/schema-reference.md`
- **15-Layer Pipeline:** `/docs/integration/cognee/README.md`
- **Calibre Content Server API:** https://manual.calibre-ebook.com/server.html
- **Readest Documentation:** https://readest.com/docs
- **Logseq Plugin API:** https://plugins-doc.logseq.com/
- **Karakeep API:** `/docs/api/karakeep-quick-reference.md`
- **Reddit Integration:** `/docs/integrations/reddit/README.md`
- **PRAW Documentation:** https://praw.readthedocs.io/

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.1 | 2025-10-03 | Documentation Engineer | Added Reddit integration |
| 1.0 | 2025-10-03 | Documentation Engineer | Initial multi-source guide |
