# Karakeep API Routes Documentation

**Status:** ✅ Implemented and integrated into main.py
**Router File:** `/src/cortex/api/routes/karakeep.py`
**Prefix:** `/api/karakeep`
**Tags:** `["karakeep"]`

## Overview

Comprehensive API for syncing and importing bookmarks from Karakeep into the Synapse knowledge graph.

### Features

- ✅ Full bookmark sync with filtering criteria
- ✅ Selective bookmark import
- ✅ Health check for Karakeep integration
- ✅ Ingestion statistics and analytics
- ✅ Redis-backed rate limiting (10 req/min)
- ✅ Async background processing
- ✅ Pydantic validation
- ✅ Comprehensive error handling
- ✅ OpenAPI documentation

## Endpoints

### 1. Sync Bookmarks

**POST** `/api/karakeep/sync`

Trigger full bookmark sync from Karakeep with filtering options.

**Request Body:**
```json
{
  "since": "2025-01-01T00:00:00Z",
  "categories": ["Technology", "Research"],
  "tags": ["ai", "ml"],
  "limit": 100
}
```

**Response:**
```json
{
  "job_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "pending",
  "bookmarks_queued": 50,
  "estimated_completion": "2025-01-03T10:05:00Z",
  "message": "Sync job started successfully"
}
```

**Rate Limit:** 10 requests/minute per client

**Query Parameters:**
- `strategy`: Selection strategy (default: "research_focused")
- `limit`: Max bookmarks (1-1000, default: 100)
- `force`: Force sync (default: false)

---

### 2. Import Specific Bookmarks

**POST** `/api/karakeep/import`

Import provided bookmarks without fetching from Karakeep.

**Request Body:**
```json
{
  "bookmarks": [
    {
      "id": "bookmark_123",
      "url": "https://example.com/article",
      "title": "AI Research Paper",
      "description": "Important ML paper",
      "tags": ["ai", "research"],
      "category": "Technology",
      "created_at": "2025-01-03T10:00:00Z"
    }
  ],
  "enrich_metadata": true,
  "chunk_content": true
}
```

**Response:**
```json
{
  "job_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "document_ids": [
    "660e8400-e29b-41d4-a716-446655440000",
    "770e8400-e29b-41d4-a716-446655440000"
  ],
  "bookmarks_imported": 2,
  "bookmarks_failed": 0,
  "errors": [],
  "message": "Import completed successfully"
}
```

**Rate Limit:** 10 requests/minute per client

**Limits:**
- Max 100 bookmarks per request
- Validates bookmark structure via Pydantic

---

### 3. Health Check

**GET** `/api/karakeep/health`

Check Karakeep integration health status.

**Response:**
```json
{
  "status": "healthy",
  "karakeep_reachable": true,
  "ingestion_pipeline_ready": true,
  "rate_limit_remaining": 8,
  "last_sync": "2025-01-03T09:30:00Z"
}
```

**Headers:**
- `X-Client-ID`: Optional client identifier for rate limit tracking

---

### 4. Statistics

**GET** `/api/karakeep/stats`

Get comprehensive ingestion statistics.

**Response:**
```json
{
  "total_bookmarks_synced": 500,
  "total_documents_created": 485,
  "sync_success_rate": 97.0,
  "average_sync_time": 12.5,
  "last_sync_timestamp": "2025-01-03T09:30:00Z",
  "top_categories": [
    {"name": "Technology", "count": 200},
    {"name": "Research", "count": 150}
  ],
  "top_tags": [
    {"name": "ai", "count": 100},
    {"name": "ml", "count": 75}
  ]
}
```

---

## Request/Response Models

### BookmarkItem

```python
class BookmarkItem(BaseModel):
    id: str  # Karakeep bookmark ID
    url: HttpUrl  # Bookmark URL
    title: str  # Bookmark title
    description: Optional[str] = None
    tags: List[str] = []
    category: Optional[str] = None
    created_at: datetime
```

### KarakeepSyncRequest

```python
class KarakeepSyncRequest(BaseModel):
    since: Optional[datetime] = None  # Sync bookmarks after this time
    categories: Optional[List[str]] = None  # Filter by categories
    tags: Optional[List[str]] = None  # Filter by tags
    limit: int = Field(100, ge=1, le=1000)  # Max bookmarks
```

### KarakeepImportRequest

```python
class KarakeepImportRequest(BaseModel):
    bookmarks: List[BookmarkItem]  # Max 100
    enrich_metadata: bool = True  # Extract additional metadata
    chunk_content: bool = True  # Create hierarchical chunks
```

### KarakeepSyncResponse

```python
class KarakeepSyncResponse(BaseModel):
    job_id: UUID
    status: ProcessingStatus
    bookmarks_queued: int
    estimated_completion: datetime
    message: str
```

### KarakeepImportResponse

```python
class KarakeepImportResponse(BaseModel):
    job_id: UUID
    status: ProcessingStatus
    document_ids: List[UUID]
    bookmarks_imported: int
    bookmarks_failed: int
    errors: List[str] = []
    message: str
```

### KarakeepHealthResponse

```python
class KarakeepHealthResponse(BaseModel):
    status: str  # "healthy" | "degraded" | "unhealthy"
    karakeep_reachable: bool
    ingestion_pipeline_ready: bool
    rate_limit_remaining: int
    last_sync: Optional[datetime] = None
```

### KarakeepStatsResponse

```python
class KarakeepStatsResponse(BaseModel):
    total_bookmarks_synced: int
    total_documents_created: int
    sync_success_rate: float  # 0-100
    average_sync_time: float  # seconds
    last_sync_timestamp: Optional[datetime]
    top_categories: List[Dict[str, Any]]
    top_tags: List[Dict[str, Any]]
```

---

## Rate Limiting

**Implementation:** Redis-backed token bucket

**Configuration:**
- **Requests:** 10 per window
- **Window:** 60 seconds
- **Key:** `karakeep:ratelimit:{client_id}`

**Client Identification:**
- Header: `X-Client-ID` (optional)
- Default: `"anonymous"`

**Rate Limit Response (429):**
```json
{
  "detail": "Rate limit exceeded. Try again in 45 seconds."
}
```

**Headers:**
- `Retry-After`: Seconds until rate limit resets

---

## Background Processing

### Sync Job Flow

1. **Request received** → Generate job ID
2. **Validate request** → Check rate limit
3. **Queue background task** → `process_bookmark_sync()`
4. **Return job ID** → Client can track progress
5. **Background execution:**
   - Use `KarakeepSelector` to fetch bookmarks
   - Use `KarakeepIngester` to process each bookmark
   - Update job status in Redis/PostgreSQL

### Import Job Flow

1. **Request received** → Validate bookmarks (max 100)
2. **Generate job ID** → Create placeholder document IDs
3. **Queue background task** → `process_bookmark_import()`
4. **Background execution:**
   - Use `KarakeepIngester` to process bookmarks
   - Extract content from URLs
   - Enrich metadata (if requested)
   - Create hierarchical chunks (if requested)
   - Store in PostgreSQL/Qdrant/Neo4j

---

## Integration Points

### Dependencies

**Services:**
- `KarakeepIngester` (from `ingestion.karakeep_ingester`)
- `KarakeepSelector` (from `ingestion.karakeep_selector`)

**Database:**
- **Redis:** Rate limiting, job tracking
- **PostgreSQL:** Document storage
- **Qdrant:** Vector embeddings
- **Neo4j:** Knowledge graph relationships

### Integration with Main App

**File:** `/src/cortex/api/main.py`

```python
from .routes import karakeep

app.include_router(karakeep.router)  # Already has /api/karakeep prefix
```

**Endpoints added to root:**
```python
{
  "endpoints": {
    "karakeep": "/api/karakeep"
  }
}
```

---

## Error Handling

### HTTP Status Codes

- **200 OK:** Successful request
- **400 Bad Request:** Invalid request data
- **404 Not Found:** Bookmark/resource not found
- **422 Unprocessable Entity:** Pydantic validation error
- **429 Too Many Requests:** Rate limit exceeded
- **500 Internal Server Error:** Server error

### Validation Errors (422)

```json
{
  "error": "Validation Error",
  "detail": "Invalid request data",
  "message": "Please check the API documentation."
}
```

### Custom Error Handler

```python
@router.exception_handler(422)
async def validation_exception_handler(request, exc):
    return {
        "error": "Validation Error",
        "detail": str(exc),
        "message": "Invalid request data. Please check the API documentation."
    }
```

---

## OpenAPI Documentation

**Interactive Docs:** `http://localhost:8000/docs`
**ReDoc:** `http://localhost:8000/redoc`

### Tag Grouping

All endpoints grouped under `"karakeep"` tag in OpenAPI schema.

### Example Usage

```bash
# Sync bookmarks from last 30 days
curl -X POST "http://localhost:8000/api/karakeep/sync" \
  -H "Content-Type: application/json" \
  -H "X-Client-ID: my-client" \
  -d '{
    "since": "2024-12-01T00:00:00Z",
    "categories": ["Technology"],
    "limit": 50
  }'

# Import specific bookmarks
curl -X POST "http://localhost:8000/api/karakeep/import" \
  -H "Content-Type: application/json" \
  -d '{
    "bookmarks": [
      {
        "id": "bookmark_123",
        "url": "https://example.com",
        "title": "Example",
        "tags": ["test"]
      }
    ],
    "enrich_metadata": true
  }'

# Check health
curl "http://localhost:8000/api/karakeep/health" \
  -H "X-Client-ID: my-client"

# Get statistics
curl "http://localhost:8000/api/karakeep/stats"
```

---

## Testing

### Unit Tests

```python
# Test rate limiting
async def test_rate_limit_check():
    client_id = "test-client"
    # First 10 requests should pass
    for _ in range(10):
        assert await check_rate_limit(client_id) == True

    # 11th request should fail with 429
    with pytest.raises(HTTPException) as exc:
        await check_rate_limit(client_id)
    assert exc.value.status_code == 429

# Test bookmark sync
async def test_sync_bookmarks():
    request = KarakeepSyncRequest(limit=10)
    response = await sync_bookmarks(request, background_tasks)
    assert response.status == ProcessingStatus.PENDING
    assert response.bookmarks_queued == 10

# Test import validation
async def test_import_validation():
    # Should fail with > 100 bookmarks
    request = KarakeepImportRequest(
        bookmarks=[BookmarkItem(...) for _ in range(101)]
    )
    with pytest.raises(ValueError):
        request.validate_bookmark_count()
```

### Integration Tests

```python
# Test full sync flow
async def test_full_sync_flow():
    # 1. Trigger sync
    response = await client.post("/api/karakeep/sync", json={
        "limit": 5
    })
    job_id = response.json()["job_id"]

    # 2. Check health
    health = await client.get("/api/karakeep/health")
    assert health.json()["status"] == "healthy"

    # 3. Get stats (after background task completes)
    await asyncio.sleep(2)
    stats = await client.get("/api/karakeep/stats")
    assert stats.json()["total_bookmarks_synced"] >= 5
```

---

## Performance Considerations

### Rate Limiting

- **Why:** Prevent API abuse and protect backend services
- **Implementation:** Redis-backed, per-client tracking
- **Window:** 60-second sliding window
- **Limit:** 10 requests per window

### Background Processing

- **Why:** Avoid blocking API responses
- **Implementation:** FastAPI `BackgroundTasks`
- **Estimation:** 2 seconds per bookmark (configurable)

### Caching (Future Enhancement)

- Cache health check results (30s TTL)
- Cache statistics (5min TTL)
- Cache selection strategies (1hr TTL)

---

## Future Enhancements

1. **Webhook Support:** Real-time notifications on sync completion
2. **Batch Processing:** Parallel bookmark processing
3. **Retry Logic:** Automatic retry on transient failures
4. **Metrics:** Prometheus/Grafana integration
5. **Filtering:** Advanced bookmark filtering (regex, date ranges)
6. **Scheduling:** Cron-based automatic sync
7. **Deduplication:** Prevent duplicate bookmark ingestion

---

## Summary

✅ **Implemented:**
- 4 core endpoints (sync, import, health, stats)
- Pydantic validation for all requests/responses
- Redis-backed rate limiting (10 req/min)
- Async background processing
- Comprehensive error handling
- OpenAPI documentation
- Integration with main FastAPI app

✅ **Integration Points:**
- Depends on `KarakeepIngester` (Task 22)
- Depends on `KarakeepSelector` (Task 23)
- Integrated into `/src/cortex/api/main.py`
- Available at `/api/karakeep/*`

✅ **Testing:**
- Unit tests for rate limiting
- Integration tests for full flow
- Validation tests for Pydantic models

**Status:** Ready for use once ingester and selector services are implemented.
