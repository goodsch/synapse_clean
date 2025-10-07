# Karakeep API Reference

Complete reference for Synapse's Karakeep integration API endpoints.

## Base URL

```
http://localhost:8000/api/karakeep
```

## Authentication

All endpoints require Karakeep to be configured with valid credentials in environment variables. No additional authentication required for internal API calls.

---

## Health & Configuration

### Check Health Status

Get Karakeep connection status and server information.

**Endpoint:** `GET /health`

**Response:** `200 OK`

```json
{
  "connected": true,
  "authenticated": true,
  "server_version": "1.0.0",
  "total_bookmarks": 1247,
  "error": null
}
```

**Error Response:** `200 OK` (with error details)

```json
{
  "connected": false,
  "authenticated": false,
  "error": "Authentication failed. Please check your API key format..."
}
```

### Get Configuration

Get current Karakeep configuration (without sensitive data).

**Endpoint:** `GET /config`

**Response:** `200 OK`

```json
{
  "api_url": "http://karakeep:3000/api/v1",
  "configured": true,
  "sync_enabled": true,
  "sync_interval_seconds": 3600,
  "default_criteria": "favourited_only"
}
```

### Set Configuration

Test and validate Karakeep configuration.

**Endpoint:** `POST /config`

**Request Body:**

```json
{
  "api_url": "http://karakeep:3000/api/v1",
  "api_key": "ak2_xxxxx_yyyyyy"
}
```

**Response:** `200 OK`

```json
{
  "success": true,
  "message": "Configuration tested successfully!",
  "config": {
    "api_url": "http://karakeep:3000/api/v1",
    "configured": true
  }
}
```

**Error Response:** `400 Bad Request`

```json
{
  "detail": "Configuration test failed: Cannot connect to server"
}
```

---

## Bookmark Management

### List Bookmarks

Get bookmarks with filtering and search options.

**Endpoint:** `GET /bookmarks`

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | integer | 50 | Number of bookmarks (1-500) |
| `archived` | boolean | null | Filter by archived status |
| `favourited` | boolean | null | Filter by favorited status |
| `search` | string | null | Search query |
| `tags` | string | null | Comma-separated tag names |
| `include_content` | boolean | true | Include full content |

**Examples:**

```bash
# Get recent bookmarks
GET /bookmarks?limit=20

# Get favorited bookmarks
GET /bookmarks?favourited=true

# Search bookmarks
GET /bookmarks?search=machine%20learning

# Filter by tags
GET /bookmarks?tags=research,ai

# Combine filters
GET /bookmarks?favourited=true&tags=python&limit=10
```

**Response:** `200 OK`

```json
{
  "bookmarks": [
    {
      "id": "bookmark-123",
      "title": "Machine Learning Tutorial",
      "created_at": "2025-01-01T10:00:00Z",
      "favourited": true,
      "archived": false,
      "tags": [
        {"name": "machine-learning", "attachedBy": "human"},
        {"name": "tutorial", "attachedBy": "ai"}
      ],
      "summary": "Comprehensive guide to ML fundamentals",
      "content": {
        "type": "link",
        "url": "https://example.com/ml-tutorial",
        "htmlContent": "..."
      }
    }
  ],
  "count": 1,
  "filters": {
    "archived": null,
    "favourited": true,
    "search": null,
    "tags": null
  }
}
```

### Get Bookmark Details

Get detailed information about a specific bookmark.

**Endpoint:** `GET /bookmarks/{bookmark_id}`

**Response:** `200 OK`

```json
{
  "id": "bookmark-123",
  "created_at": "2025-01-01T10:00:00Z",
  "modified_at": "2025-01-02T15:30:00Z",
  "title": "Machine Learning Tutorial",
  "archived": false,
  "favourited": true,
  "tagging_status": "complete",
  "summarization_status": "complete",
  "note": "Great resource for beginners",
  "summary": "Comprehensive guide covering ML fundamentals...",
  "tags": [...],
  "content": {...},
  "assets": [...]
}
```

**Error Response:** `404 Not Found`

```json
{
  "detail": "Bookmark not found"
}
```

### Get Tags

Get all available tags.

**Endpoint:** `GET /tags`

**Response:** `200 OK`

```json
{
  "tags": [
    {
      "id": "tag-1",
      "name": "machine-learning",
      "count": 42
    },
    {
      "id": "tag-2",
      "name": "python",
      "count": 89
    }
  ],
  "count": 2
}
```

### Get Lists

Get all bookmark lists.

**Endpoint:** `GET /lists`

**Response:** `200 OK`

```json
{
  "lists": [
    {
      "id": "list-1",
      "name": "Reading List",
      "icon": "📚",
      "bookmarkCount": 15
    },
    {
      "id": "list-2",
      "name": "Research Papers",
      "icon": "🔬",
      "bookmarkCount": 8
    }
  ],
  "count": 2
}
```

### Get Bookmarks in List

Get bookmarks from a specific list.

**Endpoint:** `GET /lists/{list_id}/bookmarks`

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `limit` | integer | 50 | Number of bookmarks (1-500) |

**Response:** `200 OK`

```json
{
  "bookmarks": [...],
  "count": 15,
  "list_id": "list-1"
}
```

---

## Bookmark Selection

### List Selection Strategies

Get available bookmark selection strategies.

**Endpoint:** `GET /selection/strategies`

**Response:** `200 OK`

```json
{
  "strategies": [
    {
      "name": "research_focused",
      "display_name": "Research Focused",
      "description": "Prioritizes bookmarks tagged for research, learning, and reference"
    },
    {
      "name": "recent_favorites",
      "display_name": "Recent Favorites",
      "description": "Selects recently favorited bookmarks with good content quality"
    },
    {
      "name": "learning_materials",
      "display_name": "Learning Materials",
      "description": "Focuses on educational content like tutorials, guides, and documentation"
    },
    {
      "name": "high_quality",
      "display_name": "High Quality",
      "description": "Selects bookmarks with high content quality scores and engagement"
    },
    {
      "name": "ai_tagged",
      "display_name": "Ai Tagged",
      "description": "Prioritizes bookmarks with AI-generated tags and summaries"
    },
    {
      "name": "comprehensive",
      "display_name": "Comprehensive",
      "description": "Broad selection including various content types and topics"
    }
  ],
  "default": "research_focused"
}
```

### Select Bookmarks for Ingestion

Select bookmarks based on strategy or custom criteria.

**Endpoint:** `POST /bookmarks/select`

**Request Body:**

```json
{
  "strategy": "research_focused",
  "limit": 50
}
```

**Or with custom criteria:**

```json
{
  "custom_criteria": {
    "tags": ["machine-learning", "python"],
    "min_content_length": 1000,
    "favourited_only": true,
    "quality_threshold": 0.7,
    "ai_summary_required": true
  },
  "limit": 100
}
```

**Response:** `200 OK`

```json
{
  "selected_bookmarks": [
    {
      "id": "bookmark-123",
      "title": "ML Tutorial",
      "url": "https://example.com/ml",
      "content_length": 2500,
      "quality_score": 0.8,
      "tags": ["machine-learning", "tutorial"],
      "summary": "..."
    }
  ],
  "count": 15,
  "total_available": 42,
  "selection_strategy": "research_focused",
  "criteria_used": {
    "tags": ["research", "learning"],
    "min_content_length": 800,
    "quality_threshold": 0.6
  },
  "quality_stats": {
    "avg_score": 0.75,
    "min_score": 0.6,
    "max_score": 0.9
  }
}
```

### Get Unprocessed Bookmarks

Get bookmarks that haven't been processed yet.

**Endpoint:** `GET /bookmarks/unprocessed`

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `since` | string | null | ISO datetime to get bookmarks since |
| `limit` | integer | 50 | Number of bookmarks (1-500) |

**Example:**

```bash
GET /bookmarks/unprocessed?since=2025-01-01T00:00:00Z&limit=100
```

**Response:** `200 OK`

```json
{
  "unprocessed_bookmarks": [...],
  "count": 23,
  "since": "2025-01-01T00:00:00Z"
}
```

---

## Ingestion

### Ingest Selected Bookmarks

Queue selected bookmarks for ingestion into knowledge graph.

**Endpoint:** `POST /bookmarks/ingest`

**Request Body:**

```json
{
  "bookmark_ids": [
    "bookmark-123",
    "bookmark-456",
    "bookmark-789"
  ],
  "priority": "high"
}
```

**Priority Options:** `low`, `normal`, `high`, `urgent`

**Response:** `200 OK`

```json
{
  "message": "Queued 3 bookmarks for ingestion",
  "results": [
    {
      "bookmark_id": "bookmark-123",
      "status": "queued",
      "queue_item_id": "queue-item-1",
      "title": "ML Tutorial"
    },
    {
      "bookmark_id": "bookmark-456",
      "status": "queued",
      "queue_item_id": "queue-item-2",
      "title": "Python Guide"
    },
    {
      "bookmark_id": "bookmark-789",
      "status": "error",
      "error": "Bookmark not found"
    }
  ],
  "summary": {
    "total_requested": 3,
    "successfully_queued": 2,
    "errors": 1
  }
}
```

---

## Synchronization

### Manual Sync

Manually trigger Karakeep bookmark synchronization.

**Endpoint:** `POST /sync`

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `strategy` | string | research_focused | Selection strategy |
| `limit` | integer | 100 | Max bookmarks to sync (1-1000) |
| `force` | boolean | false | Force sync even if disabled |

**Example:**

```bash
POST /sync?strategy=high_quality&limit=50
```

**Response:** `200 OK`

```json
{
  "message": "Karakeep sync started",
  "strategy": "high_quality",
  "limit": 50,
  "background_task": true
}
```

### Get Sync Status

Get status of synchronization operations.

**Endpoint:** `GET /sync/status`

**Response:** `200 OK`

```json
{
  "sync_enabled": true,
  "sync_interval": 3600,
  "last_sync": "2025-01-03T10:00:00Z",
  "next_sync": "2025-01-03T11:00:00Z",
  "sync_in_progress": false
}
```

---

## Analytics

### Get Bookmark Analytics

Get analytics about Karakeep bookmarks.

**Endpoint:** `GET /analytics/bookmarks`

**Response:** `200 OK`

```json
{
  "total_bookmarks": 500,
  "favourited": 125,
  "archived": 50,
  "content_types": {
    "link": 400,
    "text": 75,
    "asset": 25
  },
  "top_tags": [
    {"name": "machine-learning", "count": 45},
    {"name": "python", "count": 38},
    {"name": "research", "count": 32}
  ],
  "analysis_scope": "Last 500 bookmarks"
}
```

---

## Error Responses

### 400 Bad Request

Invalid request parameters or configuration.

```json
{
  "detail": "Invalid strategy: unknown_strategy"
}
```

### 404 Not Found

Resource not found.

```json
{
  "detail": "Bookmark not found"
}
```

### 500 Internal Server Error

Server error or Karakeep API failure.

```json
{
  "detail": "Failed to fetch bookmarks: Connection timeout"
}
```

### 503 Service Unavailable

Karakeep not configured.

```json
{
  "detail": "Karakeep not configured. Set KARAKEEP_API_URL and KARAKEEP_API_KEY environment variables."
}
```

---

## Rate Limiting

- **No built-in rate limiting** in Synapse API
- Respects Karakeep server rate limits
- Recommended: Max 100 requests/minute
- Large batch operations run in background

## Pagination

Bookmark listing uses cursor-based pagination:

1. Initial request returns `nextCursor`
2. Use cursor in subsequent requests
3. `null` cursor indicates end of results

```bash
# First page
GET /bookmarks?limit=50

# Next page (use cursor from response)
GET /bookmarks?limit=50&cursor=eyJpZCI6ImJvb2ttYXJrLTEyMyJ9
```

## Best Practices

1. **Health Check First**: Always check `/health` before operations
2. **Reasonable Limits**: Use 50-100 limit for interactive queries
3. **Background Tasks**: Use `/sync` for large operations
4. **Error Handling**: Check response status and error details
5. **Quality Filtering**: Use selection strategies for better results
6. **Metadata Preservation**: Keep bookmark tags and notes
7. **Priority Queuing**: Use appropriate priority levels
