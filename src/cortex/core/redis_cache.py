"""
Redis Cache Manager for Synapse Cortex

Provides async caching operations with TTL, connection pooling, and error handling.
Supports response caching, rate limiting data, and cache invalidation strategies.
"""

import json
import hashlib
import asyncio
from typing import Any, Optional, Dict, List, Callable, Union
from datetime import timedelta
from functools import wraps
import logging

import redis.asyncio as aioredis
from redis.asyncio.connection import ConnectionPool

from .config import REDIS_HOST, REDIS_PORT, REDIS_PASSWORD


logger = logging.getLogger(__name__)


class RedisCache:
    """
    Async Redis cache manager with connection pooling and advanced features.

    Features:
    - Connection pooling for optimal performance
    - Configurable TTL (time-to-live) for cache entries
    - JSON serialization for complex data types
    - Cache key prefixing for namespace isolation
    - Batch operations support
    - Cache invalidation patterns
    - Error handling with fallback behavior
    """

    def __init__(
        self,
        host: str = REDIS_HOST,
        port: int = REDIS_PORT,
        password: str = REDIS_PASSWORD,
        db: int = 0,
        max_connections: int = 50,
        decode_responses: bool = True,
        key_prefix: str = "synapse:",
    ):
        """
        Initialize Redis cache manager.

        Args:
            host: Redis server hostname
            port: Redis server port
            password: Redis authentication password
            db: Redis database number
            max_connections: Maximum connections in pool
            decode_responses: Decode responses to strings
            key_prefix: Prefix for all cache keys (namespace isolation)
        """
        self.host = host
        self.port = port
        self.password = password
        self.db = db
        self.key_prefix = key_prefix
        self.decode_responses = decode_responses

        # Connection pool configuration
        self.pool = ConnectionPool(
            host=host,
            port=port,
            password=password if password else None,
            db=db,
            max_connections=max_connections,
            decode_responses=decode_responses,
        )

        self._client: Optional[aioredis.Redis] = None
        self._connected = False

    async def connect(self) -> None:
        """Establish Redis connection."""
        if not self._connected:
            try:
                self._client = aioredis.Redis(connection_pool=self.pool)
                # Test connection
                await self._client.ping()
                self._connected = True
                logger.info(f"Connected to Redis at {self.host}:{self.port}")
            except Exception as e:
                logger.error(f"Failed to connect to Redis: {e}")
                raise

    async def disconnect(self) -> None:
        """Close Redis connection and cleanup pool."""
        if self._client:
            await self._client.close()
            await self.pool.disconnect()
            self._connected = False
            logger.info("Disconnected from Redis")

    async def __aenter__(self):
        """Async context manager entry."""
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit."""
        await self.disconnect()

    def _make_key(self, key: str) -> str:
        """
        Create full cache key with prefix.

        Args:
            key: Base cache key

        Returns:
            Full cache key with namespace prefix
        """
        return f"{self.key_prefix}{key}"

    def _serialize(self, value: Any) -> str:
        """
        Serialize value for storage.

        Args:
            value: Value to serialize

        Returns:
            JSON string representation
        """
        return json.dumps(value, default=str)

    def _deserialize(self, value: Optional[str]) -> Any:
        """
        Deserialize value from storage.

        Args:
            value: JSON string to deserialize

        Returns:
            Deserialized Python object
        """
        if value is None:
            return None

        try:
            return json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value

    # ==================== Basic Operations ====================

    async def get(self, key: str, default: Any = None) -> Any:
        """
        Get value from cache.

        Args:
            key: Cache key
            default: Default value if key not found

        Returns:
            Cached value or default
        """
        try:
            full_key = self._make_key(key)
            value = await self._client.get(full_key)

            if value is None:
                return default

            return self._deserialize(value)

        except Exception as e:
            logger.error(f"Cache get error for key {key}: {e}")
            return default

    async def set(
        self,
        key: str,
        value: Any,
        ttl: Optional[Union[int, timedelta]] = None,
    ) -> bool:
        """
        Set value in cache with optional TTL.

        Args:
            key: Cache key
            value: Value to cache
            ttl: Time-to-live in seconds or timedelta

        Returns:
            True if successful, False otherwise
        """
        try:
            full_key = self._make_key(key)
            serialized = self._serialize(value)

            if ttl is None:
                await self._client.set(full_key, serialized)
            else:
                # Convert timedelta to seconds
                if isinstance(ttl, timedelta):
                    ttl = int(ttl.total_seconds())

                await self._client.setex(full_key, ttl, serialized)

            return True

        except Exception as e:
            logger.error(f"Cache set error for key {key}: {e}")
            return False

    async def delete(self, key: str) -> bool:
        """
        Delete key from cache.

        Args:
            key: Cache key to delete

        Returns:
            True if key was deleted, False otherwise
        """
        try:
            full_key = self._make_key(key)
            result = await self._client.delete(full_key)
            return result > 0

        except Exception as e:
            logger.error(f"Cache delete error for key {key}: {e}")
            return False

    async def exists(self, key: str) -> bool:
        """
        Check if key exists in cache.

        Args:
            key: Cache key to check

        Returns:
            True if key exists, False otherwise
        """
        try:
            full_key = self._make_key(key)
            result = await self._client.exists(full_key)
            return result > 0

        except Exception as e:
            logger.error(f"Cache exists error for key {key}: {e}")
            return False

    async def ttl(self, key: str) -> int:
        """
        Get remaining TTL for key.

        Args:
            key: Cache key

        Returns:
            Remaining seconds (-1 if no TTL, -2 if key doesn't exist)
        """
        try:
            full_key = self._make_key(key)
            return await self._client.ttl(full_key)

        except Exception as e:
            logger.error(f"Cache TTL error for key {key}: {e}")
            return -2

    # ==================== Advanced Operations ====================

    async def get_many(self, keys: List[str]) -> Dict[str, Any]:
        """
        Get multiple values at once.

        Args:
            keys: List of cache keys

        Returns:
            Dict mapping keys to values
        """
        try:
            full_keys = [self._make_key(k) for k in keys]
            values = await self._client.mget(full_keys)

            result = {}
            for key, value in zip(keys, values):
                result[key] = self._deserialize(value)

            return result

        except Exception as e:
            logger.error(f"Cache get_many error: {e}")
            return {k: None for k in keys}

    async def set_many(
        self,
        mapping: Dict[str, Any],
        ttl: Optional[Union[int, timedelta]] = None,
    ) -> bool:
        """
        Set multiple key-value pairs at once.

        Args:
            mapping: Dict of key-value pairs
            ttl: Optional TTL for all keys

        Returns:
            True if all operations succeeded
        """
        try:
            # Prepare data
            pipe = self._client.pipeline()

            for key, value in mapping.items():
                full_key = self._make_key(key)
                serialized = self._serialize(value)

                if ttl is None:
                    pipe.set(full_key, serialized)
                else:
                    if isinstance(ttl, timedelta):
                        ttl = int(ttl.total_seconds())
                    pipe.setex(full_key, ttl, serialized)

            await pipe.execute()
            return True

        except Exception as e:
            logger.error(f"Cache set_many error: {e}")
            return False

    async def delete_many(self, keys: List[str]) -> int:
        """
        Delete multiple keys at once.

        Args:
            keys: List of keys to delete

        Returns:
            Number of keys deleted
        """
        try:
            full_keys = [self._make_key(k) for k in keys]
            return await self._client.delete(*full_keys)

        except Exception as e:
            logger.error(f"Cache delete_many error: {e}")
            return 0

    async def clear_pattern(self, pattern: str) -> int:
        """
        Delete all keys matching pattern.

        Args:
            pattern: Redis pattern (e.g., "user:*", "cache:api:*")

        Returns:
            Number of keys deleted
        """
        try:
            full_pattern = self._make_key(pattern)
            keys = []

            # Scan for matching keys
            cursor = 0
            while True:
                cursor, batch = await self._client.scan(
                    cursor, match=full_pattern, count=100
                )
                keys.extend(batch)

                if cursor == 0:
                    break

            # Delete matched keys
            if keys:
                return await self._client.delete(*keys)

            return 0

        except Exception as e:
            logger.error(f"Cache clear_pattern error for pattern {pattern}: {e}")
            return 0

    async def increment(self, key: str, amount: int = 1) -> int:
        """
        Increment numeric value atomically.

        Args:
            key: Cache key
            amount: Amount to increment by

        Returns:
            New value after increment
        """
        try:
            full_key = self._make_key(key)
            return await self._client.incrby(full_key, amount)

        except Exception as e:
            logger.error(f"Cache increment error for key {key}: {e}")
            raise

    async def decrement(self, key: str, amount: int = 1) -> int:
        """
        Decrement numeric value atomically.

        Args:
            key: Cache key
            amount: Amount to decrement by

        Returns:
            New value after decrement
        """
        try:
            full_key = self._make_key(key)
            return await self._client.decrby(full_key, amount)

        except Exception as e:
            logger.error(f"Cache decrement error for key {key}: {e}")
            raise

    # ==================== Cache Invalidation ====================

    async def invalidate_cache(
        self,
        patterns: Optional[List[str]] = None,
        keys: Optional[List[str]] = None,
    ) -> int:
        """
        Invalidate cache entries by patterns and/or specific keys.

        Args:
            patterns: List of key patterns to match
            keys: List of specific keys to delete

        Returns:
            Total number of keys deleted
        """
        total_deleted = 0

        # Clear pattern matches
        if patterns:
            for pattern in patterns:
                deleted = await self.clear_pattern(pattern)
                total_deleted += deleted
                logger.info(f"Invalidated {deleted} keys matching pattern: {pattern}")

        # Clear specific keys
        if keys:
            deleted = await self.delete_many(keys)
            total_deleted += deleted
            logger.info(f"Invalidated {deleted} specific keys")

        return total_deleted

    # ==================== Health Check ====================

    async def health_check(self) -> Dict[str, Any]:
        """
        Check Redis connection health.

        Returns:
            Dict with health status information
        """
        try:
            # Test ping
            await self._client.ping()

            # Get server info
            info = await self._client.info("server")

            return {
                "connected": True,
                "host": self.host,
                "port": self.port,
                "redis_version": info.get("redis_version"),
                "uptime_seconds": info.get("uptime_in_seconds"),
            }

        except Exception as e:
            logger.error(f"Redis health check failed: {e}")
            return {
                "connected": False,
                "error": str(e),
            }


# ==================== Global Cache Instance ====================

_cache_instance: Optional[RedisCache] = None


async def get_cache() -> RedisCache:
    """
    Get or create global cache instance.

    Returns:
        RedisCache instance
    """
    global _cache_instance

    if _cache_instance is None:
        _cache_instance = RedisCache()
        await _cache_instance.connect()

    return _cache_instance


def make_cache_key(*parts: str, version: Optional[str] = None) -> str:
    """
    Generate consistent cache key from parts.

    Args:
        *parts: Key components
        version: Optional version string

    Returns:
        Cache key string

    Example:
        make_cache_key("api", "karakeep", "bookmarks", "123")
        # Returns: "api:karakeep:bookmarks:123"
    """
    key = ":".join(str(p) for p in parts if p)

    if version:
        key = f"{key}:v{version}"

    return key


def hash_args(*args, **kwargs) -> str:
    """
    Create hash from function arguments for cache key.

    Args:
        *args: Positional arguments
        **kwargs: Keyword arguments

    Returns:
        MD5 hash of arguments
    """
    # Create stable representation
    arg_str = json.dumps({
        "args": args,
        "kwargs": sorted(kwargs.items())
    }, sort_keys=True, default=str)

    # Return hash
    return hashlib.md5(arg_str.encode()).hexdigest()[:12]


# ==================== Cache Decorator ====================

def cached(
    ttl: Union[int, timedelta] = 300,
    key_prefix: str = "cache",
    key_builder: Optional[Callable] = None,
) -> Callable:
    """
    Decorator for caching async function results.

    Args:
        ttl: Cache TTL in seconds or timedelta
        key_prefix: Prefix for cache keys
        key_builder: Optional custom key builder function

    Returns:
        Decorated function

    Example:
        @cached(ttl=600, key_prefix="api:karakeep")
        async def get_bookmarks(limit: int = 50):
            # Expensive operation
            return await client.get_bookmarks(limit=limit)
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Get cache instance
            cache = await get_cache()

            # Build cache key
            if key_builder:
                cache_key = key_builder(*args, **kwargs)
            else:
                # Default: use function name and hashed args
                func_name = f"{func.__module__}.{func.__name__}"
                arg_hash = hash_args(*args, **kwargs)
                cache_key = make_cache_key(key_prefix, func_name, arg_hash)

            # Try to get from cache
            cached_result = await cache.get(cache_key)
            if cached_result is not None:
                logger.debug(f"Cache HIT for key: {cache_key}")
                return cached_result

            # Cache miss - execute function
            logger.debug(f"Cache MISS for key: {cache_key}")
            result = await func(*args, **kwargs)

            # Store in cache
            await cache.set(cache_key, result, ttl=ttl)

            return result

        return wrapper
    return decorator
