# Reddit Integration Module

## Overview

Python module for Reddit content ingestion using PRAW (Python Reddit API Wrapper), supporting posts, comments, and hierarchical thread processing with Neo4j graph integration.

---

## Module Structure

```
src/cortex/integrations/reddit/
├── __init__.py                  # Module exports
├── client.py                    # PRAW client wrapper
├── adapter.py                   # Reddit → Document adapter
├── quality_scorer.py            # Quality score calculation
└── README.md                    # This file
```

---

## Class Responsibilities

### 1. RedditClient (`client.py`)

**Purpose:** Wrapper around PRAW for Reddit API access with rate limiting and error handling

**Key Methods:**
```python
class RedditClient:
    """Reddit API client with rate limiting"""

    def __init__(self, config: RedditConfig):
        """Initialize PRAW client with credentials"""

    async def fetch_subreddit_posts(
        self,
        subreddit: str,
        time_filter: str = "week",
        sort: str = "hot",
        limit: int = 25
    ) -> List[dict]:
        """Fetch posts from subreddit"""

    async def fetch_post_comments(
        self,
        post_id: str,
        depth: int = 5
    ) -> List[dict]:
        """Fetch comment tree for post"""

    async def fetch_post_by_url(
        self,
        url: str
    ) -> dict:
        """Fetch single post by Reddit URL"""

    async def check_rate_limit(self) -> dict:
        """Check current rate limit status"""
```

**Features:**
- **Rate limiting**: Token bucket algorithm (60 req/min)
- **Caching**: Redis-backed response caching
- **Error handling**: Retry logic with exponential backoff
- **NSFW filtering**: Configurable content filtering

**Example Usage:**
```python
from src.cortex.integrations.reddit.client import RedditClient
from src.cortex.core.config import RedditConfig

config = RedditConfig(
    client_id="your_id",
    client_secret="your_secret",
    user_agent="Synapse/1.0"
)

client = RedditClient(config)

# Fetch top posts from r/python
posts = await client.fetch_subreddit_posts(
    subreddit="python",
    time_filter="week",
    sort="top",
    limit=50
)

# Fetch comments for a post
comments = await client.fetch_post_comments(
    post_id="abc123",
    depth=3
)
```

---

### 2. RedditAdapter (`adapter.py`)

**Purpose:** Transform Reddit data into standardized Document objects

**Key Methods:**
```python
class RedditAdapter:
    """Adapter for Reddit → Document transformation"""

    def __init__(self, quality_scorer: RedditQualityScorer):
        """Initialize with quality scorer"""

    def post_to_document(self, post: dict) -> Document:
        """Convert Reddit post to Document"""

    def comment_to_document(
        self,
        comment: dict,
        parent_id: str,
        depth: int
    ) -> Document:
        """Convert Reddit comment to Document"""

    def extract_metadata(self, item: dict) -> dict:
        """Extract Reddit-specific metadata"""

    def build_comment_tree(
        self,
        post: dict,
        comments: List[dict]
    ) -> List[Document]:
        """Build hierarchical document tree from comments"""
```

**Features:**
- **Type normalization**: Post/comment → Document model
- **Metadata extraction**: Subreddit, author, score, flair
- **Hierarchy building**: Parent-child relationships
- **Quality scoring**: Integration with RedditQualityScorer

**Example Usage:**
```python
from src.cortex.integrations.reddit.adapter import RedditAdapter
from src.cortex.integrations.reddit.quality_scorer import RedditQualityScorer

scorer = RedditQualityScorer()
adapter = RedditAdapter(scorer)

# Convert post to document
post_doc = adapter.post_to_document(post_data)

print(post_doc.title)              # "How to use async/await in Python"
print(post_doc.source_type)        # "reddit_post"
print(post_doc.quality_score)      # 0.85
print(post_doc.hierarchical_level) # 0

# Build comment tree
documents = adapter.build_comment_tree(post_data, comments_data)
print(len(documents))              # 1 post + 34 comments = 35 documents
```

---

### 3. RedditQualityScorer (`quality_scorer.py`)

**Purpose:** Calculate quality scores for Reddit content based on engagement metrics

**Key Methods:**
```python
class RedditQualityScorer:
    """Quality score calculator for Reddit content"""

    def __init__(self, config: RedditConfig):
        """Initialize with quality weights"""

    def calculate_post_score(self, post: dict) -> float:
        """Calculate quality score for post"""

    def calculate_comment_score(self, comment: dict) -> float:
        """Calculate quality score for comment"""

    def score_engagement(self, score: int, num_comments: int) -> float:
        """Score based on upvotes and comments"""

    def score_content_quality(self, content: str) -> float:
        """Score based on content length/structure"""
```

**Scoring Criteria:**

**Posts:**
- `high_score`: score ≥ 1000 (+0.25), ≥ 100 (+0.15), ≥ 20 (+0.05)
- `many_comments`: comments ≥ 100 (+0.15), ≥ 50 (+0.10), ≥ 10 (+0.05)
- `long_content`: length ≥ 2000 chars (+0.10), ≥ 500 chars (+0.05)
- `has_flair`: flair present (+0.05)
- `verified_user`: verified email (+0.10)

**Comments:**
- `high_score`: score ≥ 100 (+0.20), ≥ 20 (+0.10), ≥ 5 (+0.05)
- `long_comment`: length ≥ 500 chars (+0.15), ≥ 200 chars (+0.08)
- `high_depth`: depth ≥ 3 (+0.10), depth ≥ 2 (+0.05)

**Example Usage:**
```python
from src.cortex.integrations.reddit.quality_scorer import RedditQualityScorer

scorer = RedditQualityScorer()

# Score post
post_score = scorer.calculate_post_score({
    'score': 342,
    'num_comments': 67,
    'selftext': 'Long detailed explanation...',
    'link_flair_text': 'Tutorial'
})
print(post_score)  # 0.85

# Score comment
comment_score = scorer.calculate_comment_score({
    'score': 45,
    'body': 'Great explanation! Here is an example...',
    'depth': 2
})
print(comment_score)  # 0.70
```

---

## Integration Points

### 1. FastAPI Routes

**src/cortex/api/routes/reddit.py:**
```python
from fastapi import APIRouter, Depends, HTTPException
from src.cortex.integrations.reddit import RedditClient, RedditAdapter

router = APIRouter(prefix="/reddit", tags=["Reddit"])

@router.post("/sync")
async def sync_subreddit(request: SyncRequest):
    """Sync posts from subreddit"""
    client = RedditClient(get_config())
    adapter = RedditAdapter(RedditQualityScorer())

    posts = await client.fetch_subreddit_posts(
        subreddit=request.subreddit,
        time_filter=request.time_filter,
        limit=request.limit
    )

    documents = [adapter.post_to_document(post) for post in posts]

    # Enqueue for ingestion
    job = await ingest_documents(documents)
    return {"job_id": job.id, "posts_queued": len(documents)}
```

### 2. Ingestion Pipeline

**src/cortex/services/ingestion.py:**
```python
async def ingest_reddit_content(subreddit: str):
    """Ingest Reddit content through 15-layer pipeline"""
    client = RedditClient(config)
    adapter = RedditAdapter(scorer)

    # Fetch posts
    posts = await client.fetch_subreddit_posts(subreddit)

    # Convert to documents
    documents = [adapter.post_to_document(post) for post in posts]

    # Process through pipeline
    for doc in documents:
        # Layer 1-5: Basic processing
        await neural_engine.process_document(doc)

        # Layer 6-10: Cognee cognification
        await cognee_processor.cognify_document(doc)

        # Layer 11-15: Deep understanding
        await pathway_manager.consolidate_memory(doc)

        # Store in Neo4j
        await knowledge_graph.store_document(doc)
```

### 3. Neo4j Graph Integration

**src/cortex/services/knowledge_graph.py:**
```python
async def store_reddit_thread(post: Document, comments: List[Document]):
    """Store Reddit thread in Neo4j knowledge graph"""

    # Create post node
    await neo4j.create_node(
        label="Document",
        properties={
            "id": post.id,
            "type": "reddit_post",
            "title": post.title,
            "subreddit": post.source_metadata["subreddit"],
            "score": post.source_metadata["score"]
        }
    )

    # Create comment nodes with relationships
    for comment in comments:
        await neo4j.create_node(
            label="Document",
            properties={
                "id": comment.id,
                "type": "reddit_comment",
                "content": comment.content,
                "depth": comment.hierarchical_level
            }
        )

        # Link to parent
        await neo4j.create_relationship(
            from_id=comment.parent_document_id,
            to_id=comment.id,
            rel_type="HAS_COMMENT" if comment.hierarchical_level == 1 else "HAS_REPLY",
            properties={
                "depth": comment.hierarchical_level,
                "score": comment.source_metadata["score"]
            }
        )
```

---

## Error Handling Patterns

### 1. API Errors

```python
from praw.exceptions import (
    PRAWException,
    RedditAPIException,
    InvalidURL,
    Forbidden
)

async def safe_fetch_posts(subreddit: str):
    """Fetch posts with comprehensive error handling"""
    try:
        posts = await client.fetch_subreddit_posts(subreddit)
        return posts

    except Forbidden:
        logger.error(f"Subreddit {subreddit} is private or banned")
        raise HTTPException(status_code=403, detail="Forbidden subreddit")

    except InvalidURL:
        logger.error(f"Invalid subreddit name: {subreddit}")
        raise HTTPException(status_code=400, detail="Invalid subreddit")

    except RedditAPIException as e:
        logger.error(f"Reddit API error: {e.error_type}")
        if e.error_type == "RATELIMIT":
            raise HTTPException(status_code=429, detail="Rate limit exceeded")
        raise HTTPException(status_code=500, detail=str(e))

    except Exception as e:
        logger.exception(f"Unexpected error fetching {subreddit}")
        raise HTTPException(status_code=500, detail="Internal server error")
```

### 2. Rate Limiting

```python
from redis import asyncio as aioredis
import asyncio

class RateLimiter:
    """Token bucket rate limiter"""

    def __init__(self, redis: aioredis.Redis, rate: int = 60):
        self.redis = redis
        self.rate = rate

    async def acquire(self, client_id: str) -> bool:
        """Acquire token from bucket"""
        key = f"ratelimit:reddit:{client_id}"

        # Token bucket algorithm
        current = await self.redis.get(key)
        if current and int(current) >= self.rate:
            return False

        await self.redis.incr(key)
        await self.redis.expire(key, 60)
        return True

    async def wait_for_token(self, client_id: str):
        """Wait until token available"""
        while not await self.acquire(client_id):
            await asyncio.sleep(1)
```

### 3. Graceful Degradation

```python
async def ingest_with_fallback(subreddit: str):
    """Ingest with graceful degradation"""
    try:
        # Try full ingestion (posts + comments)
        result = await ingest_full(subreddit)
        return result

    except RateLimitError:
        logger.warning("Rate limited, falling back to posts only")
        # Fallback: posts without comments
        result = await ingest_posts_only(subreddit)
        return result

    except Exception as e:
        logger.error(f"Full ingestion failed: {e}")
        # Fallback: cache for later retry
        await cache_for_retry(subreddit)
        raise
```

---

## Testing

### Unit Tests

**tests/unit/cortex/integrations/reddit/test_adapter.py:**
```python
import pytest
from src.cortex.integrations.reddit.adapter import RedditAdapter
from src.cortex.integrations.reddit.quality_scorer import RedditQualityScorer

def test_post_to_document():
    """Test Reddit post conversion"""
    scorer = RedditQualityScorer()
    adapter = RedditAdapter(scorer)

    post = {
        'id': 'abc123',
        'title': 'Test Post',
        'selftext': 'Content here',
        'subreddit': {'display_name': 'python'},
        'author': {'name': 'testuser'},
        'score': 100,
        'num_comments': 25
    }

    doc = adapter.post_to_document(post)

    assert doc.title == 'Test Post'
    assert doc.source_type == 'reddit_post'
    assert doc.hierarchical_level == 0
    assert doc.quality_score > 0.5

def test_comment_to_document():
    """Test Reddit comment conversion"""
    scorer = RedditQualityScorer()
    adapter = RedditAdapter(scorer)

    comment = {
        'id': 'def456',
        'body': 'Great post!',
        'author': {'name': 'commenter'},
        'score': 15,
        'depth': 1
    }

    doc = adapter.comment_to_document(comment, parent_id='abc123', depth=1)

    assert doc.content == 'Great post!'
    assert doc.source_type == 'reddit_comment'
    assert doc.hierarchical_level == 1
    assert doc.parent_document_id == 'abc123'
```

### Integration Tests

**tests/integration/reddit/test_reddit_pipeline.py:**
```python
@pytest.mark.asyncio
async def test_full_reddit_pipeline():
    """Test end-to-end Reddit ingestion"""
    # Setup
    client = RedditClient(config)
    adapter = RedditAdapter(scorer)

    # Fetch posts
    posts = await client.fetch_subreddit_posts("python", limit=5)
    assert len(posts) > 0

    # Convert to documents
    documents = [adapter.post_to_document(post) for post in posts]

    # Process through pipeline
    for doc in documents:
        processed = await neural_engine.process_document(doc)
        assert processed.processed is True

    # Verify storage
    stored = await database.get_documents(source="reddit")
    assert len(stored) >= len(documents)
```

---

## Performance Optimization

### 1. Parallel Processing

```python
import asyncio

async def ingest_multiple_subreddits(subreddits: List[str]):
    """Process multiple subreddits in parallel"""
    tasks = [ingest_subreddit(sub) for sub in subreddits]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    return results
```

### 2. Batch Database Inserts

```python
async def bulk_insert_documents(documents: List[Document], batch_size: int = 100):
    """Insert documents in batches"""
    for i in range(0, len(documents), batch_size):
        batch = documents[i:i + batch_size]
        await database.bulk_insert(batch)
```

### 3. Response Caching

```python
@cached(ttl=3600)  # Cache for 1 hour
async def fetch_subreddit_info(subreddit: str):
    """Fetch subreddit metadata with caching"""
    return await client.fetch_subreddit_info(subreddit)
```

---

## Resources

- **PRAW Documentation**: https://praw.readthedocs.io/
- **Main Integration Guide**: `/docs/integrations/reddit/README.md`
- **API Routes**: `/src/cortex/api/routes/reddit.py`
- **Configuration**: `/src/cortex/core/config.py`

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-03 | Documentation Engineer | Initial module documentation |
