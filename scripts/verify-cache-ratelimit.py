#!/usr/bin/env python3
"""
Verification Script for Redis Caching and Rate Limiting

Tests all components to ensure correct implementation:
- Redis connection and health
- Cache operations
- Rate limiting algorithms
- Middleware integration
- Karakeep cached client

Usage:
    python scripts/verify-cache-ratelimit.py
"""

import asyncio
import sys
from datetime import timedelta
from pathlib import Path

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))


async def test_redis_connection():
    """Test Redis connection and health."""
    print("\n[1/6] Testing Redis Connection...")

    try:
        from cortex.core.redis_cache import RedisCache

        async with RedisCache() as cache:
            health = await cache.health_check()

            if health.get("connected"):
                print(f"  ✅ Connected to Redis {health.get('redis_version')}")
                print(f"  ✅ Uptime: {health.get('uptime_seconds')}s")
                return True
            else:
                print(f"  ❌ Connection failed: {health.get('error')}")
                return False

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def test_cache_operations():
    """Test basic cache operations."""
    print("\n[2/6] Testing Cache Operations...")

    try:
        from cortex.core.redis_cache import RedisCache

        async with RedisCache(key_prefix="test:verify:") as cache:
            # Test set/get
            await cache.set("test_key", "test_value", ttl=60)
            value = await cache.get("test_key")

            if value == "test_value":
                print("  ✅ Set/Get working")
            else:
                print(f"  ❌ Set/Get failed: got {value}")
                return False

            # Test complex data
            data = {"nested": {"key": "value"}, "list": [1, 2, 3]}
            await cache.set("complex", data, ttl=60)
            retrieved = await cache.get("complex")

            if retrieved == data:
                print("  ✅ JSON serialization working")
            else:
                print(f"  ❌ Serialization failed")
                return False

            # Test batch operations
            await cache.set_many(
                {"batch1": "value1", "batch2": "value2", "batch3": "value3"},
                ttl=60,
            )
            batch_result = await cache.get_many(["batch1", "batch2", "batch3"])

            if len(batch_result) == 3 and batch_result["batch1"] == "value1":
                print("  ✅ Batch operations working")
            else:
                print(f"  ❌ Batch operations failed")
                return False

            # Test pattern clearing
            deleted = await cache.clear_pattern("batch*")
            if deleted == 3:
                print("  ✅ Pattern clearing working")
            else:
                print(f"  ❌ Pattern clearing failed: deleted {deleted}")
                return False

            # Cleanup
            await cache.clear_pattern("*")

            return True

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def test_rate_limiter():
    """Test rate limiting algorithms."""
    print("\n[3/6] Testing Rate Limiter...")

    try:
        from cortex.core.rate_limiter import (
            RateLimiter,
            RateLimitConfig,
            RateLimitStrategy,
        )
        from cortex.core.redis_cache import RedisCache

        cache = RedisCache(key_prefix="test:verify:")
        await cache.connect()

        limiter = RateLimiter(cache=cache)

        # Test token bucket
        config = RateLimitConfig(
            max_requests=5, window_seconds=60, strategy=RateLimitStrategy.TOKEN_BUCKET
        )

        results = []
        for i in range(7):
            result = await limiter.check_limit(
                identifier="test_user", config=config, scope="test"
            )
            results.append(result.allowed)

        if results[:5].count(True) == 5 and results[5:].count(False) == 2:
            print("  ✅ Token bucket algorithm working")
        else:
            print(f"  ❌ Token bucket failed: {results}")
            await cache.disconnect()
            return False

        # Test sliding window
        await limiter.reset_limit("test_user2", "test")
        config.strategy = RateLimitStrategy.SLIDING_WINDOW

        result = await limiter.check_limit("test_user2", config, "test")
        if result.allowed:
            print("  ✅ Sliding window algorithm working")
        else:
            print("  ❌ Sliding window failed")
            await cache.disconnect()
            return False

        # Test fixed window
        await limiter.reset_limit("test_user3", "test")
        config.strategy = RateLimitStrategy.FIXED_WINDOW

        result = await limiter.check_limit("test_user3", config, "test")
        if result.allowed:
            print("  ✅ Fixed window algorithm working")
        else:
            print("  ❌ Fixed window failed")
            await cache.disconnect()
            return False

        # Cleanup
        await cache.clear_pattern("*")
        await cache.disconnect()

        return True

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def test_cache_decorator():
    """Test @cached decorator."""
    print("\n[4/6] Testing @cached Decorator...")

    try:
        from cortex.core.redis_cache import cached, RedisCache

        # Clear any existing cache
        async with RedisCache(key_prefix="test:verify:") as cache:
            await cache.clear_pattern("*")

        call_count = 0

        @cached(ttl=60, key_prefix="test:verify:cache")
        async def test_function(arg):
            nonlocal call_count
            call_count += 1
            return f"result_{arg}"

        # First call - cache miss
        result1 = await test_function("test")
        if call_count == 1:
            print("  ✅ Cache miss incremented call count")
        else:
            print(f"  ❌ Cache miss failed: call_count={call_count}")
            return False

        # Second call - cache hit
        result2 = await test_function("test")
        if call_count == 1 and result1 == result2:
            print("  ✅ Cache hit returned cached result")
        else:
            print(f"  ❌ Cache hit failed: call_count={call_count}")
            return False

        # Different args - cache miss
        result3 = await test_function("different")
        if call_count == 2:
            print("  ✅ Different args triggered cache miss")
        else:
            print(f"  ❌ Different args failed: call_count={call_count}")
            return False

        # Cleanup
        async with RedisCache(key_prefix="test:verify:") as cache:
            await cache.clear_pattern("*")

        return True

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def test_rate_limit_configs():
    """Test predefined rate limit configurations."""
    print("\n[5/6] Testing Rate Limit Configurations...")

    try:
        from cortex.core.rate_limiter import get_rate_limit_config, RATE_LIMITS

        configs_to_test = [
            "api:default",
            "api:karakeep:list",
            "api:karakeep:search",
            "api:karakeep:ingest",
            "api:karakeep:sync",
        ]

        for config_key in configs_to_test:
            config = get_rate_limit_config(config_key)
            if config and config.max_requests > 0:
                print(
                    f"  ✅ {config_key}: {config.max_requests} req/{config.window_seconds}s"
                )
            else:
                print(f"  ❌ {config_key} configuration missing")
                return False

        print(f"  ✅ Total configurations: {len(RATE_LIMITS)}")
        return True

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def test_cached_client():
    """Test cached Karakeep client (without actual API calls)."""
    print("\n[6/6] Testing Cached Karakeep Client...")

    try:
        # Just verify imports and class structure
        from integrations.karakeep_cached import CachedKarakeepClient

        # Check methods exist
        methods = [
            "get_bookmarks",
            "get_bookmark_by_id",
            "search_bookmarks",
            "get_tags",
            "get_lists",
            "invalidate_cache",
            "enable_cache",
            "disable_cache",
        ]

        for method in methods:
            if not hasattr(CachedKarakeepClient, method):
                print(f"  ❌ Missing method: {method}")
                return False

        print(f"  ✅ All {len(methods)} methods present")
        print("  ✅ Cached client structure valid")
        return True

    except Exception as e:
        print(f"  ❌ Error: {e}")
        return False


async def main():
    """Run all verification tests."""
    print("=" * 60)
    print("Redis Caching & Rate Limiting Verification")
    print("=" * 60)

    tests = [
        test_redis_connection,
        test_cache_operations,
        test_rate_limiter,
        test_cache_decorator,
        test_rate_limit_configs,
        test_cached_client,
    ]

    results = []
    for test in tests:
        result = await test()
        results.append(result)

    print("\n" + "=" * 60)
    print("Summary")
    print("=" * 60)

    passed = sum(results)
    total = len(results)

    print(f"\nTests Passed: {passed}/{total}")

    if passed == total:
        print("\n✅ All tests passed! Implementation verified.")
        return 0
    else:
        print(f"\n❌ {total - passed} test(s) failed. Check output above.")
        return 1


if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
