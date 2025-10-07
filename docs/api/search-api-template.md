# Search API Documentation (TEMPLATE)

**Status**: 🚧 Template - Awaiting Implementation
**Version**: 1.0.0
**Last Updated**: 2025-09-30

---

**⚠️ DOCUMENTATION TEMPLATE NOTICE**
This is a documentation template prepared in advance of SYNAP-57 implementation.
All content below represents the **expected API structure** based on Synapse architecture patterns.
**Update this file with actual implementation details once search is built.**

---

## Overview

The Search API provides multiple search methods across all documents in the Synapse knowledge base:

- **Full-Text Search**: PostgreSQL-based keyword search
- **Semantic Search**: Vector similarity using Qdrant embeddings
- **Graph Search**: Neo4j-based concept and relationship search
- **Hybrid Search**: Combined weighted results from all search types
- **Autocomplete**: Real-time query suggestions

## Base URL

```
Production: https://api.synapse.ai/v1
Development: http://localhost:8080/api
```

## Authentication

All search endpoints require authentication:

```bash
# API Key (Header)
Authorization: Bearer YOUR_API_KEY

# Session Cookie
Cookie: session_id=YOUR_SESSION_ID
```

## Rate Limits

- **Free Tier**: 100 searches/hour
- **Pro Tier**: 1,000 searches/hour
- **Enterprise**: Unlimited

Rate limit headers:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1609459200
```

---

## Endpoints

### 1. Full-Text Search

Search documents using PostgreSQL full-text search.

**Endpoint**: `POST /api/search/text`

**Request**:
```json
{
  "query": "machine learning neural networks",
  "filters": {
    "document_types": ["pdf", "epub"],
    "date_range": {
      "start": "2024-01-01",
      "end": "2024-12-31"
    },
    "min_score": 0.5
  },
  "options": {
    "limit": 10,
    "offset": 0,
    "highlight": true,
    "include_metadata": true
  }
}
```

**Response**:
```json
{
  "query": "machine learning neural networks",
  "search_type": "full_text",
  "total_results": 47,
  "results": [
    {
      "document_id": "doc_abc123",
      "title": "Introduction to Neural Networks",
      "score": 0.89,
      "snippet": "...machine learning uses <em>neural networks</em> to...",
      "document_type": "pdf",
      "author": "John Doe",
      "created_at": "2024-03-15T10:30:00Z",
      "metadata": {
        "page_count": 45,
        "file_size": 2048576,
        "language": "en"
      }
    }
  ],
  "facets": {
    "document_types": {
      "pdf": 25,
      "epub": 15,
      "txt": 7
    },
    "years": {
      "2024": 30,
      "2023": 17
    }
  },
  "query_time_ms": 45,
  "retrieved_at": "2024-03-20T14:25:30Z"
}
```

**cURL Example**:
```bash
curl -X POST http://localhost:8080/api/search/text \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -d '{
    "query": "machine learning",
    "options": {"limit": 10}
  }'
```

**JavaScript Example**:
```javascript
const response = await fetch('/api/search/text', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  },
  body: JSON.stringify({
    query: 'machine learning',
    options: { limit: 10 }
  })
});

const results = await response.json();
```

**Python Example**:
```python
import requests

response = requests.post(
    'http://localhost:8080/api/search/text',
    headers={'Authorization': f'Bearer {api_key}'},
    json={
        'query': 'machine learning',
        'options': {'limit': 10}
    }
)

results = response.json()
```

**Response Codes**:
- `200 OK` - Search successful
- `400 Bad Request` - Invalid query parameters
- `401 Unauthorized` - Missing or invalid authentication
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

---

### 2. Semantic Search

Search using vector embeddings for semantic similarity.

**Endpoint**: `POST /api/search/semantic`

**Request**:
```json
{
  "query": "explain quantum computing concepts",
  "filters": {
    "min_similarity": 0.75,
    "document_types": ["pdf", "epub"]
  },
  "options": {
    "limit": 10,
    "include_embeddings": false
  }
}
```

**Response**:
```json
{
  "query": "explain quantum computing concepts",
  "search_type": "semantic",
  "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
  "total_results": 23,
  "results": [
    {
      "document_id": "doc_xyz789",
      "title": "Quantum Mechanics Fundamentals",
      "similarity_score": 0.92,
      "snippet": "Quantum computing leverages principles of quantum mechanics...",
      "concepts": ["quantum mechanics", "superposition", "entanglement"],
      "related_documents": [
        {"id": "doc_abc456", "similarity": 0.85}
      ]
    }
  ],
  "query_time_ms": 87,
  "retrieved_at": "2024-03-20T14:30:00Z"
}
```

**Performance Characteristics**:
- Average query time: ~80ms
- Handles up to 1M document embeddings
- Uses HNSW index for fast retrieval
- Supports batch queries (up to 100 queries)

---

### 3. Hybrid Search

Combined search using multiple methods with weighted ranking.

**Endpoint**: `POST /api/search/hybrid`

**Request**:
```json
{
  "query": "artificial intelligence applications",
  "weights": {
    "full_text": 0.4,
    "semantic": 0.4,
    "graph": 0.2
  },
  "filters": {
    "document_types": ["pdf"],
    "min_score": 0.6
  },
  "options": {
    "limit": 20,
    "explain_scores": true
  }
}
```

**Response**:
```json
{
  "query": "artificial intelligence applications",
  "search_type": "hybrid",
  "total_results": 156,
  "results": [
    {
      "document_id": "doc_hybrid123",
      "title": "AI in Healthcare",
      "combined_score": 0.87,
      "score_breakdown": {
        "full_text": 0.82,
        "semantic": 0.91,
        "graph": 0.78
      },
      "explanation": "High semantic match (0.91), strong text relevance (0.82), good graph connectivity (0.78)",
      "snippet": "...artificial intelligence applications in healthcare..."
    }
  ],
  "query_time_ms": 145,
  "retrieved_at": "2024-03-20T14:35:00Z"
}
```

**Ranking Algorithm**:
```python
# Weighted combination
combined_score = (
    weights['full_text'] * text_score +
    weights['semantic'] * semantic_score +
    weights['graph'] * graph_score
)
```

---

### 4. Autocomplete Suggestions

Real-time query suggestions for autocomplete.

**Endpoint**: `GET /api/search/suggest?q={query}&limit={limit}`

**Request**:
```bash
GET /api/search/suggest?q=neural&limit=5
```

**Response**:
```json
{
  "query": "neural",
  "suggestions": [
    {
      "text": "neural networks",
      "score": 0.95,
      "document_count": 127
    },
    {
      "text": "neural pathways",
      "score": 0.88,
      "document_count": 89
    },
    {
      "text": "neural processing",
      "score": 0.82,
      "document_count": 45
    }
  ],
  "query_time_ms": 12
}
```

**Performance**: <50ms response time

---

### 5. Search Statistics

Get search index and usage statistics.

**Endpoint**: `GET /api/search/stats`

**Response**:
```json
{
  "index_stats": {
    "total_documents": 45678,
    "total_concepts": 123456,
    "index_size_mb": 2048,
    "last_updated": "2024-03-20T10:00:00Z"
  },
  "usage_stats": {
    "total_searches_today": 1543,
    "average_query_time_ms": 92,
    "top_queries": [
      {"query": "machine learning", "count": 234},
      {"query": "neural networks", "count": 187}
    ]
  },
  "health": {
    "status": "healthy",
    "indexes_ready": true,
    "cache_hit_rate": 0.85
  }
}
```

---

## Advanced Features

### Boolean Operators

Support for complex queries:

```json
{
  "query": "(machine learning OR artificial intelligence) AND (applications NOT theory)",
  "operator_mode": "advanced"
}
```

### Phrase Search

Exact phrase matching:

```json
{
  "query": "\"neural network architecture\"",
  "exact_phrase": true
}
```

### Fuzzy Matching

Typo-tolerant search:

```json
{
  "query": "machne lernig",
  "fuzzy": {
    "enabled": true,
    "max_distance": 2
  }
}
```

### Faceted Search

Filter by facets:

```json
{
  "query": "quantum computing",
  "facets": {
    "document_type": ["pdf"],
    "year": [2024, 2023],
    "author": ["John Doe"]
  }
}
```

---

## Error Handling

### Error Response Format

```json
{
  "error": {
    "code": "INVALID_QUERY",
    "message": "Query string cannot be empty",
    "details": {
      "field": "query",
      "constraint": "min_length:1"
    }
  }
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `INVALID_QUERY` | 400 | Query validation failed |
| `MISSING_REQUIRED_FIELD` | 400 | Required field missing |
| `UNAUTHORIZED` | 401 | Authentication required |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INDEX_NOT_READY` | 503 | Search index not available |
| `INTERNAL_ERROR` | 500 | Server error |

---

## Performance Optimization

### Caching

Results are cached for 5 minutes:

```json
{
  "options": {
    "use_cache": true,
    "cache_ttl": 300
  }
}
```

Cache headers:
```
X-Cache: HIT
X-Cache-TTL: 240
```

### Pagination

Efficient result pagination:

```json
{
  "options": {
    "limit": 20,
    "offset": 40,
    "cursor": "base64_encoded_cursor"
  }
}
```

Use cursor-based pagination for large result sets.

### Field Selection

Return only needed fields:

```json
{
  "options": {
    "fields": ["document_id", "title", "score"],
    "include_metadata": false
  }
}
```

---

## Security

### Query Injection Prevention

All queries are sanitized:
- SQL injection protection (parameterized queries)
- NoSQL injection prevention
- XSS prevention in snippets
- Rate limiting per user

### Content Security

- Results filtered by user permissions
- Document access control enforced
- PII redaction in snippets (if configured)

---

## Testing

### Test Queries

```bash
# Basic search
curl -X POST http://localhost:8080/api/search/text \
  -H "Content-Type: application/json" \
  -d '{"query": "test", "options": {"limit": 1}}'

# Semantic search
curl -X POST http://localhost:8080/api/search/semantic \
  -H "Content-Type: application/json" \
  -d '{"query": "test query", "options": {"limit": 1}}'

# Autocomplete
curl "http://localhost:8080/api/search/suggest?q=test&limit=3"
```

---

## SDK Examples

### JavaScript/TypeScript

```typescript
import { SynapseClient } from '@synapse/sdk';

const client = new SynapseClient({
  apiKey: process.env.SYNAPSE_API_KEY
});

// Full-text search
const results = await client.search.text('machine learning', {
  limit: 10,
  filters: { document_types: ['pdf'] }
});

// Semantic search
const semanticResults = await client.search.semantic('quantum computing', {
  limit: 10,
  min_similarity: 0.75
});

// Hybrid search
const hybridResults = await client.search.hybrid('AI applications', {
  weights: { full_text: 0.4, semantic: 0.6 },
  limit: 20
});
```

### Python

```python
from synapse import SynapseClient

client = SynapseClient(api_key=os.getenv('SYNAPSE_API_KEY'))

# Full-text search
results = client.search.text(
    'machine learning',
    limit=10,
    filters={'document_types': ['pdf']}
)

# Semantic search
semantic_results = client.search.semantic(
    'quantum computing',
    limit=10,
    min_similarity=0.75
)

# Hybrid search
hybrid_results = client.search.hybrid(
    'AI applications',
    weights={'full_text': 0.4, 'semantic': 0.6},
    limit=20
)
```

---

## Changelog

### Version 1.0.0 (TBD)
- Initial search API implementation
- Full-text, semantic, and hybrid search
- Autocomplete suggestions
- Faceted filtering
- Performance optimizations

---

## Support

- **Documentation**: https://docs.synapse.ai/api/search
- **Issues**: https://github.com/synapse/synapse/issues
- **Discord**: https://discord.gg/synapse
- **Email**: api-support@synapse.ai

---

**Note**: This template will be updated with actual implementation details once SYNAP-57 is complete.
