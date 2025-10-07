# Karakeep API Quick Reference

**Base URL:** `http://localhost:8000/api/karakeep`
**Rate Limit:** 10 requests/minute per client

## Endpoints

### 1. Sync Bookmarks
```
POST /sync
```

**Request:**
```json
{
  "since": "2024-12-01T00:00:00Z",
  "categories": ["Technology"],
  "tags": ["ai", "ml"],
  "limit": 100
}
```

**Response:**
```json
{
  "job_id": "uuid",
  "status": "pending",
  "bookmarks_queued": 50,
  "estimated_completion": "2025-01-03T10:05:00Z"
}
```

---

### 2. Import Bookmarks
```
POST /import
```

**Request:**
```json
{
  "bookmarks": [
    {
      "id": "bookmark_123",
      "url": "https://example.com",
      "title": "Example",
      "tags": ["test"]
    }
  ],
  "enrich_metadata": true,
  "chunk_content": true
}
```

**Response:**
```json
{
  "job_id": "uuid",
  "status": "completed",
  "document_ids": ["uuid1", "uuid2"],
  "bookmarks_imported": 2,
  "bookmarks_failed": 0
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
  "karakeep_reachable": true,
  "ingestion_pipeline_ready": true,
  "rate_limit_remaining": 8,
  "last_sync": "2025-01-03T09:30:00Z"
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
  "total_bookmarks_synced": 500,
  "total_documents_created": 485,
  "sync_success_rate": 97.0,
  "average_sync_time": 12.5,
  "top_categories": [{"name": "Technology", "count": 200}],
  "top_tags": [{"name": "ai", "count": 100}]
}
```

---

## cURL Examples

### Sync
```bash
curl -X POST "http://localhost:8000/api/karakeep/sync" \
  -H "Content-Type: application/json" \
  -H "X-Client-ID: my-client" \
  -d '{"limit": 50, "tags": ["ai"]}'
```

### Import
```bash
curl -X POST "http://localhost:8000/api/karakeep/import" \
  -H "Content-Type: application/json" \
  -d '{
    "bookmarks": [
      {
        "id": "123",
        "url": "https://example.com",
        "title": "Example",
        "tags": ["test"],
        "created_at": "2025-01-03T10:00:00Z"
      }
    ]
  }'
```

### Health
```bash
curl "http://localhost:8000/api/karakeep/health" \
  -H "X-Client-ID: my-client"
```

### Stats
```bash
curl "http://localhost:8000/api/karakeep/stats"
```

---

## Rate Limiting

- **Limit:** 10 requests per minute
- **Tracking:** Per `X-Client-ID` header (default: "anonymous")
- **Backend:** Redis token bucket
- **Response (429):** `{"detail": "Rate limit exceeded. Try again in 45 seconds."}`
- **Header:** `Retry-After: 45`

---

## Error Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Invalid request data |
| 404 | Resource not found |
| 422 | Validation error |
| 429 | Rate limit exceeded |
| 500 | Server error |

---

## Documentation

- **Interactive Docs:** http://localhost:8000/docs
- **Full Spec:** `/docs/api/karakeep-api-routes.md`
- **Implementation:** `/docs/api/karakeep-implementation-summary.md`
