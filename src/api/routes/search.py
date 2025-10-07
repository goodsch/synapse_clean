"""
Search API Routes for Synapse - SYNAP-57

Provides comprehensive search capabilities:
- Full-text search using PostgreSQL tsvector
- Semantic search using Qdrant vector similarity
- Hybrid search combining both approaches
- Autocomplete suggestions
- Search result ranking and filtering
"""

import logging
import time
from typing import List, Dict, Any, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text

from ...cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    get_redis_client,
)

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/search", tags=["Search"])


# ==================== Request/Response Models ====================


class SearchResultResponse(BaseModel):
    """Search result with metadata"""
    document_id: UUID
    chunk_id: Optional[UUID] = None
    title: str
    excerpt: str
    score: float
    source_type: str
    created_at: str
    metadata: Dict[str, Any] = {}

    # Additional context
    word_count: Optional[int] = None
    author: Optional[str] = None
    published_date: Optional[str] = None


class SearchResponse(BaseModel):
    """Complete search response"""
    query: str
    results: List[SearchResultResponse]
    total_found: int
    page: int
    page_size: int
    search_time_ms: float
    search_type: str  # "full_text", "semantic", "hybrid"


class SuggestionResponse(BaseModel):
    """Autocomplete suggestion"""
    text: str
    score: float
    type: str  # "document", "concept", "entity"
    count: int


# ==================== Full-Text Search ====================


@router.post("/text", response_model=SearchResponse)
async def full_text_search(
    query: str = Query(..., description="Search query text", min_length=2),
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=20, ge=1, le=100, description="Results per page"),
    min_score: float = Query(default=0.1, ge=0.0, le=1.0, description="Minimum relevance score"),
    source_types: Optional[List[str]] = Query(default=None, description="Filter by document types"),
) -> SearchResponse:
    """
    Full-text search using PostgreSQL tsvector and ts_rank.

    **Features:**
    - Searches document titles and chunk content
    - Uses GIN indexes for fast performance
    - Ranks results by relevance (ts_rank)
    - Supports pagination
    - Filters by source type
    - Caches frequent queries in Redis

    **Parameters:**
    - `query`: Search query (minimum 2 characters)
    - `page`: Page number (starts at 1)
    - `page_size`: Results per page (1-100)
    - `min_score`: Minimum relevance threshold
    - `source_types`: Optional filter by document type

    **Returns:**
    - Ranked search results with excerpts and metadata
    """
    start_time = time.time()
    offset = (page - 1) * page_size

    try:
        # Check Redis cache first
        cache_key = f"search:text:{query}:{page}:{page_size}:{','.join(source_types or [])}"
        redis = await get_redis_client()

        try:
            cached = await redis.get(cache_key)
            if cached:
                await redis.close()
                logger.info(f"Cache hit for query: {query}")
                import json
                cached_data = json.loads(cached)
                cached_data["search_time_ms"] = (time.time() - start_time) * 1000
                return SearchResponse(**cached_data)
        except Exception as e:
            logger.warning(f"Redis cache error: {e}")

        # Build source type filter
        source_filter = ""
        if source_types:
            types_str = "', '".join(source_types)
            source_filter = f"AND d.source_type IN ('{types_str}')"

        # Full-text search query
        search_query = text("""
            WITH search_results AS (
                -- Search in document titles
                SELECT
                    d.id as document_id,
                    NULL::uuid as chunk_id,
                    d.title,
                    LEFT(d.title, 200) as excerpt,
                    ts_rank(
                        to_tsvector('english', d.title),
                        plainto_tsquery('english', :query)
                    ) as score,
                    d.source_type,
                    d.created_at,
                    d.word_count,
                    d.author,
                    d.published_date,
                    'title' as match_type
                FROM documents d
                WHERE
                    d.deleted_at IS NULL
                    AND to_tsvector('english', d.title) @@ plainto_tsquery('english', :query)
                    {source_filter}

                UNION ALL

                -- Search in chunk content
                SELECT
                    d.id as document_id,
                    c.id as chunk_id,
                    d.title,
                    LEFT(c.content, 200) as excerpt,
                    ts_rank(
                        to_tsvector('english', c.content),
                        plainto_tsquery('english', :query)
                    ) as score,
                    d.source_type,
                    d.created_at,
                    d.word_count,
                    d.author,
                    d.published_date,
                    'content' as match_type
                FROM chunks c
                JOIN documents d ON c.document_id = d.id
                WHERE
                    d.deleted_at IS NULL
                    AND to_tsvector('english', c.content) @@ plainto_tsquery('english', :query)
                    {source_filter}
            )
            SELECT
                document_id,
                chunk_id,
                title,
                excerpt,
                score,
                source_type,
                created_at,
                word_count,
                author,
                published_date,
                match_type
            FROM search_results
            WHERE score >= :min_score
            ORDER BY score DESC, created_at DESC
            LIMIT :limit OFFSET :offset
        """.format(source_filter=source_filter))

        # Count query for total results
        count_query = text("""
            SELECT COUNT(DISTINCT d.id) as total
            FROM documents d
            LEFT JOIN chunks c ON c.document_id = d.id
            WHERE
                d.deleted_at IS NULL
                AND (
                    to_tsvector('english', d.title) @@ plainto_tsquery('english', :query)
                    OR to_tsvector('english', c.content) @@ plainto_tsquery('english', :query)
                )
                {source_filter}
        """.format(source_filter=source_filter))

        async with get_db_session() as session:
            # Execute search
            result = await session.execute(
                search_query,
                {
                    "query": query,
                    "min_score": min_score,
                    "limit": page_size,
                    "offset": offset
                }
            )
            rows = result.fetchall()

            # Get total count
            count_result = await session.execute(count_query, {"query": query})
            total_found = count_result.scalar() or 0

        # Format results
        results = [
            SearchResultResponse(
                document_id=row.document_id,
                chunk_id=row.chunk_id,
                title=row.title,
                excerpt=row.excerpt,
                score=float(row.score),
                source_type=row.source_type,
                created_at=row.created_at.isoformat(),
                word_count=row.word_count,
                author=row.author,
                published_date=row.published_date.isoformat() if row.published_date else None,
                metadata={"match_type": row.match_type}
            )
            for row in rows
        ]

        search_time_ms = (time.time() - start_time) * 1000

        response_data = {
            "query": query,
            "results": [r.dict() for r in results],
            "total_found": total_found,
            "page": page,
            "page_size": page_size,
            "search_time_ms": search_time_ms,
            "search_type": "full_text"
        }

        # Cache results for 5 minutes
        try:
            import json
            await redis.setex(cache_key, 300, json.dumps(response_data))
        except Exception as e:
            logger.warning(f"Failed to cache results: {e}")
        finally:
            await redis.close()

        logger.info(f"Full-text search completed: {len(results)} results in {search_time_ms:.2f}ms")

        return SearchResponse(**response_data)

    except Exception as e:
        logger.error(f"Full-text search failed: {e}")
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


@router.get("/suggest", response_model=List[SuggestionResponse])
async def autocomplete_suggestions(
    query: str = Query(..., description="Partial query text", min_length=2),
    limit: int = Query(default=10, ge=1, le=50, description="Maximum suggestions"),
) -> List[SuggestionResponse]:
    """
    Get autocomplete suggestions for search queries.

    **Features:**
    - Suggests document titles
    - Suggests concept names
    - Uses trigram similarity for fuzzy matching
    - Fast response with GIN indexes

    **Parameters:**
    - `query`: Partial query text (minimum 2 characters)
    - `limit`: Maximum number of suggestions

    **Returns:**
    - List of suggestions with scores and counts
    """
    try:
        suggest_query = text("""
            -- Document title suggestions
            SELECT
                title as text,
                similarity(title, :query) as score,
                'document' as type,
                1 as count
            FROM documents
            WHERE
                deleted_at IS NULL
                AND title % :query
            ORDER BY similarity(title, :query) DESC
            LIMIT :limit
        """)

        async with get_db_session() as session:
            result = await session.execute(
                suggest_query,
                {"query": query, "limit": limit}
            )
            rows = result.fetchall()

        suggestions = [
            SuggestionResponse(
                text=row.text,
                score=float(row.score),
                type=row.type,
                count=row.count
            )
            for row in rows
        ]

        logger.info(f"Generated {len(suggestions)} suggestions for: {query}")
        return suggestions

    except Exception as e:
        logger.error(f"Autocomplete failed: {e}")
        raise HTTPException(status_code=500, detail=f"Autocomplete failed: {str(e)}")


# ==================== Semantic Search ====================


@router.post("/semantic", response_model=SearchResponse)
async def semantic_search(
    query: str = Query(..., description="Search query text", min_length=2),
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=20, ge=1, le=100, description="Results per page"),
    min_score: float = Query(default=0.7, ge=0.0, le=1.0, description="Minimum similarity score"),
) -> SearchResponse:
    """
    Semantic search using Qdrant vector similarity.

    **Features:**
    - Searches by semantic meaning (not just keywords)
    - Uses vector embeddings for similarity
    - Finds conceptually related content
    - Fast nearest-neighbor search

    **Parameters:**
    - `query`: Search query text
    - `page`: Page number (starts at 1)
    - `page_size`: Results per page (1-100)
    - `min_score`: Minimum similarity threshold (0-1)

    **Returns:**
    - Semantically similar results ranked by similarity score

    **Note:** Requires embeddings to be generated for documents.
    If no embeddings exist, returns empty results.
    """
    start_time = time.time()
    offset = (page - 1) * page_size

    try:
        # TODO: Generate query embedding
        # For now, return informative message
        logger.warning("Semantic search requires embedding service - not yet implemented")

        return SearchResponse(
            query=query,
            results=[],
            total_found=0,
            page=page,
            page_size=page_size,
            search_time_ms=(time.time() - start_time) * 1000,
            search_type="semantic"
        )

    except Exception as e:
        logger.error(f"Semantic search failed: {e}")
        raise HTTPException(status_code=500, detail=f"Semantic search failed: {str(e)}")


# ==================== Hybrid Search ====================


@router.post("/hybrid", response_model=SearchResponse)
async def hybrid_search(
    query: str = Query(..., description="Search query text", min_length=2),
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=20, ge=1, le=100, description="Results per page"),
    text_weight: float = Query(default=0.5, ge=0.0, le=1.0, description="Weight for text search"),
    semantic_weight: float = Query(default=0.5, ge=0.0, le=1.0, description="Weight for semantic search"),
) -> SearchResponse:
    """
    Hybrid search combining full-text and semantic search.

    **Features:**
    - Combines PostgreSQL full-text and Qdrant semantic search
    - Uses reciprocal rank fusion for result merging
    - Weighted scoring for balanced results
    - Best of both keyword and semantic matching

    **Parameters:**
    - `query`: Search query text
    - `page`: Page number (starts at 1)
    - `page_size`: Results per page (1-100)
    - `text_weight`: Weight for full-text results (0-1)
    - `semantic_weight`: Weight for semantic results (0-1)

    **Returns:**
    - Combined results from both search methods, re-ranked

    **Note:** Currently returns full-text results only until semantic search is implemented.
    """
    start_time = time.time()

    try:
        # Get full-text results
        text_results = await full_text_search(
            query=query,
            page=page,
            page_size=page_size,
            min_score=0.1,
            source_types=None
        )

        # TODO: Get semantic results and merge using reciprocal rank fusion
        # For now, return full-text results with hybrid indicator

        response_data = text_results.dict()
        response_data["search_type"] = "hybrid"
        response_data["search_time_ms"] = (time.time() - start_time) * 1000

        logger.info(f"Hybrid search completed (text-only mode): {len(response_data['results'])} results")

        return SearchResponse(**response_data)

    except Exception as e:
        logger.error(f"Hybrid search failed: {e}")
        raise HTTPException(status_code=500, detail=f"Hybrid search failed: {str(e)}")


# ==================== Utility Functions ====================


def reciprocal_rank_fusion(
    text_results: List[SearchResultResponse],
    semantic_results: List[SearchResultResponse],
    k: int = 60,
    text_weight: float = 0.5,
    semantic_weight: float = 0.5
) -> List[SearchResultResponse]:
    """
    Merge search results using reciprocal rank fusion.

    Args:
        text_results: Results from full-text search
        semantic_results: Results from semantic search
        k: Constant for RRF formula (default 60)
        text_weight: Weight for text results
        semantic_weight: Weight for semantic results

    Returns:
        Merged and re-ranked results
    """
    scores = {}

    # Calculate RRF scores for text results
    for rank, result in enumerate(text_results, start=1):
        doc_id = str(result.document_id)
        scores[doc_id] = scores.get(doc_id, {
            "result": result,
            "score": 0.0
        })
        scores[doc_id]["score"] += text_weight * (1.0 / (k + rank))

    # Calculate RRF scores for semantic results
    for rank, result in enumerate(semantic_results, start=1):
        doc_id = str(result.document_id)
        scores[doc_id] = scores.get(doc_id, {
            "result": result,
            "score": 0.0
        })
        scores[doc_id]["score"] += semantic_weight * (1.0 / (k + rank))

    # Sort by combined score
    ranked = sorted(
        scores.values(),
        key=lambda x: x["score"],
        reverse=True
    )

    return [item["result"] for item in ranked]
