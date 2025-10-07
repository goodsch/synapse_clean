"""
Unit tests for Redis cache manager.

Tests cache operations, TTL, serialization, and error handling.
"""

import pytest
import asyncio
from datetime import timedelta
from unittest.mock import MagicMock, AsyncMock, patch

from src.cortex.core.redis_cache import (
    RedisCache,
    get_cache,
    make_cache_key,
    hash_args,
    cached,
)


@pytest.fixture
async def redis_cache():
    """Create Redis cache instance for testing."""
    cache = RedisCache(
        host="localhost",
        port=6379,
        db=1,  # Use separate DB for testing
        key_prefix="test:",
    )

    await cache.connect()

    yield cache

    # Cleanup
    await cache.clear_pattern("*")
    await cache.disconnect()


@pytest.mark.asyncio
class TestRedisCache:
    """Test Redis cache basic operations."""

    async def test_set_and_get(self, redis_cache):
        """Test basic set and get operations."""
        await redis_cache.set("test_key", "test_value")

        value = await redis_cache.get("test_key")

        assert value == "test_value"

    async def test_get_nonexistent_key(self, redis_cache):
        """Test getting non-existent key returns default."""
        value = await redis_cache.get("nonexistent", default="default_value")

        assert value == "default_value"

    async def test_set_with_ttl(self, redis_cache):
        """Test setting value with TTL."""
        await redis_cache.set("ttl_key", "ttl_value", ttl=1)

        # Value should exist immediately
        value = await redis_cache.get("ttl_key")
        assert value == "ttl_value"

        # Wait for TTL to expire
        await asyncio.sleep(1.5)

        value = await redis_cache.get("ttl_key")
        assert value is None

    async def test_set_with_timedelta_ttl(self, redis_cache):
        """Test setting value with timedelta TTL."""
        await redis_cache.set("td_key", "td_value", ttl=timedelta(seconds=2))

        value = await redis_cache.get("td_key")
        assert value == "td_value"

    async def test_delete(self, redis_cache):
        """Test deleting keys."""
        await redis_cache.set("delete_key", "delete_value")

        deleted = await redis_cache.delete("delete_key")
        assert deleted is True

        value = await redis_cache.get("delete_key")
        assert value is None

    async def test_exists(self, redis_cache):
        """Test checking key existence."""
        await redis_cache.set("exists_key", "exists_value")

        exists = await redis_cache.exists("exists_key")
        assert exists is True

        exists = await redis_cache.exists("nonexistent")
        assert exists is False

    async def test_ttl(self, redis_cache):
        """Test getting remaining TTL."""
        await redis_cache.set("ttl_test", "value", ttl=60)

        ttl = await redis_cache.ttl("ttl_test")
        assert 55 < ttl <= 60  # Should be close to 60

    async def test_serialize_deserialize(self, redis_cache):
        """Test serialization of complex data types."""
        complex_data = {
            "string": "value",
            "number": 42,
            "list": [1, 2, 3],
            "nested": {"a": 1, "b": 2},
        }

        await redis_cache.set("complex", complex_data)

        retrieved = await redis_cache.get("complex")

        assert retrieved == complex_data

    async def test_get_many(self, redis_cache):
        """Test getting multiple keys at once."""
        await redis_cache.set("key1", "value1")
        await redis_cache.set("key2", "value2")
        await redis_cache.set("key3", "value3")

        results = await redis_cache.get_many(["key1", "key2", "key3", "nonexistent"])

        assert results == {
            "key1": "value1",
            "key2": "value2",
            "key3": "value3",
            "nonexistent": None,
        }

    async def test_set_many(self, redis_cache):
        """Test setting multiple keys at once."""
        data = {
            "multi1": "value1",
            "multi2": "value2",
            "multi3": "value3",
        }

        success = await redis_cache.set_many(data)
        assert success is True

        value1 = await redis_cache.get("multi1")
        assert value1 == "value1"

    async def test_delete_many(self, redis_cache):
        """Test deleting multiple keys at once."""
        await redis_cache.set_many({
            "del1": "value1",
            "del2": "value2",
            "del3": "value3",
        })

        deleted = await redis_cache.delete_many(["del1", "del2", "del3"])
        assert deleted == 3

    async def test_clear_pattern(self, redis_cache):
        """Test clearing keys by pattern."""
        await redis_cache.set("pattern:key1", "value1")
        await redis_cache.set("pattern:key2", "value2")
        await redis_cache.set("other:key", "value3")

        deleted = await redis_cache.clear_pattern("pattern:*")
        assert deleted == 2

        # Pattern keys should be gone
        assert await redis_cache.get("pattern:key1") is None

        # Other key should remain
        assert await redis_cache.get("other:key") == "value3"

    async def test_increment(self, redis_cache):
        """Test incrementing numeric values."""
        await redis_cache.set("counter", 0)

        new_value = await redis_cache.increment("counter")
        assert new_value == 1

        new_value = await redis_cache.increment("counter", amount=5)
        assert new_value == 6

    async def test_decrement(self, redis_cache):
        """Test decrementing numeric values."""
        await redis_cache.set("counter", 10)

        new_value = await redis_cache.decrement("counter")
        assert new_value == 9

        new_value = await redis_cache.decrement("counter", amount=3)
        assert new_value == 6

    async def test_invalidate_cache(self, redis_cache):
        """Test cache invalidation."""
        # Set up test data
        await redis_cache.set_many({
            "user:1:profile": "data1",
            "user:1:settings": "data2",
            "user:2:profile": "data3",
            "other:key": "data4",
        })

        # Invalidate user:1:* keys
        deleted = await redis_cache.invalidate_cache(
            patterns=["user:1:*"]
        )
        assert deleted == 2

        # user:1 keys should be gone
        assert await redis_cache.get("user:1:profile") is None

        # user:2 and other keys should remain
        assert await redis_cache.get("user:2:profile") == "data3"
        assert await redis_cache.get("other:key") == "data4"

    async def test_health_check(self, redis_cache):
        """Test health check."""
        health = await redis_cache.health_check()

        assert health["connected"] is True
        assert "redis_version" in health


class TestCacheHelpers:
    """Test cache helper functions."""

    def test_make_cache_key(self):
        """Test cache key generation."""
        key = make_cache_key("api", "karakeep", "bookmarks", "123")
        assert key == "api:karakeep:bookmarks:123"

        # With version
        key = make_cache_key("api", "users", version="v2")
        assert key == "api:users:vv2"

    def test_hash_args(self):
        """Test argument hashing."""
        hash1 = hash_args("arg1", "arg2", kwarg1="value1")
        hash2 = hash_args("arg1", "arg2", kwarg1="value1")
        hash3 = hash_args("arg1", "arg2", kwarg1="different")

        # Same args should produce same hash
        assert hash1 == hash2

        # Different args should produce different hash
        assert hash1 != hash3


@pytest.mark.asyncio
class TestCachedDecorator:
    """Test cached decorator."""

    async def test_cached_function(self, redis_cache):
        """Test caching function results."""
        call_count = 0

        @cached(ttl=60, key_prefix="test")
        async def expensive_function(arg1: str, arg2: int):
            nonlocal call_count
            call_count += 1
            return f"{arg1}:{arg2}"

        # First call - cache miss
        result1 = await expensive_function("test", 42)
        assert result1 == "test:42"
        assert call_count == 1

        # Second call - cache hit
        result2 = await expensive_function("test", 42)
        assert result2 == "test:42"
        assert call_count == 1  # Should not increment

        # Different args - cache miss
        result3 = await expensive_function("other", 99)
        assert result3 == "other:99"
        assert call_count == 2
