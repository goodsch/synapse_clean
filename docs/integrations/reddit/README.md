# Reddit Integration Guide

## Overview

Synapse's Reddit integration enables comprehensive knowledge processing from Reddit posts and comments, leveraging the powerful 15-layer neural processing pipeline with Neo4j knowledge graph integration for conversation threading and relationship mapping.

**Key Features:**
- Subreddit ingestion with filtering by time, upvotes, and flair
- Comment thread processing with hierarchical relationships
- NSFW content filtering
- Rate-limited API access (60 requests/minute)
- Quality scoring based on engagement metrics
- Neo4j graph representation of comment trees
- Redis caching for API responses

---

## Architecture

### Ingestion Flow

```
Reddit API → Adapter → Standardization → Quality Scoring → 15-Layer Pipeline → Storage
     ↓           ↓            ↓                  ↓                  ↓             ↓
  PRAW      Extract    Document Model    Calculate Score   Neural Processing  PostgreSQL
  Client    Transform  + Metadata        (0.0-1.0)        Layers 1-15      + Neo4j
            Validate   + Hierarchy                                         + Qdrant
```

### Database Schema

**documents Table (PostgreSQL):**
```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    source_type VARCHAR(50) NOT NULL DEFAULT 'reddit_post',  -- reddit_post, reddit_comment
    source_uri VARCHAR(2000),                                -- Reddit permalink

    -- Reddit-Specific Fields
    ingestion_source VARCHAR(100) DEFAULT 'reddit',
    source_metadata JSONB DEFAULT '{}',
    quality_score FLOAT CHECK (quality_score >= 0 AND quality_score <= 1),
    hierarchical_level INTEGER,                              -- 0=post, 1+=comment depth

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
    "ingestion_source": "reddit",
    "quality_score": float,
    "hierarchical_level": int,
    "source_metadata": {
        "subreddit": str,
        "author": str,
        "score": int,
        "num_comments": int
    },
    "embedding": [768 floats]
}
```

---

## Setup Instructions

### 1. Reddit API Credentials

**Create Reddit Application:**
1. Go to https://www.reddit.com/prefs/apps
2. Click "Create App" or "Create Another App"
3. Fill in details:
   - **Name**: Synapse Bot
   - **App type**: Script
   - **Description**: Knowledge graph ingestion
   - **About URL**: (leave blank)
   - **Redirect URI**: http://localhost:8080
4. Click "Create app"
5. Note your **Client ID** (under app name) and **Client Secret**

### 2. Environment Configuration

**Add to `.env`:**
```bash
# Reddit API Credentials
REDDIT_CLIENT_ID=your_client_id_here
REDDIT_CLIENT_SECRET=your_client_secret_here
REDDIT_USER_AGENT=Synapse/1.0 (by /u/your_username)

# Optional: Reddit Account (for authenticated requests)
REDDIT_USERNAME=your_username
REDDIT_PASSWORD=your_password

# Reddit Configuration
REDDIT_RATE_LIMIT=60           # Requests per minute (default: 60)
REDDIT_DEFAULT_LIMIT=100       # Posts per request (max: 100)
REDDIT_NSFW_FILTER=true        # Filter NSFW content
REDDIT_MIN_SCORE=10            # Minimum upvotes for posts
REDDIT_COMMENT_DEPTH=5         # Max comment tree depth
```

### 3. Install Dependencies

```bash
# Install PRAW (Python Reddit API Wrapper)
pip install praw==7.7.1

# Verify installation
python -c "import praw; print(praw.__version__)"
```

### 4. Verify Credentials

```bash
# Test Reddit API connection
python scripts/examples/test-reddit-connection.py
```

**Expected Output:**
```
✓ Reddit API connected successfully
✓ User authenticated as: your_username
✓ Rate limit remaining: 60/60
✓ Test subreddit accessible: python
```

---

## API Endpoints

**Base URL:** `http://localhost:8000/api/reddit`

### 1. Sync Subreddit Posts

```
POST /sync
```

**Description:** Ingest posts from a subreddit with optional filtering

**Request:**
```json
{
  "subreddit": "python",
  "time_filter": "week",
  "sort": "top",
  "limit": 50,
  "min_score": 20,
  "include_comments": true,
  "comment_depth": 3,
  "nsfw_filter": true,
  "flair_filter": ["Discussion", "Tutorial"]
}
```

**Parameters:**
- `subreddit` (required): Subreddit name (without r/)
- `time_filter`: `hour`, `day`, `week`, `month`, `year`, `all` (default: `week`)
- `sort`: `hot`, `new`, `top`, `rising` (default: `hot`)
- `limit`: 1-100 posts (default: 25)
- `min_score`: Minimum upvotes (default: 0)
- `include_comments`: Process comment threads (default: true)
- `comment_depth`: Max comment nesting (default: 5)
- `nsfw_filter`: Filter NSFW content (default: true)
- `flair_filter`: Array of allowed flairs (default: all)

**Response:**
```json
{
  "job_id": "abc123-def456",
  "status": "pending",
  "subreddit": "python",
  "posts_queued": 50,
  "comments_queued": 247,
  "estimated_completion": "2025-10-03T10:05:00Z"
}
```

---

### 2. Import Reddit Content

```
POST /import
```

**Description:** Import specific Reddit URLs (posts or comments)

**Request:**
```json
{
  "urls": [
    "https://reddit.com/r/python/comments/abc123/...",
    "https://reddit.com/r/MachineLearning/comments/def456/..."
  ],
  "include_comments": true,
  "comment_depth": 5,
  "enrich_metadata": true
}
```

**Response:**
```json
{
  "job_id": "xyz789",
  "status": "completed",
  "document_ids": ["uuid1", "uuid2", "uuid3"],
  "posts_imported": 2,
  "comments_imported": 34,
  "posts_failed": 0
}
```

---

### 3. Health Check

```
GET /health
```

**Headers:**
- `X-Client-ID: my-client` (optional)

**Response:**
```json
{
  "status": "healthy",
  "reddit_api_reachable": true,
  "rate_limit_remaining": 58,
  "rate_limit_reset": "2025-10-03T10:01:00Z",
  "ingestion_pipeline_ready": true,
  "last_sync": "2025-10-03T09:45:00Z"
}
```

---

### 4. Statistics

```
GET /stats
```

**Response:**
```json
{
  "total_posts_synced": 1250,
  "total_comments_synced": 8437,
  "total_subreddits": 15,
  "sync_success_rate": 98.5,
  "average_sync_time": 45.2,
  "top_subreddits": [
    {"name": "python", "posts": 420, "avg_score": 156.3},
    {"name": "MachineLearning", "posts": 310, "avg_score": 245.7}
  ],
  "quality_distribution": {
    "excellent": 234,
    "good": 567,
    "medium": 389,
    "low": 60
  }
}
```

---

## Configuration Reference

### RedditConfig (Pydantic Model)

**src/cortex/core/config.py:**
```python
from pydantic import BaseModel, Field, validator
from typing import Optional, List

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

    @validator('client_id', 'client_secret')
    def validate_credentials(cls, v):
        if not v or len(v) < 10:
            raise ValueError("Invalid Reddit credentials")
        return v
```

### Quality Weights Explained

| Weight | Criteria | Boost |
|--------|----------|-------|
| `high_score` | Post score ≥ 100 upvotes | +0.20 |
| `many_comments` | Comment count ≥ 50 | +0.15 |
| `long_content` | Content length ≥ 1000 chars | +0.10 |
| `verified_user` | Author has verified email | +0.10 |
| `has_flair` | Post has flair tag | +0.05 |

---

## Usage Examples

### Python Examples

**Basic Subreddit Sync:**
```python
import httpx
import asyncio

async def sync_subreddit():
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "http://localhost:8000/api/reddit/sync",
            json={
                "subreddit": "python",
                "time_filter": "week",
                "sort": "top",
                "limit": 50,
                "min_score": 20,
                "include_comments": True
            }
        )

        result = response.json()
        print(f"Job ID: {result['job_id']}")
        print(f"Posts queued: {result['posts_queued']}")
        print(f"Comments queued: {result['comments_queued']}")

asyncio.run(sync_subreddit())
```

**Import Specific Post:**
```python
async def import_post():
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "http://localhost:8000/api/reddit/import",
            json={
                "urls": [
                    "https://reddit.com/r/python/comments/1abc23/..."
                ],
                "include_comments": True,
                "comment_depth": 5
            }
        )

        result = response.json()
        print(f"Imported: {result['posts_imported']} posts")
        print(f"Comments: {result['comments_imported']}")

asyncio.run(import_post())
```

**Monitor Health:**
```python
async def check_health():
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "http://localhost:8000/api/reddit/health",
            headers={"X-Client-ID": "my-bot"}
        )

        health = response.json()
        print(f"Status: {health['status']}")
        print(f"Rate limit: {health['rate_limit_remaining']}")

asyncio.run(check_health())
```

---

### cURL Examples

**Sync Subreddit:**
```bash
curl -X POST "http://localhost:8000/api/reddit/sync" \
  -H "Content-Type: application/json" \
  -H "X-Client-ID: my-bot" \
  -d '{
    "subreddit": "MachineLearning",
    "time_filter": "month",
    "sort": "top",
    "limit": 100,
    "min_score": 50,
    "include_comments": true,
    "comment_depth": 3
  }'
```

**Import Specific URLs:**
```bash
curl -X POST "http://localhost:8000/api/reddit/import" \
  -H "Content-Type: application/json" \
  -d '{
    "urls": [
      "https://reddit.com/r/python/comments/abc123/...",
      "https://reddit.com/r/learnprogramming/comments/def456/..."
    ],
    "include_comments": true
  }'
```

**Health Check:**
```bash
curl "http://localhost:8000/api/reddit/health" \
  -H "X-Client-ID: my-bot"
```

**Statistics:**
```bash
curl "http://localhost:8000/api/reddit/stats"
```

---

## Neo4j Relationship Schema

### Comment Threading Relationships

**Reddit content creates rich graph structures in Neo4j:**

```cypher
// Post Node
(:Document {
  id: "uuid",
  title: "How to use async/await in Python",
  type: "reddit_post",
  subreddit: "python",
  author: "pythonista123",
  score: 342,
  num_comments: 67
})

// Comment Nodes
(:Document {
  id: "uuid",
  type: "reddit_comment",
  content: "Great explanation! Here's an example...",
  author: "coder456",
  score: 45,
  depth: 1
})

// Relationships
(post)-[:HAS_COMMENT {depth: 1, score: 45}]->(comment1)
(comment1)-[:HAS_REPLY {depth: 2, score: 12}]->(comment2)
(comment2)-[:HAS_REPLY {depth: 3, score: 5}]->(comment3)

// Cross-References
(comment1)-[:MENTIONS_USER]->(author_node)
(comment2)-[:REFERENCES_POST]->(other_post)
```

### Relationship Types

| Relationship | From | To | Properties |
|--------------|------|-----|-----------|
| `HAS_COMMENT` | Post | Comment | `depth`, `score`, `created_at` |
| `HAS_REPLY` | Comment | Comment | `depth`, `score`, `created_at` |
| `POSTED_IN` | Post | Subreddit | `flair`, `timestamp` |
| `AUTHORED_BY` | Post/Comment | User | `verified`, `karma` |
| `MENTIONS_USER` | Comment | User | `context` |
| `REFERENCES_POST` | Comment | Post | `link_type` |

### Query Examples

**Find Top Comment Threads:**
```cypher
MATCH (post:Document {type: 'reddit_post'})-[:HAS_COMMENT*1..5]->(comment)
WHERE post.subreddit = 'python'
  AND post.score > 100
RETURN post.title,
       COUNT(comment) AS total_comments,
       AVG(comment.score) AS avg_comment_score
ORDER BY total_comments DESC
LIMIT 10
```

**Analyze Discussion Depth:**
```cypher
MATCH path = (post:Document {type: 'reddit_post'})-[:HAS_COMMENT|HAS_REPLY*]->(leaf)
WHERE post.subreddit = 'MachineLearning'
  AND NOT (leaf)-[:HAS_REPLY]->()
RETURN post.title,
       LENGTH(path) AS max_depth,
       post.num_comments AS total_comments
ORDER BY max_depth DESC
LIMIT 5
```

**Find Cross-Subreddit Discussions:**
```cypher
MATCH (author:User)<-[:AUTHORED_BY]-(post1:Document {type: 'reddit_post'}),
      (author)<-[:AUTHORED_BY]-(post2:Document {type: 'reddit_post'})
WHERE post1.subreddit <> post2.subreddit
RETURN author.name,
       COLLECT(DISTINCT post1.subreddit) AS subreddits,
       COUNT(DISTINCT post1) + COUNT(DISTINCT post2) AS total_posts
ORDER BY total_posts DESC
LIMIT 10
```

---

## Rate Limiting Details

### Reddit API Limits

**Official Limits:**
- **OAuth Apps**: 60 requests per minute
- **Logged-in Users**: 60 requests per minute
- **Anonymous**: 10 requests per minute

**Synapse Implementation:**
- Uses **token bucket algorithm** (Redis-backed)
- Tracks per-client rate limits
- Automatic retry with exponential backoff
- Respects Reddit's `X-Ratelimit-*` headers

### Rate Limit Headers

**Response Headers:**
```
X-Ratelimit-Remaining: 58
X-Ratelimit-Used: 2
X-Ratelimit-Reset: 1696348860
Retry-After: 42
```

### Handling Rate Limits

**429 Response:**
```json
{
  "detail": "Reddit API rate limit exceeded. Try again in 42 seconds.",
  "retry_after": 42,
  "rate_limit": {
    "limit": 60,
    "remaining": 0,
    "reset_at": "2025-10-03T10:01:00Z"
  }
}
```

**Python Example with Retry:**
```python
import httpx
import asyncio

async def sync_with_retry(subreddit: str, max_retries: int = 3):
    for attempt in range(max_retries):
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "http://localhost:8000/api/reddit/sync",
                    json={"subreddit": subreddit}
                )

                if response.status_code == 429:
                    retry_after = int(response.headers.get("Retry-After", 60))
                    print(f"Rate limited. Waiting {retry_after}s...")
                    await asyncio.sleep(retry_after)
                    continue

                return response.json()

        except Exception as e:
            print(f"Attempt {attempt + 1} failed: {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(2 ** attempt)

    raise Exception("Max retries exceeded")
```

---

## NSFW Filtering Options

### Configuration

**Enable/Disable in `.env`:**
```bash
REDDIT_NSFW_FILTER=true   # Filter NSFW content (default)
REDDIT_NSFW_FILTER=false  # Allow all content
```

**Per-Request Override:**
```json
{
  "subreddit": "python",
  "nsfw_filter": false
}
```

### Filter Behavior

**When `nsfw_filter=true`:**
- Posts marked `over_18=true` are skipped
- NSFW subreddits are rejected
- Warning logged for filtered content

**When `nsfw_filter=false`:**
- All content processed
- NSFW metadata preserved in `source_metadata`
- Quality score not affected

### Metadata Tracking

**NSFW posts include:**
```json
{
  "source_metadata": {
    "nsfw": true,
    "over_18": true,
    "spoiler": false,
    "quarantined": false
  }
}
```

---

## Quality Score Calculation

### Formula

```python
def calculate_reddit_quality(post: dict) -> float:
    """
    Calculate quality score for Reddit content

    Args:
        post: Reddit post/comment dict with metadata

    Returns:
        float: Quality score 0.0-1.0
    """
    base_score = 0.4  # Reddit content starts at medium-low

    # Engagement scoring
    score = post.get('score', 0)
    if score >= 1000:
        base_score += 0.25
    elif score >= 100:
        base_score += 0.15
    elif score >= 20:
        base_score += 0.05

    # Discussion depth
    num_comments = post.get('num_comments', 0)
    if num_comments >= 100:
        base_score += 0.15
    elif num_comments >= 50:
        base_score += 0.10
    elif num_comments >= 10:
        base_score += 0.05

    # Content quality
    content_length = len(post.get('selftext', ''))
    if content_length >= 2000:
        base_score += 0.10
    elif content_length >= 500:
        base_score += 0.05

    # Metadata completeness
    if post.get('link_flair_text'):
        base_score += 0.05

    # Author reputation (if available)
    if post.get('author_verified'):
        base_score += 0.10

    return min(1.0, max(0.0, base_score))
```

### Quality Thresholds

| Score Range | Quality Level | Example |
|-------------|---------------|---------|
| 0.9 - 1.0 | Excellent | Highly upvoted, 200+ comments, verified author |
| 0.7 - 0.89 | Good | 100+ upvotes, 50+ comments, detailed content |
| 0.5 - 0.69 | Medium | 20+ upvotes, 10+ comments, standard post |
| 0.3 - 0.49 | Low | Few upvotes, minimal engagement |
| 0.0 - 0.29 | Very Low | New/unpopular posts, short content |

---

## Hierarchical Structure

### Comment Tree Representation

```
Post: "How to use async/await"              [level=0, quality=0.85]
├── Comment: "Great explanation!"           [level=1, quality=0.70]
│   ├── Reply: "I agree, very helpful"      [level=2, quality=0.55]
│   └── Reply: "Here's another example..."  [level=2, quality=0.75]
│       └── Reply: "Thanks for sharing!"    [level=3, quality=0.60]
└── Comment: "What about error handling?"   [level=1, quality=0.80]
    └── Reply: "Good point, here's how..."  [level=2, quality=0.85]
```

### Database Schema

**Parent-Child Relationships:**
```sql
-- Link comments to posts
UPDATE documents
SET parent_document_id = 'post-uuid'
WHERE source_type = 'reddit_comment'
  AND source_metadata->>'parent_id' = 'post-reddit-id';

-- Query full comment tree
WITH RECURSIVE thread AS (
    SELECT id, title, content, hierarchical_level, 0 AS depth
    FROM documents
    WHERE id = 'post-uuid'
    UNION ALL
    SELECT d.id, d.title, d.content, d.hierarchical_level, t.depth + 1
    FROM documents d
    JOIN thread t ON d.parent_document_id = t.id
)
SELECT * FROM thread ORDER BY depth, hierarchical_level;
```

---

## Error Handling

### Common Errors

| Error Code | Cause | Solution |
|------------|-------|----------|
| 401 | Invalid credentials | Check `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET` |
| 403 | Forbidden subreddit | Private/banned subreddit, use public subreddit |
| 404 | Subreddit not found | Verify subreddit name (no r/ prefix) |
| 429 | Rate limit exceeded | Wait for `Retry-After` seconds |
| 500 | Reddit API error | Retry request, check Reddit status |

### Error Response Format

```json
{
  "error": "RedditAPIError",
  "message": "Subreddit 'invalidname' not found",
  "details": {
    "subreddit": "invalidname",
    "status_code": 404,
    "reddit_error": "NOT_FOUND"
  },
  "timestamp": "2025-10-03T10:00:00Z"
}
```

---

## Performance Optimization

### Caching Strategy

**Redis Cache:**
```python
# Cache post metadata for 1 hour
cache_key = f"reddit:post:{post_id}"
await redis.setex(cache_key, 3600, json.dumps(post_data))

# Cache subreddit info for 24 hours
cache_key = f"reddit:subreddit:{subreddit_name}"
await redis.setex(cache_key, 86400, json.dumps(subreddit_data))
```

### Batch Processing

**Process in batches:**
```python
# Batch size: 25 posts per request (Reddit limit: 100)
async def sync_subreddit_batch(subreddit: str, batch_size: int = 25):
    posts = []
    after = None

    while len(posts) < 100:
        batch = await fetch_posts(subreddit, limit=batch_size, after=after)
        posts.extend(batch)

        if not batch or len(batch) < batch_size:
            break

        after = batch[-1]['name']  # Reddit's pagination token

    return posts
```

---

## Best Practices

### 1. Respect Rate Limits
```python
# Use sleep between requests
import asyncio

async def sync_multiple_subreddits(subreddits: list):
    for subreddit in subreddits:
        await sync_subreddit(subreddit)
        await asyncio.sleep(1)  # 1 second delay
```

### 2. Filter Low-Quality Content
```python
# Set minimum score threshold
config = {
    "min_score": 20,      # Ignore posts with <20 upvotes
    "min_comments": 5,    # Ignore posts with <5 comments
    "comment_depth": 3    # Limit comment depth
}
```

### 3. Monitor API Health
```python
# Check health before large syncs
health = await check_reddit_health()
if health['rate_limit_remaining'] < 10:
    print("Low rate limit, waiting...")
    await asyncio.sleep(60)
```

### 4. Handle Deleted Content
```python
# Skip deleted/removed content
if post.get('removed_by_category') or post.get('author') == '[deleted]':
    continue
```

---

## Resources

- **PRAW Documentation**: https://praw.readthedocs.io/
- **Reddit API Docs**: https://www.reddit.com/dev/api
- **Rate Limiting Guide**: https://github.com/reddit-archive/reddit/wiki/API
- **Multi-Source Ingestion**: `/docs/database/multi-source-ingestion.md`
- **15-Layer Pipeline**: `/docs/integration/cognee/README.md`
- **Schema Reference**: `/docs/database/schema-reference.md`

---

## Troubleshooting

### Issue: "Invalid credentials"
**Solution:**
```bash
# Verify credentials in .env
echo $REDDIT_CLIENT_ID
echo $REDDIT_CLIENT_SECRET

# Test connection
python scripts/examples/test-reddit-connection.py
```

### Issue: "Rate limit exceeded"
**Solution:**
```python
# Check rate limit status
GET /api/reddit/health

# Wait for reset
# Use lower request frequency
```

### Issue: "Subreddit not found"
**Solution:**
```bash
# Verify subreddit name (no r/ prefix)
curl "http://localhost:8000/api/reddit/sync" \
  -d '{"subreddit": "python"}'  # ✓ Correct
  # NOT "r/python"               # ✗ Incorrect
```

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-03 | Documentation Engineer | Initial Reddit integration guide |
