# Search System Architecture - SYNAP-57

**Author**: System Architect
**Date**: 2025-09-30
**Status**: Design Complete
**Version**: 1.0

---

## Executive Summary

This document defines the comprehensive search architecture for Synapse, implementing both full-text and semantic search capabilities with a hybrid approach that combines PostgreSQL full-text search and Qdrant vector similarity search.

**Key Features**:
- **Full-Text Search**: PostgreSQL tsvector with GIN indexes (<100ms response time)
- **Semantic Search**: Qdrant vector embeddings for contextual similarity
- **Hybrid Search**: Intelligent fusion of text + semantic results
- **Performance**: <300ms target response time, 20 results/page
- **Caching**: Redis for frequent queries and search suggestions

---

## 1. System Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Search Request Layer                     │
│  (SearchBar.vue, SearchResults.vue, SearchFilters.vue)      │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                    Search Orchestration                      │
│          (POST /api/search/{text|semantic|hybrid})          │
└──────┬──────────────┬──────────────────┬────────────────────┘
       │              │                  │
       ▼              ▼                  ▼
  ┌────────┐   ┌──────────┐      ┌──────────┐
  │ Redis  │   │PostgreSQL│      │ Qdrant   │
  │ Cache  │   │Full-Text │      │ Vector   │
  │        │   │ Search   │      │ Search   │
  └────────┘   └──────────┘      └──────────┘
       │              │                  │
       └──────────────┴──────────────────┘
                       │
                       ▼
                 ┌──────────┐
                 │ Result   │
                 │ Fusion & │
                 │ Ranking  │
                 └──────────┘
                       │
                       ▼
                ┌──────────────┐
                │ Highlighted  │
                │   Results    │
                └──────────────┘
```

### 1.2 Component Responsibilities

| Component | Responsibility | Technology |
|-----------|---------------|------------|
| **Search API** | Query routing, result orchestration | FastAPI, Python |
| **PostgreSQL FTS** | Full-text search, relevance ranking | PostgreSQL 14+, tsvector |
| **Qdrant** | Vector similarity search | Qdrant 1.7+, cosine similarity |
| **Redis Cache** | Query caching, autocomplete | Redis 7+, sorted sets |
| **Result Fusion** | Score merging, re-ranking | Python, scikit-learn |
| **Frontend** | Search UI, filters, highlighting | Vue 3, Pinia |

---

## 2. Backend Architecture

### 2.1 Database Schema Changes

#### 2.1.1 PostgreSQL Full-Text Search Schema

```sql
-- Add tsvector columns to content table
ALTER TABLE content
ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(content, '')), 'B') ||
  setweight(to_tsvector('english', coalesce(array_to_string(tags, ' '), '')), 'C')
) STORED;

-- Create GIN index for fast full-text search
CREATE INDEX idx_content_search_vector ON content USING GIN(search_vector);

-- Create trigram index for fuzzy matching (suggestions)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_content_title_trgm ON content USING GIN(title gin_trgm_ops);

-- Add relevance function
CREATE OR REPLACE FUNCTION search_content_fts(
  query_text TEXT,
  max_results INTEGER DEFAULT 20
) RETURNS TABLE (
  id UUID,
  title TEXT,
  content TEXT,
  rank REAL,
  headline TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.title,
    c.content,
    ts_rank(c.search_vector, plainto_tsquery('english', query_text)) as rank,
    ts_headline('english', c.content, plainto_tsquery('english', query_text),
      'MaxWords=50, MinWords=20, StartSel=<mark>, StopSel=</mark>') as headline
  FROM content c
  WHERE c.search_vector @@ plainto_tsquery('english', query_text)
  ORDER BY rank DESC
  LIMIT max_results;
END;
$$ LANGUAGE plpgsql;
```

#### 2.1.2 Search Cache Schema (Redis)

```redis
# Query result cache (TTL: 1 hour)
search:query:{hash(query)} -> {
  "results": [...],
  "timestamp": unix_timestamp,
  "count": 42
}

# Search suggestions (Sorted Set by popularity)
search:suggestions -> ZSET {
  "neural networks": 152,  # score = access count
  "machine learning": 143,
  "knowledge graphs": 89
}

# Recent searches per user
search:recent:{user_id} -> LIST [
  "transformer architecture",
  "attention mechanism",
  ...
]

# Popular searches (rolling 24h)
search:trending -> ZSET {
  "llm training": 34,
  "vector databases": 28
}
```

### 2.2 Search API Endpoints

#### 2.2.1 Endpoint Specifications

**Base URL**: `/api/search`

##### A. Full-Text Search

```yaml
POST /api/search/text
Description: PostgreSQL-based full-text search with relevance ranking
Request:
  {
    "query": "string (required, min: 1, max: 500)",
    "filters": {
      "source_types": ["epub", "pdf", "text"],
      "date_range": {
        "start": "2024-01-01T00:00:00Z",
        "end": "2024-12-31T23:59:59Z"
      },
      "tags": ["ml", "ai"],
      "min_confidence": 0.7
    },
    "page": 1,
    "limit": 20,
    "highlight": true
  }
Response:
  {
    "query": "neural networks",
    "total_results": 156,
    "page": 1,
    "limit": 20,
    "results": [
      {
        "id": "uuid",
        "title": "Introduction to Neural Networks",
        "content": "Full content...",
        "excerpt": "Highlighted excerpt with <mark>terms</mark>",
        "score": 0.92,
        "source_type": "epub",
        "created_at": "2024-09-15T10:30:00Z",
        "tags": ["ml", "ai"],
        "highlights": [
          {"start": 42, "end": 57, "text": "neural networks"}
        ]
      }
    ],
    "execution_time_ms": 84,
    "cache_hit": false
  }
Status: 200 OK | 400 Bad Request | 500 Internal Server Error
```

##### B. Semantic Search

```yaml
POST /api/search/semantic
Description: Qdrant vector similarity search for semantic meaning
Request:
  {
    "query": "string (required, min: 1, max: 500)",
    "similarity_threshold": 0.7,
    "filters": {
      "source_types": ["epub", "pdf"],
      "date_range": {...},
      "concepts": ["transformer", "attention"]
    },
    "page": 1,
    "limit": 20,
    "include_context": true,
    "context_window": 200
  }
Response:
  {
    "query": "how do transformers work",
    "total_results": 89,
    "page": 1,
    "limit": 20,
    "results": [
      {
        "id": "uuid",
        "chunk_id": "uuid",
        "title": "Transformer Architecture Deep Dive",
        "text": "Chunk content...",
        "similarity_score": 0.87,
        "context_before": "Previous context...",
        "context_after": "Following context...",
        "concepts": ["attention", "encoder", "decoder"],
        "source": {
          "title": "ML Fundamentals",
          "type": "epub",
          "author": "John Doe"
        }
      }
    ],
    "execution_time_ms": 156,
    "suggestions": [
      "attention mechanism",
      "self-attention",
      "multi-head attention"
    ],
    "cache_hit": false
  }
Status: 200 OK | 400 Bad Request | 500 Internal Server Error
```

##### C. Hybrid Search

```yaml
POST /api/search/hybrid
Description: Combined full-text + semantic search with intelligent fusion
Request:
  {
    "query": "string (required, min: 1, max: 500)",
    "weights": {
      "text": 0.4,      # Full-text search weight
      "semantic": 0.6  # Semantic search weight
    },
    "filters": {...},
    "page": 1,
    "limit": 20,
    "fusion_strategy": "rrf"  # "rrf" | "linear" | "adaptive"
  }
Response:
  {
    "query": "neural network training optimization",
    "total_results": 234,
    "page": 1,
    "limit": 20,
    "results": [
      {
        "id": "uuid",
        "title": "Optimizing Neural Network Training",
        "content": "...",
        "excerpt": "...",
        "combined_score": 0.89,
        "text_score": 0.85,
        "semantic_score": 0.92,
        "rank": 1,
        "fusion_method": "rrf",
        "highlights": [...],
        "similar_concepts": ["gradient descent", "backpropagation"]
      }
    ],
    "execution_time_ms": 247,
    "breakdown": {
      "text_search_ms": 89,
      "semantic_search_ms": 142,
      "fusion_ms": 16
    },
    "cache_hit": false
  }
Status: 200 OK | 400 Bad Request | 500 Internal Server Error
```

##### D. Autocomplete / Suggestions

```yaml
GET /api/search/suggestions
Description: Real-time search suggestions based on partial query
Parameters:
  - query: string (min: 1)
  - limit: integer (default: 10, max: 20)
  - include_trending: boolean (default: true)
Response:
  {
    "query": "trans",
    "suggestions": [
      {
        "text": "transformers",
        "type": "concept",
        "frequency": 152,
        "relevance": 0.95
      },
      {
        "text": "transfer learning",
        "type": "concept",
        "frequency": 89,
        "relevance": 0.87
      },
      {
        "text": "Transformers: From Theory to Practice",
        "type": "document",
        "document_id": "uuid",
        "relevance": 0.82
      }
    ],
    "trending": [
      "transformer architecture",
      "attention mechanism"
    ],
    "execution_time_ms": 23
  }
Status: 200 OK | 400 Bad Request
```

### 2.3 Search Implementation

#### 2.3.1 Full-Text Search (PostgreSQL)

```python
# src/cortex/services/search_service.py

from sqlalchemy import text
from typing import List, Dict, Any
import hashlib
from redis.asyncio import Redis
from ..core.database import get_db_session, get_redis_client

class FullTextSearchService:
    """PostgreSQL full-text search implementation"""

    async def search(
        self,
        query: str,
        filters: Dict[str, Any] = None,
        page: int = 1,
        limit: int = 20,
        highlight: bool = True
    ) -> Dict[str, Any]:
        """
        Perform full-text search with PostgreSQL

        Returns:
            Dictionary with results, total count, and metadata
        """
        # Check cache first
        cache_key = self._generate_cache_key(query, filters, page, limit)
        cached = await self._get_cached_results(cache_key)
        if cached:
            cached['cache_hit'] = True
            return cached

        # Build query
        async with get_db_session() as session:
            # Base search query
            sql_query = text("""
                SELECT
                    c.id,
                    c.title,
                    c.content,
                    c.source_type,
                    c.created_at,
                    c.metadata,
                    ts_rank(c.search_vector, plainto_tsquery('english', :query)) as rank,
                    ts_headline(
                        'english',
                        c.content,
                        plainto_tsquery('english', :query),
                        'MaxWords=50, MinWords=20, StartSel=<mark>, StopSel=</mark>'
                    ) as excerpt
                FROM content c
                WHERE c.search_vector @@ plainto_tsquery('english', :query)
                    AND (:source_types IS NULL OR c.source_type = ANY(:source_types))
                    AND (:start_date IS NULL OR c.created_at >= :start_date)
                    AND (:end_date IS NULL OR c.created_at <= :end_date)
                ORDER BY rank DESC
                LIMIT :limit OFFSET :offset
            """)

            # Execute search
            offset = (page - 1) * limit
            result = await session.execute(
                sql_query,
                {
                    'query': query,
                    'source_types': filters.get('source_types') if filters else None,
                    'start_date': filters.get('date_range', {}).get('start') if filters else None,
                    'end_date': filters.get('date_range', {}).get('end') if filters else None,
                    'limit': limit,
                    'offset': offset
                }
            )

            rows = result.fetchall()

            # Get total count
            count_query = text("""
                SELECT COUNT(*)
                FROM content c
                WHERE c.search_vector @@ plainto_tsquery('english', :query)
            """)
            count_result = await session.execute(count_query, {'query': query})
            total = count_result.scalar()

            # Format results
            results = {
                'query': query,
                'total_results': total,
                'page': page,
                'limit': limit,
                'results': [
                    {
                        'id': str(row.id),
                        'title': row.title,
                        'content': row.content,
                        'excerpt': row.excerpt if highlight else None,
                        'score': float(row.rank),
                        'source_type': row.source_type,
                        'created_at': row.created_at.isoformat(),
                        'tags': row.metadata.get('tags', []) if row.metadata else []
                    }
                    for row in rows
                ],
                'cache_hit': False
            }

            # Cache results
            await self._cache_results(cache_key, results)

            return results

    def _generate_cache_key(self, query: str, filters: Dict, page: int, limit: int) -> str:
        """Generate cache key for search query"""
        cache_data = f"{query}:{filters}:{page}:{limit}"
        return f"search:text:{hashlib.md5(cache_data.encode()).hexdigest()}"

    async def _get_cached_results(self, cache_key: str) -> Dict[str, Any]:
        """Get cached search results from Redis"""
        redis = await get_redis_client()
        try:
            cached = await redis.get(cache_key)
            if cached:
                import json
                return json.loads(cached)
        finally:
            await redis.close()
        return None

    async def _cache_results(self, cache_key: str, results: Dict[str, Any]):
        """Cache search results in Redis (1 hour TTL)"""
        redis = await get_redis_client()
        try:
            import json
            await redis.setex(
                cache_key,
                3600,  # 1 hour TTL
                json.dumps(results)
            )
        finally:
            await redis.close()
```

#### 2.3.2 Semantic Search (Qdrant)

```python
# src/cortex/services/semantic_search_service.py

from qdrant_client.models import Filter, FieldCondition, MatchAny, Range
from typing import List, Dict, Any
from ..core.database import get_qdrant_client
import numpy as np

class SemanticSearchService:
    """Qdrant vector similarity search implementation"""

    def __init__(self):
        self.collection_name = "content_embeddings"
        self.embedding_dim = 768  # sentence-transformers/all-mpnet-base-v2

    async def search(
        self,
        query: str,
        similarity_threshold: float = 0.7,
        filters: Dict[str, Any] = None,
        page: int = 1,
        limit: int = 20,
        include_context: bool = True
    ) -> Dict[str, Any]:
        """
        Perform semantic search with Qdrant

        Returns:
            Dictionary with semantically similar results
        """
        # Generate query embedding
        query_vector = await self._generate_embedding(query)

        # Build Qdrant filter
        qdrant_filter = None
        if filters:
            conditions = []

            if 'source_types' in filters:
                conditions.append(
                    FieldCondition(
                        key="source_type",
                        match=MatchAny(any=filters['source_types'])
                    )
                )

            if 'date_range' in filters:
                date_range = filters['date_range']
                if 'start' in date_range or 'end' in date_range:
                    conditions.append(
                        FieldCondition(
                            key="created_at",
                            range=Range(
                                gte=date_range.get('start'),
                                lte=date_range.get('end')
                            )
                        )
                    )

            if conditions:
                qdrant_filter = Filter(must=conditions)

        # Search Qdrant
        client = get_qdrant_client()

        offset = (page - 1) * limit
        search_result = await client.search(
            collection_name=self.collection_name,
            query_vector=query_vector,
            query_filter=qdrant_filter,
            limit=limit,
            offset=offset,
            score_threshold=similarity_threshold,
            with_payload=True,
            with_vectors=False
        )

        # Format results
        results = {
            'query': query,
            'total_results': len(search_result),  # Note: Qdrant doesn't provide total count
            'page': page,
            'limit': limit,
            'results': [
                {
                    'id': str(hit.id),
                    'chunk_id': hit.payload.get('chunk_id'),
                    'title': hit.payload.get('title'),
                    'text': hit.payload.get('text'),
                    'similarity_score': float(hit.score),
                    'context_before': hit.payload.get('context_before') if include_context else None,
                    'context_after': hit.payload.get('context_after') if include_context else None,
                    'concepts': hit.payload.get('concepts', []),
                    'source': hit.payload.get('source', {})
                }
                for hit in search_result
            ],
            'suggestions': await self._generate_suggestions(query, search_result),
            'cache_hit': False
        }

        return results

    async def _generate_embedding(self, text: str) -> List[float]:
        """Generate embedding vector for text using sentence-transformers"""
        # Import sentence-transformers
        from sentence_transformers import SentenceTransformer

        # Load model (cache in memory)
        if not hasattr(self, '_model'):
            self._model = SentenceTransformer('sentence-transformers/all-mpnet-base-v2')

        # Generate embedding
        embedding = self._model.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    async def _generate_suggestions(
        self,
        query: str,
        search_results: List[Any]
    ) -> List[str]:
        """Generate search suggestions based on results"""
        # Extract concepts from top results
        suggestions = set()
        for hit in search_results[:5]:
            concepts = hit.payload.get('concepts', [])
            suggestions.update(concepts[:3])

        return list(suggestions)[:5]
```

#### 2.3.3 Hybrid Search with Result Fusion

```python
# src/cortex/services/hybrid_search_service.py

from typing import List, Dict, Any
import asyncio

class HybridSearchService:
    """Hybrid search combining full-text and semantic search"""

    def __init__(self):
        self.fts_service = FullTextSearchService()
        self.semantic_service = SemanticSearchService()

    async def search(
        self,
        query: str,
        weights: Dict[str, float] = None,
        filters: Dict[str, Any] = None,
        page: int = 1,
        limit: int = 20,
        fusion_strategy: str = "rrf"
    ) -> Dict[str, Any]:
        """
        Perform hybrid search with result fusion

        Args:
            query: Search query
            weights: Search weights {'text': 0.4, 'semantic': 0.6}
            filters: Search filters
            page: Page number
            limit: Results per page
            fusion_strategy: 'rrf' (Reciprocal Rank Fusion) | 'linear' | 'adaptive'

        Returns:
            Dictionary with fused and re-ranked results
        """
        weights = weights or {'text': 0.4, 'semantic': 0.6}

        # Execute searches in parallel
        text_task = self.fts_service.search(query, filters, page, limit * 2)
        semantic_task = self.semantic_service.search(query, 0.6, filters, page, limit * 2)

        text_results, semantic_results = await asyncio.gather(text_task, semantic_task)

        # Fuse results based on strategy
        if fusion_strategy == "rrf":
            fused_results = self._reciprocal_rank_fusion(
                text_results['results'],
                semantic_results['results']
            )
        elif fusion_strategy == "linear":
            fused_results = self._linear_fusion(
                text_results['results'],
                semantic_results['results'],
                weights
            )
        else:  # adaptive
            fused_results = self._adaptive_fusion(
                text_results['results'],
                semantic_results['results'],
                query
            )

        # Paginate fused results
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated_results = fused_results[start_idx:end_idx]

        return {
            'query': query,
            'total_results': len(fused_results),
            'page': page,
            'limit': limit,
            'results': paginated_results,
            'breakdown': {
                'text_results': len(text_results['results']),
                'semantic_results': len(semantic_results['results']),
                'fused_results': len(fused_results)
            },
            'cache_hit': False
        }

    def _reciprocal_rank_fusion(
        self,
        text_results: List[Dict],
        semantic_results: List[Dict],
        k: int = 60
    ) -> List[Dict]:
        """
        Reciprocal Rank Fusion (RRF) algorithm

        RRF Score = Σ 1 / (k + rank_i)
        where k=60 is standard constant, rank_i is position in result list
        """
        # Build lookup tables
        text_lookup = {r['id']: (i+1, r) for i, r in enumerate(text_results)}
        semantic_lookup = {r['id']: (i+1, r) for i, r in enumerate(semantic_results)}

        # Calculate RRF scores
        all_ids = set(text_lookup.keys()) | set(semantic_lookup.keys())
        rrf_scores = {}

        for doc_id in all_ids:
            score = 0.0

            if doc_id in text_lookup:
                rank, doc = text_lookup[doc_id]
                score += 1.0 / (k + rank)
                result = doc

            if doc_id in semantic_lookup:
                rank, doc = semantic_lookup[doc_id]
                score += 1.0 / (k + rank)
                if doc_id not in text_lookup:
                    result = doc

            rrf_scores[doc_id] = (score, result)

        # Sort by RRF score
        sorted_results = sorted(
            rrf_scores.items(),
            key=lambda x: x[1][0],
            reverse=True
        )

        # Format results
        return [
            {
                **result,
                'combined_score': score,
                'fusion_method': 'rrf'
            }
            for doc_id, (score, result) in sorted_results
        ]

    def _linear_fusion(
        self,
        text_results: List[Dict],
        semantic_results: List[Dict],
        weights: Dict[str, float]
    ) -> List[Dict]:
        """Linear weighted combination of scores"""
        # Normalize scores
        text_lookup = {
            r['id']: (self._normalize_score(r.get('score', 0)), r)
            for r in text_results
        }
        semantic_lookup = {
            r['id']: (self._normalize_score(r.get('similarity_score', 0)), r)
            for r in semantic_results
        }

        # Calculate weighted scores
        all_ids = set(text_lookup.keys()) | set(semantic_lookup.keys())
        weighted_scores = {}

        for doc_id in all_ids:
            text_score = text_lookup.get(doc_id, (0, None))[0]
            semantic_score = semantic_lookup.get(doc_id, (0, None))[0]

            combined_score = (
                weights['text'] * text_score +
                weights['semantic'] * semantic_score
            )

            # Get result from either source
            result = text_lookup.get(doc_id, semantic_lookup.get(doc_id))[1]
            weighted_scores[doc_id] = (combined_score, result, text_score, semantic_score)

        # Sort by combined score
        sorted_results = sorted(
            weighted_scores.items(),
            key=lambda x: x[1][0],
            reverse=True
        )

        return [
            {
                **result,
                'combined_score': score,
                'text_score': text_score,
                'semantic_score': semantic_score,
                'fusion_method': 'linear'
            }
            for doc_id, (score, result, text_score, semantic_score) in sorted_results
        ]

    def _normalize_score(self, score: float, min_val: float = 0.0, max_val: float = 1.0) -> float:
        """Normalize score to [0, 1] range"""
        if max_val == min_val:
            return 0.0
        return (score - min_val) / (max_val - min_val)

    def _adaptive_fusion(
        self,
        text_results: List[Dict],
        semantic_results: List[Dict],
        query: str
    ) -> List[Dict]:
        """Adaptive fusion based on query characteristics"""
        # Analyze query to determine optimal weights
        query_length = len(query.split())
        has_quotes = '"' in query or "'" in query

        # Adjust weights based on query type
        if has_quotes or query_length <= 3:
            # Exact phrase or short query → favor text search
            weights = {'text': 0.7, 'semantic': 0.3}
        elif query_length > 10:
            # Long, natural language query → favor semantic
            weights = {'text': 0.3, 'semantic': 0.7}
        else:
            # Balanced
            weights = {'text': 0.5, 'semantic': 0.5}

        return self._linear_fusion(text_results, semantic_results, weights)
```

### 2.4 API Route Integration

```python
# src/cortex/api/routes/search.py

from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime

from ...services.search_service import FullTextSearchService
from ...services.semantic_search_service import SemanticSearchService
from ...services.hybrid_search_service import HybridSearchService

router = APIRouter(prefix="/search", tags=["Search"])

# Initialize services
fts_service = FullTextSearchService()
semantic_service = SemanticSearchService()
hybrid_service = HybridSearchService()

# Request/Response models
class SearchFilters(BaseModel):
    source_types: Optional[List[str]] = None
    date_range: Optional[Dict[str, datetime]] = None
    tags: Optional[List[str]] = None
    concepts: Optional[List[str]] = None
    min_confidence: Optional[float] = Field(None, ge=0.0, le=1.0)

class TextSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    filters: Optional[SearchFilters] = None
    page: int = Field(1, ge=1)
    limit: int = Field(20, ge=1, le=100)
    highlight: bool = True

class SemanticSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    similarity_threshold: float = Field(0.7, ge=0.0, le=1.0)
    filters: Optional[SearchFilters] = None
    page: int = Field(1, ge=1)
    limit: int = Field(20, ge=1, le=100)
    include_context: bool = True
    context_window: int = Field(200, ge=50, le=500)

class HybridSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    weights: Dict[str, float] = {'text': 0.4, 'semantic': 0.6}
    filters: Optional[SearchFilters] = None
    page: int = Field(1, ge=1)
    limit: int = Field(20, ge=1, le=100)
    fusion_strategy: str = Field("rrf", regex="^(rrf|linear|adaptive)$")

# Endpoints
@router.post("/text")
async def search_text(request: TextSearchRequest):
    """Full-text search using PostgreSQL"""
    try:
        results = await fts_service.search(
            query=request.query,
            filters=request.filters.dict() if request.filters else None,
            page=request.page,
            limit=request.limit,
            highlight=request.highlight
        )
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@router.post("/semantic")
async def search_semantic(request: SemanticSearchRequest):
    """Semantic search using Qdrant vector similarity"""
    try:
        results = await semantic_service.search(
            query=request.query,
            similarity_threshold=request.similarity_threshold,
            filters=request.filters.dict() if request.filters else None,
            page=request.page,
            limit=request.limit,
            include_context=request.include_context
        )
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@router.post("/hybrid")
async def search_hybrid(request: HybridSearchRequest):
    """Hybrid search combining full-text and semantic search"""
    try:
        results = await hybrid_service.search(
            query=request.query,
            weights=request.weights,
            filters=request.filters.dict() if request.filters else None,
            page=request.page,
            limit=request.limit,
            fusion_strategy=request.fusion_strategy
        )
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@router.get("/suggestions")
async def get_suggestions(
    query: str = Query(..., min_length=1),
    limit: int = Query(10, ge=1, le=20),
    include_trending: bool = Query(True)
):
    """Get search suggestions and autocomplete"""
    # Implementation details...
    pass
```

---

## 3. Frontend Architecture

### 3.1 Component Structure

```
src/neurogarden/src/
├── components/
│   └── Search/
│       ├── SearchBar.vue           # Global search input
│       ├── SearchResults.vue       # Results display
│       ├── SearchFilters.vue       # Filter sidebar
│       ├── SearchHighlight.vue     # Result highlighting
│       ├── SearchPagination.vue    # Pagination controls
│       └── SearchSuggestions.vue   # Autocomplete dropdown
├── stores/
│   └── search.ts                   # Pinia search store
└── services/
    └── searchApi.ts                # Search API client
```

### 3.2 Vue Components

#### 3.2.1 SearchBar Component

```vue
<!-- src/neurogarden/src/components/Search/SearchBar.vue -->
<template>
  <div class="search-bar">
    <div class="search-input-wrapper">
      <input
        v-model="localQuery"
        @input="handleInput"
        @keydown.enter="handleSearch"
        @focus="showSuggestions = true"
        @blur="hideSuggestions"
        type="text"
        placeholder="Search content..."
        class="search-input"
      />

      <button @click="handleSearch" class="search-button">
        <SearchIcon />
      </button>

      <!-- Autocomplete Suggestions -->
      <SearchSuggestions
        v-if="showSuggestions && suggestions.length > 0"
        :suggestions="suggestions"
        @select="selectSuggestion"
      />
    </div>

    <!-- Search Mode Toggle -->
    <div class="search-mode">
      <button
        v-for="mode in searchModes"
        :key="mode"
        :class="{ active: searchMode === mode }"
        @click="searchMode = mode"
      >
        {{ mode }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useSearchStore } from '@/stores/search'
import { useRouter } from 'vue-router'
import { debounce } from 'lodash-es'
import SearchSuggestions from './SearchSuggestions.vue'
import SearchIcon from '@/components/icons/SearchIcon.vue'

const searchStore = useSearchStore()
const router = useRouter()

const localQuery = ref('')
const showSuggestions = ref(false)
const suggestions = ref([])
const searchMode = ref<'text' | 'semantic' | 'hybrid'>('hybrid')
const searchModes = ['text', 'semantic', 'hybrid']

// Debounced suggestion loading
const loadSuggestions = debounce(async (query: string) => {
  if (query.length < 2) {
    suggestions.value = []
    return
  }

  try {
    suggestions.value = await searchStore.getSuggestions(query)
  } catch (error) {
    console.error('Failed to load suggestions:', error)
  }
}, 300)

const handleInput = () => {
  loadSuggestions(localQuery.value)
}

const handleSearch = () => {
  if (!localQuery.value.trim()) return

  searchStore.performSearch(localQuery.value, searchMode.value)
  router.push({
    name: 'search-results',
    query: { q: localQuery.value, mode: searchMode.value }
  })

  showSuggestions.value = false
}

const selectSuggestion = (suggestion: any) => {
  localQuery.value = suggestion.text
  handleSearch()
}

const hideSuggestions = () => {
  // Delay to allow click on suggestions
  setTimeout(() => {
    showSuggestions.value = false
  }, 200)
}

// Watch for external query changes
watch(() => searchStore.query, (newQuery) => {
  if (newQuery !== localQuery.value) {
    localQuery.value = newQuery
  }
})
</script>

<style scoped>
.search-bar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.search-input-wrapper {
  position: relative;
  display: flex;
  gap: 0.5rem;
}

.search-input {
  flex: 1;
  padding: 0.75rem 1rem;
  border: 2px solid var(--border-color);
  border-radius: 8px;
  font-size: 1rem;
  transition: border-color 0.2s;
}

.search-input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.search-button {
  padding: 0.75rem 1.5rem;
  background: var(--primary-color);
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.search-button:hover {
  background: var(--primary-color-dark);
}

.search-mode {
  display: flex;
  gap: 0.5rem;
}

.search-mode button {
  padding: 0.5rem 1rem;
  border: 1px solid var(--border-color);
  background: white;
  border-radius: 6px;
  cursor: pointer;
  text-transform: capitalize;
  transition: all 0.2s;
}

.search-mode button.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}
</style>
```

#### 3.2.2 SearchResults Component

```vue
<!-- src/neurogarden/src/components/Search/SearchResults.vue -->
<template>
  <div class="search-results">
    <!-- Results Header -->
    <div class="results-header">
      <h2>
        Search Results for "<span class="query">{{ searchStore.query }}</span>"
      </h2>
      <div class="results-meta">
        <span>{{ searchStore.totalResults }} results</span>
        <span>{{ executionTime }}ms</span>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="searchStore.loading" class="loading">
      <LoadingSpinner />
      <p>Searching...</p>
    </div>

    <!-- Results List -->
    <div v-else-if="searchStore.results.length > 0" class="results-list">
      <div
        v-for="result in searchStore.results"
        :key="result.id"
        class="result-item"
        @click="openResult(result)"
      >
        <h3 class="result-title">
          <SearchHighlight :text="result.title" :query="searchStore.query" />
        </h3>

        <div class="result-excerpt" v-html="result.excerpt || result.text"></div>

        <div class="result-meta">
          <span class="result-score">
            Score: {{ (result.combined_score || result.score || result.similarity_score).toFixed(2) }}
          </span>
          <span class="result-type">{{ result.source_type }}</span>
          <span class="result-date">{{ formatDate(result.created_at) }}</span>
        </div>

        <!-- Tags -->
        <div v-if="result.tags && result.tags.length > 0" class="result-tags">
          <span
            v-for="tag in result.tags"
            :key="tag"
            class="tag"
          >
            {{ tag }}
          </span>
        </div>
      </div>
    </div>

    <!-- No Results -->
    <div v-else class="no-results">
      <p>No results found for "{{ searchStore.query }}"</p>
      <p class="suggestions-text">Try:</p>
      <ul>
        <li>Using different keywords</li>
        <li>Checking your spelling</li>
        <li>Using more general terms</li>
        <li v-if="searchStore.suggestions.length > 0">
          Searching for:
          <a
            v-for="suggestion in searchStore.suggestions"
            :key="suggestion"
            @click="searchStore.performSearch(suggestion)"
            class="suggestion-link"
          >
            {{ suggestion }}
          </a>
        </li>
      </ul>
    </div>

    <!-- Pagination -->
    <SearchPagination
      v-if="searchStore.totalResults > searchStore.limit"
      :current-page="searchStore.page"
      :total-results="searchStore.totalResults"
      :limit="searchStore.limit"
      @page-change="handlePageChange"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSearchStore } from '@/stores/search'
import { useRouter } from 'vue-router'
import SearchHighlight from './SearchHighlight.vue'
import SearchPagination from './SearchPagination.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'

const searchStore = useSearchStore()
const router = useRouter()

const executionTime = computed(() => {
  return searchStore.executionTime?.toFixed(0) || '0'
})

const formatDate = (dateString: string) => {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

const openResult = (result: any) => {
  // Navigate to reader view with result highlighted
  router.push({
    name: 'reader',
    params: { id: result.id },
    query: { highlight: searchStore.query }
  })
}

const handlePageChange = (page: number) => {
  searchStore.performSearch(searchStore.query, searchStore.searchMode, page)
}
</script>

<style scoped>
.search-results {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid var(--border-color);
}

.query {
  color: var(--primary-color);
}

.results-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 4rem;
}

.results-list {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.result-item {
  padding: 1.5rem;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.result-item:hover {
  border-color: var(--primary-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.result-title {
  font-size: 1.25rem;
  margin-bottom: 0.75rem;
  color: var(--primary-color);
}

.result-excerpt {
  margin-bottom: 1rem;
  line-height: 1.6;
  color: var(--text-primary);
}

.result-excerpt :deep(mark) {
  background-color: var(--highlight-color);
  padding: 0.1rem 0.2rem;
  border-radius: 2px;
}

.result-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.result-tags {
  display: flex;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.tag {
  padding: 0.25rem 0.75rem;
  background: var(--tag-background);
  color: var(--tag-color);
  border-radius: 12px;
  font-size: 0.8rem;
}

.no-results {
  text-align: center;
  padding: 4rem 2rem;
}

.suggestions-text {
  margin-top: 2rem;
  font-weight: 600;
}

.suggestion-link {
  color: var(--primary-color);
  cursor: pointer;
  text-decoration: underline;
  margin: 0 0.5rem;
}

.suggestion-link:hover {
  color: var(--primary-color-dark);
}
</style>
```

### 3.3 Pinia Store

```typescript
// src/neurogarden/src/stores/search.ts

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api'

export const useSearchStore = defineStore('search', () => {
  // State
  const query = ref('')
  const results = ref([])
  const totalResults = ref(0)
  const page = ref(1)
  const limit = ref(20)
  const loading = ref(false)
  const error = ref(null)
  const searchMode = ref<'text' | 'semantic' | 'hybrid'>('hybrid')
  const filters = ref({})
  const suggestions = ref([])
  const executionTime = ref(0)

  // Computed
  const hasResults = computed(() => results.value.length > 0)
  const totalPages = computed(() => Math.ceil(totalResults.value / limit.value))

  // Actions
  async function performSearch(
    searchQuery: string,
    mode: 'text' | 'semantic' | 'hybrid' = 'hybrid',
    pageNum: number = 1
  ) {
    if (!searchQuery.trim()) return

    loading.value = true
    error.value = null
    query.value = searchQuery
    searchMode.value = mode
    page.value = pageNum

    try {
      const endpoint = `/search/${mode}`
      const response = await apiClient.client.post(endpoint, {
        query: searchQuery,
        filters: filters.value,
        page: pageNum,
        limit: limit.value,
        ...(mode === 'hybrid' && {
          weights: { text: 0.4, semantic: 0.6 },
          fusion_strategy: 'rrf'
        })
      })

      results.value = response.data.results
      totalResults.value = response.data.total_results
      executionTime.value = response.data.execution_time_ms ||
                            response.data.breakdown?.text_search_ms +
                            response.data.breakdown?.semantic_search_ms || 0
      suggestions.value = response.data.suggestions || []

      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Search failed'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function getSuggestions(partialQuery: string) {
    try {
      const response = await apiClient.client.get('/search/suggestions', {
        params: {
          query: partialQuery,
          limit: 10
        }
      })
      return response.data.suggestions
    } catch (err) {
      console.error('Failed to get suggestions:', err)
      return []
    }
  }

  function updateFilters(newFilters: any) {
    filters.value = { ...filters.value, ...newFilters }
    // Re-run search with updated filters
    if (query.value) {
      performSearch(query.value, searchMode.value, 1)
    }
  }

  function clearSearch() {
    query.value = ''
    results.value = []
    totalResults.value = 0
    page.value = 1
    filters.value = {}
    suggestions.value = []
    error.value = null
  }

  return {
    // State
    query,
    results,
    totalResults,
    page,
    limit,
    loading,
    error,
    searchMode,
    filters,
    suggestions,
    executionTime,

    // Computed
    hasResults,
    totalPages,

    // Actions
    performSearch,
    getSuggestions,
    updateFilters,
    clearSearch
  }
})
```

### 3.4 Integration with Existing Views

```typescript
// src/neurogarden/src/router/index.ts

import { createRouter, createWebHistory } from 'vue-router'
import SearchResultsView from '../views/SearchResultsView.vue'

const routes = [
  // ... existing routes ...
  {
    path: '/search',
    name: 'search-results',
    component: SearchResultsView,
    props: route => ({
      query: route.query.q,
      mode: route.query.mode || 'hybrid'
    })
  }
]

export default createRouter({
  history: createWebHistory(),
  routes
})
```

---

## 4. Data Flow & Integration

### 4.1 Search Flow Diagram

```
User Input (SearchBar)
    │
    ├─→ Debounced Suggestions ──→ GET /api/search/suggestions
    │                                     │
    │                                     └─→ Redis Lookup
    │                                     └─→ Cached Suggestions
    │
    └─→ Search Action (Enter/Click)
            │
            ├─→ Text Search ──→ POST /api/search/text
            │        │               │
            │        │               ├─→ Redis Cache Check
            │        │               │       └─→ Cache Hit? Return
            │        │               │
            │        │               └─→ PostgreSQL FTS Query
            │        │                       ├─→ ts_rank scoring
            │        │                       ├─→ ts_headline excerpt
            │        │                       └─→ Cache Result (Redis)
            │
            ├─→ Semantic Search ──→ POST /api/search/semantic
            │        │                   │
            │        │                   ├─→ Generate Embedding
            │        │                   │       └─→ sentence-transformers
            │        │                   │
            │        │                   └─→ Qdrant Vector Search
            │        │                           ├─→ Cosine similarity
            │        │                           └─→ Filter by threshold
            │
            └─→ Hybrid Search ──→ POST /api/search/hybrid
                     │                  │
                     │                  ├─→ Parallel Execution:
                     │                  │    ├─→ Text Search
                     │                  │    └─→ Semantic Search
                     │                  │
                     │                  ├─→ Result Fusion (RRF/Linear/Adaptive)
                     │                  │
                     │                  └─→ Re-ranking & Pagination
                     │
                     ▼
            SearchResults Component
                     │
                     ├─→ Display Results with Highlighting
                     ├─→ Show Filters & Pagination
                     └─→ Click Result → Navigate to ReaderView
```

### 4.2 ReaderView Integration

When a search result is clicked, the system navigates to ReaderView with the document ID and search query:

```typescript
// In SearchResults.vue
const openResult = (result: any) => {
  router.push({
    name: 'reader',
    params: { id: result.id },
    query: { highlight: searchStore.query }
  })
}

// In ReaderView.vue - receive and highlight
import { useRoute } from 'vue-router'

const route = useRoute()
const highlightQuery = route.query.highlight

onMounted(() => {
  if (highlightQuery) {
    // Highlight search terms in document
    highlightTerms(highlightQuery as string)

    // Scroll to first occurrence
    scrollToFirstHighlight()
  }
})
```

---

## 5. Performance Optimization

### 5.1 Performance Targets

| Metric | Target | Current |
|--------|--------|---------|
| **Full-Text Search** | <100ms | TBD |
| **Semantic Search** | <200ms | TBD |
| **Hybrid Search** | <300ms | TBD |
| **Autocomplete** | <50ms | TBD |
| **Cache Hit Ratio** | >70% | TBD |

### 5.2 Optimization Strategies

#### 5.2.1 Database Indexing

```sql
-- Primary indexes
CREATE INDEX idx_content_search_vector ON content USING GIN(search_vector);
CREATE INDEX idx_content_title_trgm ON content USING GIN(title gin_trgm_ops);
CREATE INDEX idx_content_created_at ON content(created_at DESC);
CREATE INDEX idx_content_source_type ON content(source_type);

-- Composite indexes for filtering
CREATE INDEX idx_content_composite ON content(source_type, created_at DESC)
  WHERE processed = true;
```

#### 5.2.2 Caching Strategy

```python
# Three-tier caching strategy
# 1. Redis for frequent queries (1 hour TTL)
# 2. Application-level LRU cache for hot results (5 min TTL)
# 3. Query result pre-warming for popular searches

from cachetools import TTLCache
import asyncio

class SearchCache:
    def __init__(self):
        # Application-level cache (5 min TTL, max 1000 entries)
        self.local_cache = TTLCache(maxsize=1000, ttl=300)

        # Popular searches for pre-warming
        self.popular_queries = set()

    async def get_or_compute(self, cache_key: str, compute_fn):
        """Get from cache or compute"""
        # Check local cache first (fastest)
        if cache_key in self.local_cache:
            return self.local_cache[cache_key]

        # Check Redis cache (fast)
        redis = await get_redis_client()
        try:
            cached = await redis.get(f"search:result:{cache_key}")
            if cached:
                import json
                result = json.loads(cached)
                self.local_cache[cache_key] = result
                return result
        finally:
            await redis.close()

        # Compute and cache
        result = await compute_fn()

        # Cache in both layers
        self.local_cache[cache_key] = result

        redis = await get_redis_client()
        try:
            import json
            await redis.setex(
                f"search:result:{cache_key}",
                3600,  # 1 hour TTL
                json.dumps(result)
            )
        finally:
            await redis.close()

        return result

    async def pre_warm_popular_searches(self):
        """Pre-compute results for popular searches"""
        redis = await get_redis_client()
        try:
            # Get top 20 popular searches
            popular = await redis.zrevrange('search:trending', 0, 19)

            for query in popular:
                # Trigger search in background
                asyncio.create_task(
                    hybrid_service.search(query, page=1, limit=20)
                )
        finally:
            await redis.close()
```

#### 5.2.3 Query Optimization

```python
# Optimize PostgreSQL queries
async def search_optimized(query: str, filters: Dict, limit: int):
    """Optimized search with early termination"""
    async with get_db_session() as session:
        # Use prepared statements
        sql = text("""
            SELECT id, title, content, rank
            FROM (
                SELECT
                    c.id,
                    c.title,
                    c.content,
                    ts_rank(c.search_vector, query) as rank
                FROM content c, plainto_tsquery('english', :query) query
                WHERE c.search_vector @@ query
                    AND c.processed = true
                    -- Early filtering
                    AND (:source_type IS NULL OR c.source_type = :source_type)
                ORDER BY rank DESC
                LIMIT :limit
            ) subq
        """)

        result = await session.execute(sql, {
            'query': query,
            'source_type': filters.get('source_type'),
            'limit': limit
        })

        return result.fetchall()
```

#### 5.2.4 Pagination Optimization

```python
# Cursor-based pagination for large result sets
class SearchPagination:
    async def paginate_with_cursor(
        self,
        query: str,
        cursor: Optional[str] = None,
        limit: int = 20
    ):
        """Cursor-based pagination (more efficient than offset)"""
        conditions = []

        if cursor:
            # Decode cursor (format: "score:id")
            score, last_id = cursor.split(':')
            conditions.append(f"(rank, id) < ({score}, '{last_id}')")

        # Build query with cursor
        where_clause = " AND ".join(conditions) if conditions else "1=1"

        sql = text(f"""
            SELECT id, title, rank
            FROM search_results
            WHERE {where_clause}
            ORDER BY rank DESC, id DESC
            LIMIT :limit
        """)

        # Execute and return with next cursor
        results = await session.execute(sql, {'limit': limit + 1})
        rows = results.fetchall()

        has_more = len(rows) > limit
        if has_more:
            rows = rows[:limit]

        next_cursor = None
        if has_more and rows:
            last_row = rows[-1]
            next_cursor = f"{last_row.rank}:{last_row.id}"

        return {
            'results': rows,
            'next_cursor': next_cursor,
            'has_more': has_more
        }
```

---

## 6. API Contracts (OpenAPI)

```yaml
openapi: 3.0.3
info:
  title: Synapse Search API
  version: 1.0.0
  description: Comprehensive search API with full-text, semantic, and hybrid search

servers:
  - url: http://localhost:8080/api
    description: Development server

paths:
  /search/text:
    post:
      summary: Full-text search
      tags: [Search]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TextSearchRequest'
      responses:
        '200':
          description: Search results
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SearchResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '500':
          $ref: '#/components/responses/InternalError'

  /search/semantic:
    post:
      summary: Semantic vector search
      tags: [Search]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SemanticSearchRequest'
      responses:
        '200':
          description: Semantic search results
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SemanticSearchResponse'

  /search/hybrid:
    post:
      summary: Hybrid search (text + semantic)
      tags: [Search]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/HybridSearchRequest'
      responses:
        '200':
          description: Hybrid search results
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/HybridSearchResponse'

  /search/suggestions:
    get:
      summary: Get search suggestions
      tags: [Search]
      parameters:
        - name: query
          in: query
          required: true
          schema:
            type: string
            minLength: 1
        - name: limit
          in: query
          schema:
            type: integer
            default: 10
            minimum: 1
            maximum: 20
      responses:
        '200':
          description: Search suggestions
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SuggestionsResponse'

components:
  schemas:
    TextSearchRequest:
      type: object
      required: [query]
      properties:
        query:
          type: string
          minLength: 1
          maxLength: 500
        filters:
          $ref: '#/components/schemas/SearchFilters'
        page:
          type: integer
          minimum: 1
          default: 1
        limit:
          type: integer
          minimum: 1
          maximum: 100
          default: 20
        highlight:
          type: boolean
          default: true

    SearchFilters:
      type: object
      properties:
        source_types:
          type: array
          items:
            type: string
            enum: [epub, pdf, text, web, youtube]
        date_range:
          type: object
          properties:
            start:
              type: string
              format: date-time
            end:
              type: string
              format: date-time
        tags:
          type: array
          items:
            type: string
        concepts:
          type: array
          items:
            type: string
        min_confidence:
          type: number
          minimum: 0.0
          maximum: 1.0

    SearchResponse:
      type: object
      properties:
        query:
          type: string
        total_results:
          type: integer
        page:
          type: integer
        limit:
          type: integer
        results:
          type: array
          items:
            $ref: '#/components/schemas/SearchResult'
        execution_time_ms:
          type: number
        cache_hit:
          type: boolean

    SearchResult:
      type: object
      properties:
        id:
          type: string
          format: uuid
        title:
          type: string
        content:
          type: string
        excerpt:
          type: string
        score:
          type: number
        source_type:
          type: string
        created_at:
          type: string
          format: date-time
        tags:
          type: array
          items:
            type: string
        highlights:
          type: array
          items:
            type: object
            properties:
              start:
                type: integer
              end:
                type: integer
              text:
                type: string

  responses:
    BadRequest:
      description: Bad request
      content:
        application/json:
          schema:
            type: object
            properties:
              detail:
                type: string
    InternalError:
      description: Internal server error
      content:
        application/json:
          schema:
            type: object
            properties:
              detail:
                type: string
```

---

## 7. Deployment & Monitoring

### 7.1 Performance Monitoring

```python
# src/cortex/middleware/search_metrics.py

from prometheus_client import Counter, Histogram
import time

# Metrics
search_requests = Counter(
    'search_requests_total',
    'Total search requests',
    ['search_type', 'status']
)

search_latency = Histogram(
    'search_latency_seconds',
    'Search request latency',
    ['search_type']
)

cache_hits = Counter(
    'search_cache_hits_total',
    'Search cache hits',
    ['search_type']
)

# Middleware
async def track_search_metrics(search_type: str, search_fn):
    """Track search performance metrics"""
    start_time = time.time()

    try:
        result = await search_fn()

        # Track success
        search_requests.labels(
            search_type=search_type,
            status='success'
        ).inc()

        # Track cache hits
        if result.get('cache_hit'):
            cache_hits.labels(search_type=search_type).inc()

        return result

    except Exception as e:
        # Track errors
        search_requests.labels(
            search_type=search_type,
            status='error'
        ).inc()
        raise

    finally:
        # Track latency
        duration = time.time() - start_time
        search_latency.labels(search_type=search_type).observe(duration)
```

### 7.2 Health Checks

```python
@router.get("/search/health")
async def search_health_check():
    """Check search system health"""
    health = {
        "postgres_fts": "unknown",
        "qdrant": "unknown",
        "redis_cache": "unknown"
    }

    # Check PostgreSQL full-text search
    try:
        async with get_db_session() as session:
            await session.execute(text("SELECT 1"))
        health["postgres_fts"] = "healthy"
    except:
        health["postgres_fts"] = "unhealthy"

    # Check Qdrant
    try:
        client = get_qdrant_client()
        await client.get_collections()
        health["qdrant"] = "healthy"
    except:
        health["qdrant"] = "unhealthy"

    # Check Redis
    try:
        redis = await get_redis_client()
        await redis.ping()
        await redis.close()
        health["redis_cache"] = "healthy"
    except:
        health["redis_cache"] = "unhealthy"

    overall = "healthy" if all(v == "healthy" for v in health.values()) else "degraded"

    return {
        "status": overall,
        "components": health
    }
```

---

## 8. Testing Strategy

### 8.1 Unit Tests

```python
# tests/unit/test_full_text_search.py

import pytest
from src.cortex.services.search_service import FullTextSearchService

@pytest.mark.asyncio
async def test_full_text_search_basic():
    """Test basic full-text search"""
    service = FullTextSearchService()

    results = await service.search(
        query="neural networks",
        page=1,
        limit=20
    )

    assert results['query'] == "neural networks"
    assert 'results' in results
    assert 'total_results' in results
    assert results['page'] == 1

@pytest.mark.asyncio
async def test_full_text_search_with_filters():
    """Test full-text search with filters"""
    service = FullTextSearchService()

    results = await service.search(
        query="machine learning",
        filters={
            'source_types': ['epub', 'pdf'],
            'date_range': {
                'start': '2024-01-01T00:00:00Z'
            }
        },
        page=1,
        limit=10
    )

    assert all(r['source_type'] in ['epub', 'pdf'] for r in results['results'])
```

### 8.2 Integration Tests

```python
# tests/integration/test_search_api.py

import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_hybrid_search_endpoint(client: AsyncClient):
    """Test hybrid search API endpoint"""
    response = await client.post(
        "/api/search/hybrid",
        json={
            "query": "transformer architecture",
            "weights": {"text": 0.4, "semantic": 0.6},
            "page": 1,
            "limit": 20,
            "fusion_strategy": "rrf"
        }
    )

    assert response.status_code == 200
    data = response.json()

    assert 'query' in data
    assert 'results' in data
    assert 'breakdown' in data
    assert data['query'] == "transformer architecture"
```

### 8.3 Performance Tests

```python
# tests/performance/test_search_performance.py

import pytest
import time

@pytest.mark.performance
@pytest.mark.asyncio
async def test_search_response_time():
    """Ensure search responds within 300ms"""
    service = HybridSearchService()

    start_time = time.time()
    results = await service.search(
        query="neural networks",
        page=1,
        limit=20
    )
    duration_ms = (time.time() - start_time) * 1000

    assert duration_ms < 300, f"Search took {duration_ms}ms (target: <300ms)"
    assert len(results['results']) > 0
```

---

## 9. Migration & Rollout Plan

### Phase 1: Database Setup (Week 1)
- Add tsvector columns to PostgreSQL
- Create GIN indexes
- Set up Redis cache structure
- Deploy to staging environment

### Phase 2: Backend Implementation (Week 2)
- Implement full-text search service
- Implement semantic search service
- Implement hybrid search with fusion
- Add API routes

### Phase 3: Frontend Integration (Week 3)
- Build SearchBar, SearchResults, SearchFilters components
- Implement Pinia search store
- Integrate with ReaderView for highlighting
- Add search page to router

### Phase 4: Testing & Optimization (Week 4)
- Run performance tests
- Optimize database queries
- Tune caching strategies
- Load testing with realistic data

### Phase 5: Deployment (Week 5)
- Production deployment
- Monitor performance metrics
- Gather user feedback
- Iterate based on usage patterns

---

## 10. Architecture Decision Records

### ADR-001: Hybrid Search Approach
**Decision**: Use hybrid search combining PostgreSQL full-text search and Qdrant vector search
**Rationale**: Provides best of both worlds - exact term matching (text) and semantic understanding (vectors)
**Alternatives Considered**: ElasticSearch (too heavy), pure vector search (misses exact matches)

### ADR-002: Reciprocal Rank Fusion
**Decision**: Use RRF as default fusion strategy for hybrid search
**Rationale**: Research shows RRF outperforms linear combination in most cases
**Reference**: https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf

### ADR-003: Redis for Caching
**Decision**: Use Redis with 1-hour TTL for search result caching
**Rationale**: Reduces database load, improves response time for repeated queries
**Trade-offs**: Slightly stale results acceptable for 1-hour window

---

## 11. Future Enhancements

### Phase 2 Features (Post-MVP)
- **Advanced Filters**: Custom date ranges, concept-based filtering
- **Personalized Search**: User-specific ranking based on reading history
- **Search Analytics**: Track popular queries, click-through rates
- **Multi-language Support**: Extend to non-English content
- **Voice Search**: Speech-to-text search integration
- **Search History**: User-specific search history and bookmarking
- **Saved Searches**: Subscribe to search queries for notifications

---

## Appendices

### A. Performance Benchmarks
TBD after implementation

### B. Database Schema DDL
See Section 2.1.1

### C. API Rate Limits
- 100 requests/minute per user (unauthenticated)
- 1000 requests/minute per user (authenticated)
- Burst allowance: 20 requests

### D. Monitoring Dashboard Queries
```promql
# Average search latency
rate(search_latency_seconds_sum[5m]) / rate(search_latency_seconds_count[5m])

# Cache hit rate
rate(search_cache_hits_total[5m]) / rate(search_requests_total[5m])

# Error rate
rate(search_requests_total{status="error"}[5m]) / rate(search_requests_total[5m])
```

---

**End of Document**
