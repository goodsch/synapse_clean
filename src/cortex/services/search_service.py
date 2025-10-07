"""
Search Service for Synapse - SYNAP-57

Business logic for search operations:
- Query optimization and preprocessing
- Result caching and invalidation
- Performance monitoring
- Search analytics
"""

import logging
import hashlib
import json
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime, timedelta

from sqlalchemy import text

from src.cortex.core.database import (
    get_db_session,
    get_redis_client,
    get_qdrant_client,
)

logger = logging.getLogger(__name__)


class SearchService:
    """
    Service class for managing search operations.

    Provides:
    - Query preprocessing and optimization
    - Search result caching
    - Search analytics and logging
    - Performance monitoring
    """

    def __init__(self):
        """Initialize search service"""
        self.cache_ttl = 300  # 5 minutes default
        self.enable_cache = True
        self.enable_analytics = True

    # ==================== Query Preprocessing ====================

    def preprocess_query(self, query: str) -> str:
        """
        Preprocess search query for optimal results.

        Args:
            query: Raw search query

        Returns:
            Preprocessed query string
        """
        # Remove extra whitespace
        query = " ".join(query.split())

        # Convert to lowercase for consistency
        query = query.lower()

        # Remove special characters that interfere with full-text search
        # Keep alphanumeric, spaces, and common punctuation
        import re
        query = re.sub(r'[^\w\s\-\.\,\?\!\:]', '', query)

        return query.strip()

    def extract_search_terms(self, query: str) -> List[str]:
        """
        Extract individual search terms from query.

        Args:
            query: Search query

        Returns:
            List of search terms
        """
        # Split on whitespace
        terms = query.split()

        # Remove common stop words (minimal list)
        stop_words = {'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'}
        terms = [term for term in terms if term.lower() not in stop_words]

        return terms

    # ==================== Caching ====================

    def generate_cache_key(
        self,
        search_type: str,
        query: str,
        **params
    ) -> str:
        """
        Generate cache key for search results.

        Args:
            search_type: Type of search ("text", "semantic", "hybrid")
            query: Search query
            **params: Additional search parameters

        Returns:
            Cache key string
        """
        # Create deterministic key from parameters
        key_data = {
            "type": search_type,
            "query": query,
            **params
        }

        # Sort for consistency
        key_str = json.dumps(key_data, sort_keys=True)
        key_hash = hashlib.md5(key_str.encode()).hexdigest()

        return f"search:{search_type}:{key_hash}"

    async def get_cached_results(self, cache_key: str) -> Optional[Dict[str, Any]]:
        """
        Retrieve cached search results.

        Args:
            cache_key: Cache key

        Returns:
            Cached results or None
        """
        if not self.enable_cache:
            return None

        try:
            redis = await get_redis_client()
            cached = await redis.get(cache_key)
            await redis.close()

            if cached:
                logger.info(f"Cache hit: {cache_key}")
                return json.loads(cached)

            return None

        except Exception as e:
            logger.warning(f"Cache retrieval failed: {e}")
            return None

    async def cache_results(
        self,
        cache_key: str,
        results: Dict[str, Any],
        ttl: Optional[int] = None
    ):
        """
        Cache search results.

        Args:
            cache_key: Cache key
            results: Results to cache
            ttl: Time to live in seconds (uses default if None)
        """
        if not self.enable_cache:
            return

        try:
            redis = await get_redis_client()
            await redis.setex(
                cache_key,
                ttl or self.cache_ttl,
                json.dumps(results)
            )
            await redis.close()

            logger.debug(f"Cached results: {cache_key}")

        except Exception as e:
            logger.warning(f"Cache storage failed: {e}")

    async def invalidate_cache_pattern(self, pattern: str):
        """
        Invalidate cache entries matching pattern.

        Args:
            pattern: Redis key pattern (e.g., "search:text:*")
        """
        try:
            redis = await get_redis_client()

            # Find matching keys
            keys = []
            async for key in redis.scan_iter(match=pattern):
                keys.append(key)

            # Delete keys
            if keys:
                await redis.delete(*keys)
                logger.info(f"Invalidated {len(keys)} cache entries matching: {pattern}")

            await redis.close()

        except Exception as e:
            logger.warning(f"Cache invalidation failed: {e}")

    # ==================== Analytics ====================

    async def log_search(
        self,
        query: str,
        search_type: str,
        total_results: int,
        search_time_ms: float,
        user_id: Optional[str] = None
    ):
        """
        Log search query for analytics.

        Args:
            query: Search query
            search_type: Type of search performed
            total_results: Number of results found
            search_time_ms: Search execution time
            user_id: Optional user identifier
        """
        if not self.enable_analytics:
            return

        try:
            async with get_db_session() as session:
                await session.execute(
                    text("""
                        INSERT INTO processing_metrics (
                            metric_name,
                            metric_category,
                            value_numeric,
                            value_json,
                            measured_at
                        ) VALUES (
                            :metric_name,
                            'search',
                            :search_time,
                            CAST(:metadata AS jsonb),
                            NOW()
                        )
                    """),
                    {
                        "metric_name": "search_query",
                        "search_time": search_time_ms,
                        "metadata": json.dumps({
                            "query": query,
                            "type": search_type,
                            "results": total_results,
                            "user_id": user_id
                        })
                    }
                )

            logger.debug(f"Logged search: {query} ({total_results} results)")

        except Exception as e:
            logger.warning(f"Search logging failed: {e}")

    async def get_popular_searches(
        self,
        limit: int = 10,
        days: int = 7
    ) -> List[Dict[str, Any]]:
        """
        Get most popular search queries.

        Args:
            limit: Maximum number of queries to return
            days: Look back period in days

        Returns:
            List of popular queries with counts
        """
        try:
            async with get_db_session() as session:
                result = await session.execute(
                    text("""
                        SELECT
                            value_json->>'query' as query,
                            COUNT(*) as search_count,
                            AVG(value_numeric) as avg_time_ms,
                            MAX(measured_at) as last_searched
                        FROM processing_metrics
                        WHERE
                            metric_category = 'search'
                            AND metric_name = 'search_query'
                            AND measured_at >= NOW() - INTERVAL ':days days'
                        GROUP BY value_json->>'query'
                        ORDER BY search_count DESC
                        LIMIT :limit
                    """),
                    {"limit": limit, "days": days}
                )

                return [
                    {
                        "query": row.query,
                        "count": row.search_count,
                        "avg_time_ms": float(row.avg_time_ms),
                        "last_searched": row.last_searched.isoformat()
                    }
                    for row in result.fetchall()
                ]

        except Exception as e:
            logger.error(f"Failed to get popular searches: {e}")
            return []

    # ==================== Performance Monitoring ====================

    async def get_search_performance(
        self,
        days: int = 7
    ) -> Dict[str, Any]:
        """
        Get search performance metrics.

        Args:
            days: Look back period in days

        Returns:
            Dictionary with performance metrics
        """
        try:
            async with get_db_session() as session:
                result = await session.execute(
                    text("""
                        SELECT
                            value_json->>'type' as search_type,
                            COUNT(*) as total_searches,
                            AVG(value_numeric) as avg_time_ms,
                            MIN(value_numeric) as min_time_ms,
                            MAX(value_numeric) as max_time_ms,
                            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY value_numeric) as median_time_ms,
                            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY value_numeric) as p95_time_ms
                        FROM processing_metrics
                        WHERE
                            metric_category = 'search'
                            AND metric_name = 'search_query'
                            AND measured_at >= NOW() - INTERVAL ':days days'
                        GROUP BY value_json->>'type'
                    """),
                    {"days": days}
                )

                metrics = {}
                for row in result.fetchall():
                    metrics[row.search_type or "unknown"] = {
                        "total_searches": row.total_searches,
                        "avg_time_ms": float(row.avg_time_ms),
                        "min_time_ms": float(row.min_time_ms),
                        "max_time_ms": float(row.max_time_ms),
                        "median_time_ms": float(row.median_time_ms),
                        "p95_time_ms": float(row.p95_time_ms)
                    }

                return metrics

        except Exception as e:
            logger.error(f"Failed to get search performance: {e}")
            return {}

    # ==================== Result Post-Processing ====================

    def enhance_results(
        self,
        results: List[Dict[str, Any]],
        query: str
    ) -> List[Dict[str, Any]]:
        """
        Enhance search results with additional context.

        Args:
            results: Raw search results
            query: Original search query

        Returns:
            Enhanced results
        """
        enhanced = []

        for result in results:
            # Highlight query terms in excerpt
            excerpt = result.get("excerpt", "")
            highlighted = self.highlight_terms(excerpt, query)

            result["highlighted_excerpt"] = highlighted
            enhanced.append(result)

        return enhanced

    def highlight_terms(self, text: str, query: str) -> str:
        """
        Highlight search terms in text.

        Args:
            text: Text to highlight
            query: Search query

        Returns:
            Text with highlighted terms (HTML tags)
        """
        import re

        terms = self.extract_search_terms(query)

        for term in terms:
            # Case-insensitive replacement with highlight tags
            pattern = re.compile(re.escape(term), re.IGNORECASE)
            text = pattern.sub(f"<mark>{term}</mark>", text)

        return text
