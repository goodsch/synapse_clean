"""
Logseq Redis Cache Manager

High-performance Redis caching for Logseq graph relationships and metadata.
Reduces Neo4j query latency from 50-100ms to <10ms with intelligent caching strategies.

Features:
- Relationship caching with 5-minute TTL
- Page metadata caching with 30-minute TTL
- Search results caching with 5-minute TTL
- Write-through cache invalidation
- LRU eviction with memory limits
- Cache hit rate tracking (>80% target)
- Async operations with connection pooling
"""

import json
import logging
from typing import Any, Dict, List, Optional, Set, Tuple
from datetime import datetime, timedelta
from dataclasses import dataclass, asdict
from enum import Enum

import redis.asyncio as aioredis
from redis.asyncio.connection import ConnectionPool

from ....cortex.core.config import REDIS_HOST, REDIS_PORT, REDIS_PASSWORD


logger = logging.getLogger(__name__)


class CacheType(str, Enum):
    """Cache entry type classification"""
    RELATIONSHIPS = "rel"
    PAGE_METADATA = "meta"
    SEARCH_RESULTS = "search"
    GRAPH_QUERY = "graph"


@dataclass
class CacheMetrics:
    """Cache performance metrics"""
    hits: int = 0
    misses: int = 0
    evictions: int = 0
    total_requests: int = 0
    memory_usage_mb: float = 0.0

    @property
    def hit_rate(self) -> float:
        """Calculate cache hit rate"""
        if self.total_requests == 0:
            return 0.0
        return (self.hits / self.total_requests) * 100

    @property
    def miss_rate(self) -> float:
        """Calculate cache miss rate"""
        return 100.0 - self.hit_rate


@dataclass
class Relationship:
    """Cached relationship data structure"""
    source_id: str
    target_id: str
    relationship_type: str
    properties: Dict[str, Any]
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    def to_dict(self) -> Dict[str, Any]:
        """Serialize to dictionary"""
        data = asdict(self)
        # Convert datetime to ISO format
        if self.created_at:
            data['created_at'] = self.created_at.isoformat()
        if self.updated_at:
            data['updated_at'] = self.updated_at.isoformat()
        return data

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Relationship':
        """Deserialize from dictionary"""
        if 'created_at' in data and data['created_at']:
            data['created_at'] = datetime.fromisoformat(data['created_at'])
        if 'updated_at' in data and data['updated_at']:
            data['updated_at'] = datetime.fromisoformat(data['updated_at'])
        return cls(**data)


class LogseqRedisCache:
    """
    Redis cache manager for Logseq graph data.

    Caching Strategies:
    - Relationships: 5-min TTL, LRU eviction, hash storage
    - Page metadata: 30-min TTL, write-through updates
    - Search results: 5-min TTL, lazy loading
    - Graph queries: 10-min TTL, pattern-based invalidation

    Performance Targets:
    - Cache hit rate: >80%
    - Query latency: <10ms (vs 50-100ms Neo4j)
    - Memory usage: <1GB for 10,000 pages
    """

    # TTL configurations (seconds)
    TTL_RELATIONSHIPS = 300      # 5 minutes
    TTL_PAGE_METADATA = 1800     # 30 minutes
    TTL_SEARCH_RESULTS = 300     # 5 minutes
    TTL_GRAPH_QUERY = 600        # 10 minutes

    # Key prefixes for namespace isolation
    PREFIX_REL = "logseq:rel"
    PREFIX_META = "logseq:meta"
    PREFIX_SEARCH = "logseq:search"
    PREFIX_GRAPH = "logseq:graph"
    PREFIX_METRICS = "logseq:metrics"

    def __init__(
        self,
        host: str = REDIS_HOST,
        port: int = REDIS_PORT,
        password: str = REDIS_PASSWORD,
        db: int = 1,  # Use separate DB from main cache
        max_connections: int = 50,
        max_memory_mb: int = 1024,  # 1GB limit
    ):
        """
        Initialize Logseq Redis cache.

        Args:
            host: Redis server hostname
            port: Redis server port
            password: Redis authentication password
            db: Redis database number (default: 1 for Logseq)
            max_connections: Max connections in pool
            max_memory_mb: Max memory usage in MB
        """
        self.host = host
        self.port = port
        self.db = db
        self.max_memory_mb = max_memory_mb

        # Connection pool
        self.pool = ConnectionPool(
            host=host,
            port=port,
            password=password if password else None,
            db=db,
            max_connections=max_connections,
            decode_responses=True,
        )

        self._client: Optional[aioredis.Redis] = None
        self._connected = False
        self._metrics = CacheMetrics()

    async def connect(self) -> None:
        """Establish Redis connection and configure memory policies"""
        if not self._connected:
            try:
                self._client = aioredis.Redis(connection_pool=self.pool)

                # Test connection
                await self._client.ping()

                # Configure LRU eviction policy
                await self._client.config_set(
                    'maxmemory',
                    f"{self.max_memory_mb}mb"
                )
                await self._client.config_set(
                    'maxmemory-policy',
                    'allkeys-lru'  # LRU eviction on all keys
                )

                self._connected = True
                logger.info(
                    f"Logseq Redis cache connected: {self.host}:{self.port} "
                    f"(DB {self.db}, max memory: {self.max_memory_mb}MB)"
                )

            except Exception as e:
                logger.error(f"Failed to connect to Redis: {e}")
                raise

    async def disconnect(self) -> None:
        """Close Redis connection"""
        if self._client:
            await self._client.close()
            await self.pool.disconnect()
            self._connected = False
            logger.info("Logseq Redis cache disconnected")

    async def __aenter__(self):
        """Async context manager entry"""
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        await self.disconnect()

    # ==================== Relationship Caching ====================

    def _make_rel_key(self, page_id: str) -> str:
        """Generate relationship cache key"""
        return f"{self.PREFIX_REL}:{page_id}"

    async def get_relationships(
        self,
        page_id: str,
        relationship_type: Optional[str] = None
    ) -> List[Relationship]:
        """
        Get cached relationships for a page.

        Args:
            page_id: Page UUID or ID
            relationship_type: Optional filter by relationship type

        Returns:
            List of relationships (empty if cache miss)
        """
        try:
            key = self._make_rel_key(page_id)

            # Get from hash
            if relationship_type:
                # Get specific relationship type
                data = await self._client.hget(key, relationship_type)
                if data:
                    self._metrics.hits += 1
                    self._metrics.total_requests += 1
                    relationships = json.loads(data)
                    return [Relationship.from_dict(r) for r in relationships]
            else:
                # Get all relationships
                data = await self._client.hgetall(key)
                if data:
                    self._metrics.hits += 1
                    self._metrics.total_requests += 1
                    all_relationships = []
                    for rel_data in data.values():
                        relationships = json.loads(rel_data)
                        all_relationships.extend(
                            [Relationship.from_dict(r) for r in relationships]
                        )
                    return all_relationships

            # Cache miss
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return []

        except Exception as e:
            logger.error(f"Error getting relationships from cache: {e}")
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return []

    async def set_relationships(
        self,
        page_id: str,
        relationships: List[Relationship],
        ttl: int = TTL_RELATIONSHIPS
    ) -> bool:
        """
        Cache relationships for a page.

        Args:
            page_id: Page UUID or ID
            relationships: List of relationships to cache
            ttl: Time-to-live in seconds

        Returns:
            True if successful
        """
        try:
            key = self._make_rel_key(page_id)

            # Group relationships by type for efficient retrieval
            rel_by_type: Dict[str, List[Dict[str, Any]]] = {}
            for rel in relationships:
                rel_type = rel.relationship_type
                if rel_type not in rel_by_type:
                    rel_by_type[rel_type] = []
                rel_by_type[rel_type].append(rel.to_dict())

            # Store as hash: relationship_type -> JSON array
            pipe = self._client.pipeline()
            for rel_type, rel_list in rel_by_type.items():
                pipe.hset(key, rel_type, json.dumps(rel_list))

            # Set TTL on main key
            pipe.expire(key, ttl)

            await pipe.execute()
            return True

        except Exception as e:
            logger.error(f"Error setting relationships in cache: {e}")
            return False

    # ==================== Page Metadata Caching ====================

    def _make_meta_key(self, page_uuid: str) -> str:
        """Generate page metadata cache key"""
        return f"{self.PREFIX_META}:{page_uuid}"

    async def get_page_metadata(self, page_uuid: str) -> Optional[Dict[str, Any]]:
        """
        Get cached page metadata.

        Args:
            page_uuid: Page UUID

        Returns:
            Page metadata dict or None if cache miss
        """
        try:
            key = self._make_meta_key(page_uuid)
            data = await self._client.get(key)

            if data:
                self._metrics.hits += 1
                self._metrics.total_requests += 1
                return json.loads(data)

            # Cache miss
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return None

        except Exception as e:
            logger.error(f"Error getting page metadata from cache: {e}")
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return None

    async def set_page_metadata(
        self,
        page_uuid: str,
        metadata: Dict[str, Any],
        ttl: int = TTL_PAGE_METADATA
    ) -> bool:
        """
        Cache page metadata (write-through strategy).

        Args:
            page_uuid: Page UUID
            metadata: Page metadata (title, tags, properties, etc.)
            ttl: Time-to-live in seconds

        Returns:
            True if successful
        """
        try:
            key = self._make_meta_key(page_uuid)

            # Add timestamp
            metadata['cached_at'] = datetime.utcnow().isoformat()

            await self._client.setex(
                key,
                ttl,
                json.dumps(metadata)
            )
            return True

        except Exception as e:
            logger.error(f"Error setting page metadata in cache: {e}")
            return False

    # ==================== Search Results Caching ====================

    def _make_search_key(self, query: str, filters: Optional[Dict] = None) -> str:
        """Generate search results cache key"""
        # Create stable hash from query and filters
        import hashlib

        key_parts = [query]
        if filters:
            key_parts.append(json.dumps(filters, sort_keys=True))

        key_str = ":".join(key_parts)
        key_hash = hashlib.md5(key_str.encode()).hexdigest()[:12]

        return f"{self.PREFIX_SEARCH}:{key_hash}"

    async def get_search_results(
        self,
        query: str,
        filters: Optional[Dict] = None
    ) -> Optional[List[Dict[str, Any]]]:
        """
        Get cached search results.

        Args:
            query: Search query string
            filters: Optional search filters

        Returns:
            Search results or None if cache miss
        """
        try:
            key = self._make_search_key(query, filters)
            data = await self._client.get(key)

            if data:
                self._metrics.hits += 1
                self._metrics.total_requests += 1
                return json.loads(data)

            # Cache miss
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return None

        except Exception as e:
            logger.error(f"Error getting search results from cache: {e}")
            self._metrics.misses += 1
            self._metrics.total_requests += 1
            return None

    async def set_search_results(
        self,
        query: str,
        results: List[Dict[str, Any]],
        filters: Optional[Dict] = None,
        ttl: int = TTL_SEARCH_RESULTS
    ) -> bool:
        """
        Cache search results (lazy loading strategy).

        Args:
            query: Search query string
            results: Search results to cache
            filters: Optional search filters
            ttl: Time-to-live in seconds

        Returns:
            True if successful
        """
        try:
            key = self._make_search_key(query, filters)

            cache_data = {
                'query': query,
                'filters': filters,
                'results': results,
                'cached_at': datetime.utcnow().isoformat(),
                'count': len(results)
            }

            await self._client.setex(
                key,
                ttl,
                json.dumps(cache_data)
            )
            return True

        except Exception as e:
            logger.error(f"Error setting search results in cache: {e}")
            return False

    # ==================== Cache Invalidation ====================

    async def invalidate(self, page_id: str) -> int:
        """
        Invalidate all cached data for a page.

        Called when page is updated/synced to ensure cache consistency.

        Args:
            page_id: Page UUID or ID

        Returns:
            Number of keys deleted
        """
        try:
            keys_to_delete = [
                self._make_rel_key(page_id),
                self._make_meta_key(page_id),
            ]

            # Delete relationship and metadata caches
            deleted = await self._client.delete(*keys_to_delete)

            # Clear all search results (they may include this page)
            search_pattern = f"{self.PREFIX_SEARCH}:*"
            search_keys = []

            cursor = 0
            while True:
                cursor, batch = await self._client.scan(
                    cursor,
                    match=search_pattern,
                    count=100
                )
                search_keys.extend(batch)
                if cursor == 0:
                    break

            if search_keys:
                deleted += await self._client.delete(*search_keys)

            logger.info(
                f"Invalidated cache for page {page_id}: {deleted} keys deleted"
            )
            return deleted

        except Exception as e:
            logger.error(f"Error invalidating cache for page {page_id}: {e}")
            return 0

    async def invalidate_pattern(self, pattern: str) -> int:
        """
        Invalidate all keys matching pattern.

        Args:
            pattern: Redis pattern (e.g., "logseq:rel:*")

        Returns:
            Number of keys deleted
        """
        try:
            keys = []
            cursor = 0

            while True:
                cursor, batch = await self._client.scan(
                    cursor,
                    match=pattern,
                    count=100
                )
                keys.extend(batch)
                if cursor == 0:
                    break

            if keys:
                deleted = await self._client.delete(*keys)
                logger.info(f"Invalidated {deleted} keys matching pattern: {pattern}")
                return deleted

            return 0

        except Exception as e:
            logger.error(f"Error invalidating pattern {pattern}: {e}")
            return 0

    async def clear_all(self) -> bool:
        """Clear all Logseq cache data"""
        try:
            patterns = [
                f"{self.PREFIX_REL}:*",
                f"{self.PREFIX_META}:*",
                f"{self.PREFIX_SEARCH}:*",
                f"{self.PREFIX_GRAPH}:*",
            ]

            total_deleted = 0
            for pattern in patterns:
                deleted = await self.invalidate_pattern(pattern)
                total_deleted += deleted

            logger.info(f"Cleared all Logseq cache: {total_deleted} keys deleted")
            return True

        except Exception as e:
            logger.error(f"Error clearing cache: {e}")
            return False

    # ==================== Cache Warming ====================

    async def warm_cache(
        self,
        page_ids: List[str],
        fetch_callback: Any  # Async function to fetch data
    ) -> int:
        """
        Pre-populate cache with frequently accessed pages.

        Args:
            page_ids: List of page IDs to warm
            fetch_callback: Async function to fetch data if not cached

        Returns:
            Number of pages warmed
        """
        warmed = 0

        try:
            for page_id in page_ids:
                # Check if already cached
                rel_key = self._make_rel_key(page_id)
                meta_key = self._make_meta_key(page_id)

                rel_exists = await self._client.exists(rel_key)
                meta_exists = await self._client.exists(meta_key)

                if not (rel_exists and meta_exists):
                    # Fetch and cache data
                    data = await fetch_callback(page_id)

                    if 'relationships' in data:
                        await self.set_relationships(
                            page_id,
                            data['relationships']
                        )

                    if 'metadata' in data:
                        await self.set_page_metadata(
                            page_id,
                            data['metadata']
                        )

                    warmed += 1

            logger.info(f"Warmed cache for {warmed}/{len(page_ids)} pages")
            return warmed

        except Exception as e:
            logger.error(f"Error warming cache: {e}")
            return warmed

    # ==================== Metrics & Monitoring ====================

    async def get_metrics(self) -> CacheMetrics:
        """
        Get current cache performance metrics.

        Returns:
            CacheMetrics with hit rate, memory usage, etc.
        """
        try:
            # Update memory usage
            info = await self._client.info('memory')
            memory_bytes = info.get('used_memory', 0)
            self._metrics.memory_usage_mb = memory_bytes / (1024 * 1024)

            # Get eviction stats
            stats = await self._client.info('stats')
            self._metrics.evictions = stats.get('evicted_keys', 0)

            return self._metrics

        except Exception as e:
            logger.error(f"Error getting cache metrics: {e}")
            return self._metrics

    async def log_metrics(self) -> None:
        """Log current cache metrics"""
        metrics = await self.get_metrics()

        logger.info(
            f"Logseq Cache Metrics: "
            f"Hit Rate: {metrics.hit_rate:.1f}% "
            f"({metrics.hits}/{metrics.total_requests} requests), "
            f"Memory: {metrics.memory_usage_mb:.2f}MB, "
            f"Evictions: {metrics.evictions}"
        )

    async def reset_metrics(self) -> None:
        """Reset metrics counters"""
        self._metrics = CacheMetrics()
        logger.info("Cache metrics reset")

    # ==================== Health Check ====================

    async def health_check(self) -> Dict[str, Any]:
        """
        Check cache health and performance.

        Returns:
            Health status dict with metrics and diagnostics
        """
        try:
            # Test connection
            await self._client.ping()

            # Get metrics
            metrics = await self.get_metrics()

            # Get memory info
            memory_info = await self._client.info('memory')

            # Calculate health score (0-100)
            health_score = 100.0

            # Penalize low hit rate
            if metrics.hit_rate < 80:
                health_score -= (80 - metrics.hit_rate) * 0.5

            # Penalize high memory usage
            memory_pct = (metrics.memory_usage_mb / self.max_memory_mb) * 100
            if memory_pct > 80:
                health_score -= (memory_pct - 80) * 0.3

            # Penalize high eviction rate
            if metrics.total_requests > 0:
                eviction_rate = (metrics.evictions / metrics.total_requests) * 100
                if eviction_rate > 5:
                    health_score -= (eviction_rate - 5) * 0.2

            health_score = max(0, min(100, health_score))

            return {
                'connected': True,
                'health_score': round(health_score, 1),
                'hit_rate': round(metrics.hit_rate, 1),
                'memory_usage_mb': round(metrics.memory_usage_mb, 2),
                'memory_limit_mb': self.max_memory_mb,
                'memory_usage_pct': round(memory_pct, 1),
                'total_requests': metrics.total_requests,
                'cache_hits': metrics.hits,
                'cache_misses': metrics.misses,
                'evictions': metrics.evictions,
                'redis_version': memory_info.get('redis_version'),
            }

        except Exception as e:
            logger.error(f"Cache health check failed: {e}")
            return {
                'connected': False,
                'health_score': 0,
                'error': str(e),
            }


# ==================== Global Cache Instance ====================

_logseq_cache_instance: Optional[LogseqRedisCache] = None


async def get_logseq_cache() -> LogseqRedisCache:
    """
    Get or create global Logseq cache instance.

    Returns:
        LogseqRedisCache instance
    """
    global _logseq_cache_instance

    if _logseq_cache_instance is None:
        _logseq_cache_instance = LogseqRedisCache()
        await _logseq_cache_instance.connect()

    return _logseq_cache_instance
