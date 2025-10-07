# Synapse API Documentation

Complete REST API and WebSocket documentation for Synapse Neural Processing System.

## Base URLs

- **Production**: `http://localhost:8001`
- **Development**: `http://localhost:8001`
- **UI Proxy**: `http://localhost:5173/api`

## Authentication

Currently, the API does not require authentication for local development. For production deployment, implement one of:
- API Key authentication
- OAuth 2.0
- JWT tokens

## Rate Limiting

Default rate limits per endpoint:
- `/process`: 100 requests/hour
- `/analyze`: 50 requests/hour
- `/search`: 200 requests/hour
- `/ingest`: 20 requests/hour

Rate limit headers included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 99
X-RateLimit-Reset: 1640995200
```

## API Endpoints

### Health Check

#### GET /health

Check API health status.

**Response** (200 OK):
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2025-09-29T12:00:00Z"
}
```

### Neural Processing

#### POST /neural/process

Process text through neural pipeline.

**Request Body**:
```json
{
  "text": "Your text content here",
  "mode": "analyze",
  "options": {
    "include_sentiment": true,
    "max_concepts": 50
  }
}
```

**Parameters**:
- `text` (string, required): Text to process (max 10MB)
- `mode` (string, required): Processing mode
  - `analyze`: Extract concepts and relationships
  - `extract`: Focus on entity extraction
  - `synthesize`: Generate summaries
  - `transform`: Restructure content
- `options` (object, optional): Processing options
  - `include_sentiment` (boolean): Include sentiment analysis
  - `max_concepts` (integer): Maximum concepts to extract
  - `min_confidence` (float): Minimum confidence threshold (0.0-1.0)

**Response** (200 OK):
```json
{
  "request_id": "req_abc123",
  "processed_at": "2025-09-29T12:00:00Z",
  "concepts": [
    {
      "id": "concept_xyz789",
      "label": "Machine Learning",
      "confidence": 0.92,
      "category": "technology",
      "attributes": {
        "frequency": 5,
        "importance": 0.85
      },
      "position": {
        "start": 123,
        "end": 140
      }
    }
  ],
  "pathways": [
    {
      "id": "pathway_abc456",
      "source_concept": "concept_xyz789",
      "target_concept": "concept_def456",
      "relationship_type": "related",
      "strength": 0.78,
      "pathway_type": "conceptual",
      "metadata": {
        "distance": 2,
        "created_at": "2025-09-29T12:00:00Z"
      }
    }
  ],
  "summary": "Analysis identified 15 key concepts with 23 interconnected pathways.",
  "metrics": {
    "concept_count": 15,
    "pathway_count": 23,
    "text_length": 1523,
    "processing_complexity": 0.67
  },
  "processing_time_ms": 234.5
}
```

**Errors**:
- `400 Bad Request`: Invalid input
- `413 Payload Too Large`: Text exceeds 10MB
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Processing failed

#### POST /neural/pathways/query

Query neural pathways with filters.

**Request Body**:
```json
{
  "concept_id": "concept_xyz789",
  "relationship_type": "related",
  "pathway_type": "conceptual",
  "min_strength": 0.5,
  "max_results": 50
}
```

**Parameters**:
- `concept_id` (string, optional): Filter by concept
- `relationship_type` (string, optional): Filter by relationship
- `pathway_type` (string, optional): Filter by type
- `min_strength` (float, optional): Minimum strength (0.0-1.0)
- `max_results` (integer, optional): Maximum results (default: 100)

**Response** (200 OK):
```json
{
  "pathways": [
    {
      "id": "pathway_abc456",
      "source_concept": "concept_xyz789",
      "target_concept": "concept_def456",
      "relationship_type": "related",
      "strength": 0.78,
      "pathway_type": "conceptual"
    }
  ],
  "total_count": 145,
  "query_time_ms": 45.2,
  "metadata": {
    "query_parameters": {
      "min_strength": 0.5
    },
    "timestamp": "2025-09-29T12:00:00Z"
  }
}
```

#### GET /neural/pathways/{pathway_id}

Get specific pathway details.

**Parameters**:
- `pathway_id` (string, required): Pathway identifier

**Response** (200 OK):
```json
{
  "id": "pathway_abc456",
  "source_concept": "concept_xyz789",
  "target_concept": "concept_def456",
  "relationship_type": "related",
  "strength": 0.78,
  "pathway_type": "conceptual",
  "metadata": {
    "distance": 2,
    "created_at": "2025-09-29T12:00:00Z",
    "last_accessed": "2025-09-29T15:30:00Z",
    "access_count": 12
  }
}
```

**Errors**:
- `404 Not Found`: Pathway doesn't exist

#### POST /neural/analyze

Analyze relationships between multiple texts.

**Request Body**:
```json
{
  "texts": [
    "First document text here",
    "Second document text here",
    "Third document text here"
  ],
  "include_sentiment": true,
  "min_overlap": 0.3
}
```

**Parameters**:
- `texts` (array, required): Array of text strings (2-10 texts)
- `include_sentiment` (boolean, optional): Include sentiment analysis
- `min_overlap` (float, optional): Minimum conceptual overlap (0.0-1.0)

**Response** (200 OK):
```json
{
  "request_id": "req_xyz456",
  "analyzed_at": "2025-09-29T12:00:00Z",
  "text_summaries": [
    "Text 1: Key concepts - machine learning, neural networks, AI",
    "Text 2: Key concepts - deep learning, training, models",
    "Text 3: Key concepts - neural networks, backpropagation, optimization"
  ],
  "relationships": [
    {
      "source_index": 0,
      "target_index": 1,
      "relationship": "conceptual_overlap",
      "confidence": 0.78,
      "evidence": ["neural networks", "machine learning", "AI"]
    }
  ],
  "shared_themes": [
    "neural networks",
    "machine learning",
    "artificial intelligence",
    "training",
    "models"
  ],
  "sentiment_analysis": {
    "individual_sentiments": [
      {"sentiment": "positive", "score": 0.72},
      {"sentiment": "neutral", "score": 0.51},
      {"sentiment": "positive", "score": 0.65}
    ],
    "overall_sentiment": "positive",
    "overall_score": 0.72
  },
  "analysis_time_ms": 567.3
}
```

#### GET /neural/taxonomy

Get hierarchical taxonomy of concepts.

**Response** (200 OK):
```json
{
  "taxonomy": [
    {
      "level": 0,
      "name": "Technology",
      "concepts": [
        "Machine Learning",
        "Artificial Intelligence",
        "Neural Networks"
      ],
      "subcategories": [
        {
          "level": 1,
          "name": "Machine Learning",
          "concepts": ["Supervised Learning", "Deep Learning"]
        }
      ]
    }
  ],
  "total_concepts": 1523,
  "last_updated": "2025-09-29T12:00:00Z",
  "version": "1.0"
}
```

#### GET /neural/concepts/{concept_id}

Get specific concept details.

**Parameters**:
- `concept_id` (string, required): Concept identifier

**Response** (200 OK):
```json
{
  "id": "concept_xyz789",
  "label": "Machine Learning",
  "confidence": 0.92,
  "category": "technology",
  "attributes": {
    "frequency": 15,
    "importance": 0.85,
    "first_seen": "2025-09-20T10:00:00Z",
    "last_seen": "2025-09-29T12:00:00Z"
  },
  "position": {
    "start": 123,
    "end": 140
  },
  "related_pathways": 23,
  "related_concepts": 12
}
```

#### GET /neural/stats

Get system statistics and health metrics.

**Response** (200 OK):
```json
{
  "total_concepts": 1523,
  "total_pathways": 3456,
  "taxonomy_version": "1.0",
  "last_updated": "2025-09-29T12:00:00Z",
  "system_health": "operational",
  "performance_metrics": {
    "avg_processing_time_ms": 234.5,
    "requests_per_hour": 45,
    "error_rate": 0.02
  }
}
```

## WebSocket API

### Connection

```javascript
const ws = new WebSocket('ws://localhost:8080/ws');

ws.onopen = () => {
  console.log('Connected to Synapse WebSocket');
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  handleUpdate(data);
};

ws.onerror = (error) => {
  console.error('WebSocket error:', error);
};

ws.onclose = () => {
  console.log('WebSocket connection closed');
};
```

### Events

#### processing_started
```json
{
  "event": "processing_started",
  "data": {
    "request_id": "req_abc123",
    "timestamp": "2025-09-29T12:00:00Z",
    "text_length": 1523
  }
}
```

#### processing_progress
```json
{
  "event": "processing_progress",
  "data": {
    "request_id": "req_abc123",
    "progress": 0.45,
    "stage": "concept_extraction",
    "concepts_found": 12
  }
}
```

#### processing_complete
```json
{
  "event": "processing_complete",
  "data": {
    "request_id": "req_abc123",
    "result": { /* ProcessingResult object */ },
    "processing_time_ms": 234.5
  }
}
```

#### pathway_created
```json
{
  "event": "pathway_created",
  "data": {
    "pathway_id": "pathway_abc456",
    "source_concept": "concept_xyz789",
    "target_concept": "concept_def456",
    "strength": 0.78
  }
}
```

#### pathway_strengthened
```json
{
  "event": "pathway_strengthened",
  "data": {
    "pathway_id": "pathway_abc456",
    "old_strength": 0.78,
    "new_strength": 0.82,
    "reason": "usage"
  }
}
```

## Error Responses

All errors follow this format:

```json
{
  "error": {
    "code": "ValidationError",
    "message": "Request validation failed",
    "request_id": "req_abc123",
    "timestamp": "2025-09-29T12:00:00Z",
    "details": {
      "field": "text",
      "issue": "Text exceeds maximum length"
    }
  }
}
```

### Common Error Codes

- `ValidationError`: Invalid request parameters
- `RateLimitExceeded`: Too many requests
- `ResourceNotFound`: Requested resource doesn't exist
- `ProcessingFailed`: Neural processing encountered error
- `InternalServerError`: Unexpected server error

## Code Examples

### Python

```python
import requests

# Process text
response = requests.post(
    'http://localhost:8001/neural/process',
    json={
        'text': 'Your text here',
        'mode': 'analyze'
    }
)

result = response.json()
print(f"Found {result['metrics']['concept_count']} concepts")

# Query pathways
response = requests.post(
    'http://localhost:8001/neural/pathways/query',
    json={
        'min_strength': 0.7,
        'max_results': 20
    }
)

pathways = response.json()['pathways']
for pathway in pathways:
    print(f"{pathway['source_concept']} -> {pathway['target_concept']}")
```

### JavaScript

```javascript
// Process text
const response = await fetch('http://localhost:8001/neural/process', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'Your text here',
    mode: 'analyze'
  })
});

const result = await response.json();
console.log(`Found ${result.metrics.concept_count} concepts`);

// WebSocket updates
const ws = new WebSocket('ws://localhost:8080/ws');
ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  if (update.event === 'processing_complete') {
    console.log('Processing finished:', update.data);
  }
};
```

### cURL

```bash
# Process text
curl -X POST http://localhost:8001/neural/process \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Your text here",
    "mode": "analyze"
  }'

# Query pathways
curl -X POST http://localhost:8001/neural/pathways/query \
  -H "Content-Type: application/json" \
  -d '{
    "min_strength": 0.7,
    "max_results": 20
  }'

# Get concept
curl http://localhost:8001/neural/concepts/concept_xyz789
```

## Best Practices

1. **Rate Limiting**: Implement exponential backoff for retries
2. **Error Handling**: Always check response status codes
3. **Payload Size**: Keep text under 1MB for optimal performance
4. **Batch Processing**: Use analyze endpoint for multiple texts
5. **WebSocket**: Use for real-time updates, REST for queries
6. **Caching**: Cache taxonomy and frequently accessed pathways
7. **Monitoring**: Track processing_time_ms for performance

## Changelog

### v1.0.0 (2025-09-29)
- Initial API release
- Neural processing endpoints
- Pathway query system
- Real-time WebSocket events
- Rate limiting implementation

---

**API Version**: 1.0.0
**Last Updated**: 2025-09-29
**Interactive Docs**: http://localhost:8001/docs
---

## Firecrawl Documentation Crawler

### POST /api/firecrawl/crawl/site

Crawl an entire documentation site with depth limits and content filtering.

**Request Body**:
```json
{
  "url": "https://docs.python.org/3/",
  "max_depth": 2,
  "max_pages": 100,
  "include_tags": ["article", "main"],
  "exclude_tags": ["nav", "footer"],
  "exclude_paths": ["/blog/*", "/changelog/*"],
  "extract_links": true,
  "create_relationships": true
}
```

**Parameters**:
- `url` (string, required): Base URL to crawl
- `max_depth` (integer, optional): Maximum crawl depth (1-5, default: 3)
- `max_pages` (integer, optional): Maximum pages to crawl (1-500, default: 100)
- `include_tags` (array, optional): HTML tags to include in extraction
- `exclude_tags` (array, optional): HTML tags to exclude from extraction
- `exclude_paths` (array, optional): URL path patterns to exclude (glob patterns)
- `extract_links` (boolean, optional): Extract links for knowledge graph (default: true)
- `create_relationships` (boolean, optional): Create Neo4j relationships (default: true)

**Response** (202 Accepted):
```json
{
  "job_id": "crawl_abc123xyz",
  "status": "started",
  "url": "https://docs.python.org/3/",
  "estimated_pages": 85,
  "message": "Crawl job started. Poll /status/{job_id} for progress."
}
```

**Features**:
- Depth-limited traversal to prevent infinite crawls
- Tag-based content filtering (extract documentation, skip navigation)
- Path exclusion patterns (skip blogs, changelogs, etc.)
- Async job processing with status polling
- Neo4j knowledge graph integration
- Quality-based content filtering

**Use Cases**:
- Index entire API documentation sites
- Build searchable knowledge bases from technical docs
- Extract tutorial content with code examples
- Map documentation hierarchies

**See**: [Complete Firecrawl API Documentation](./firecrawl-documentation-crawler.md)

---

### POST /api/firecrawl/crawl/url

Scrape a single URL and ingest into Synapse.

**Request Body**:
```json
{
  "url": "https://docs.example.com/api/auth",
  "include_tags": ["article", "code"],
  "exclude_tags": ["nav", "footer"],
  "extract_links": true,
  "create_relationships": true
}
```

**Parameters**:
- `url` (string, required): URL to scrape
- `include_tags` (array, optional): HTML tags to include
- `exclude_tags` (array, optional): HTML tags to exclude
- `extract_links` (boolean, optional): Extract links (default: true)
- `create_relationships` (boolean, optional): Create relationships (default: true)
- `wait_for` (integer, optional): Page load wait time in ms (0-5000)

**Response** (200 OK):
```json
{
  "document_id": "doc_xyz789",
  "url": "https://docs.example.com/api/auth",
  "title": "API Authentication Guide",
  "content_length": 5432,
  "links_extracted": 12,
  "relationships_created": 8,
  "quality_score": 0.92,
  "metadata": {
    "title": "API Authentication Guide",
    "description": "Learn how to authenticate with our API",
    "language": "en",
    "status_code": 200
  }
}
```

**Use Cases**:
- Scrape specific API documentation pages
- Extract code examples and tutorials
- Add single documentation pages to knowledge base
- Quick content extraction for testing

---

### GET /api/firecrawl/crawl/status/{job_id}

Get crawl job status and progress.

**Path Parameters**:
- `job_id` (string, required): Job ID returned from /crawl/site

**Response** (200 OK - In Progress):
```json
{
  "job_id": "crawl_abc123xyz",
  "status": "running",
  "progress": 0.45,
  "current": 45,
  "total": 100,
  "started_at": "2025-10-04T10:30:00Z",
  "elapsed_seconds": 125,
  "estimated_completion": "2025-10-04T10:35:00Z"
}
```

**Response** (200 OK - Completed):
```json
{
  "job_id": "crawl_abc123xyz",
  "status": "completed",
  "progress": 1.0,
  "current": 85,
  "total": 85,
  "started_at": "2025-10-04T10:30:00Z",
  "completed_at": "2025-10-04T10:35:30Z",
  "elapsed_seconds": 330,
  "documents_created": 85,
  "relationships_created": 234,
  "total_content_size": 1234567,
  "average_quality_score": 0.87,
  "summary": {
    "successful": 85,
    "failed": 0,
    "skipped": 3,
    "duplicate": 2
  }
}
```

**Status Values**:
- `started`: Job initialized
- `running`: Actively crawling pages
- `completed`: Successfully finished
- `failed`: Error occurred during crawl

---

## Firecrawl Usage Examples

### Python Example: Crawl Documentation Site

```python
import httpx
import time

# Start crawl
response = httpx.post(
    "http://localhost:8001/api/firecrawl/crawl/site",
    json={
        "url": "https://docs.python.org/3/library/",
        "max_depth": 2,
        "max_pages": 100,
        "include_tags": ["article", "section"],
        "exclude_tags": ["nav", "footer", "aside"],
        "exclude_paths": ["/download.html", "/bugs.html"]
    }
)

job = response.json()
job_id = job['job_id']

# Poll for completion
while True:
    status = httpx.get(
        f"http://localhost:8001/api/firecrawl/crawl/status/{job_id}"
    ).json()

    print(f"Progress: {status['current']}/{status['total']} "
          f"({status['progress']*100:.1f}%)")

    if status['status'] in ['completed', 'failed']:
        break

    time.sleep(5)

print(f"Documents created: {status['documents_created']}")
```

### JavaScript Example: Scrape API Page

```javascript
// Scrape single page
const response = await fetch('http://localhost:8001/api/firecrawl/crawl/url', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://fastapi.tiangolo.com/tutorial/first-steps/',
    include_tags: ['article', 'code'],
    extract_links: true
  })
});

const result = await response.json();
console.log(`Document created: ${result.document_id}`);
console.log(`Quality score: ${result.quality_score}`);
```

### cURL Example: Monitor Crawl

```bash
# Start crawl
JOB_ID=$(curl -X POST http://localhost:8001/api/firecrawl/crawl/site \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://docs.example.com",
    "max_pages": 50
  }' | jq -r '.job_id')

# Check status
curl http://localhost:8001/api/firecrawl/crawl/status/$JOB_ID | jq .
```

**Complete Examples**: See [examples/firecrawl_usage.py](../../examples/firecrawl_usage.py)

**Full Documentation**: [Firecrawl API Documentation](./firecrawl-documentation-crawler.md)

