"""
Unit tests for rate limiter.

Tests token bucket, sliding window, and fixed window algorithms.
"""

import pytest
import asyncio
import time
from datetime import timedelta

from src.cortex.core.rate_limiter import (
    RateLimiter,
    RateLimitConfig,
    RateLimitStrategy,
    RateLimitResult,
    get_rate_limit_config,
)
from src.cortex.core.redis_cache import RedisCache


@pytest.fixture
async def rate_limiter():
    """Create rate limiter instance for testing."""
    cache = RedisCache(
        host="localhost",
        port=6379,
        db=2,  # Use separate DB for testing
        key_prefix="test:",
    )

    await cache.connect()

    limiter = RateLimiter(cache=cache)

    yield limiter

    # Cleanup
    await cache.clear_pattern("*")
    await cache.disconnect()


@pytest.mark.asyncio
class TestTokenBucketAlgorithm:
    """Test token bucket rate limiting."""

    async def test_allows_requests_within_limit(self, rate_limiter):
        """Test that requests within limit are allowed."""
        config = RateLimitConfig(
            max_requests=5,
            window_seconds=60,
            strategy=RateLimitStrategy.TOKEN_BUCKET,
        )

        # First 5 requests should be allowed
        for i in range(5):
            result = await rate_limiter.check_token_bucket(
                identifier="test_user",
                config=config,
                scope="test",
            )

            assert result.allowed is True
            assert result.remaining >= 0

    async def test_blocks_requests_exceeding_limit(self, rate_limiter):
        """Test that requests exceeding limit are blocked."""
        config = RateLimitConfig(
            max_requests=3,
            window_seconds=60,
            strategy=RateLimitStrategy.TOKEN_BUCKET,
            burst_size=3,
        )

        # Use up all tokens
        for _ in range(3):
            result = await rate_limiter.check_token_bucket(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Next request should be blocked
        result = await rate_limiter.check_token_bucket(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is False
        assert result.retry_after is not None

    async def test_token_refill(self, rate_limiter):
        """Test that tokens refill over time."""
        config = RateLimitConfig(
            max_requests=2,
            window_seconds=2,  # 1 token per second
            strategy=RateLimitStrategy.TOKEN_BUCKET,
            burst_size=2,
        )

        # Use up all tokens
        for _ in range(2):
            result = await rate_limiter.check_token_bucket(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Wait for one token to refill
        await asyncio.sleep(1.1)

        # Should be able to make one more request
        result = await rate_limiter.check_token_bucket(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is True

    async def test_burst_capacity(self, rate_limiter):
        """Test burst capacity allows temporary spikes."""
        config = RateLimitConfig(
            max_requests=5,
            window_seconds=60,
            strategy=RateLimitStrategy.TOKEN_BUCKET,
            burst_size=10,  # Larger burst size
        )

        # Should allow burst up to burst_size
        for i in range(10):
            result = await rate_limiter.check_token_bucket(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True


@pytest.mark.asyncio
class TestSlidingWindowAlgorithm:
    """Test sliding window rate limiting."""

    async def test_allows_requests_within_window(self, rate_limiter):
        """Test requests within sliding window."""
        config = RateLimitConfig(
            max_requests=5,
            window_seconds=2,
            strategy=RateLimitStrategy.SLIDING_WINDOW,
        )

        # First 5 requests should be allowed
        for i in range(5):
            result = await rate_limiter.check_sliding_window(
                identifier="test_user",
                config=config,
                scope="test",
            )

            assert result.allowed is True

    async def test_blocks_requests_exceeding_window(self, rate_limiter):
        """Test blocking when window limit exceeded."""
        config = RateLimitConfig(
            max_requests=3,
            window_seconds=2,
            strategy=RateLimitStrategy.SLIDING_WINDOW,
        )

        # Use up limit
        for _ in range(3):
            result = await rate_limiter.check_sliding_window(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Next request should be blocked
        result = await rate_limiter.check_sliding_window(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is False

    async def test_window_slides_over_time(self, rate_limiter):
        """Test that window slides as old requests expire."""
        config = RateLimitConfig(
            max_requests=2,
            window_seconds=1,
            strategy=RateLimitStrategy.SLIDING_WINDOW,
        )

        # Use up limit
        for _ in range(2):
            result = await rate_limiter.check_sliding_window(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Wait for window to slide
        await asyncio.sleep(1.1)

        # Should be able to make more requests
        result = await rate_limiter.check_sliding_window(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is True


@pytest.mark.asyncio
class TestFixedWindowAlgorithm:
    """Test fixed window rate limiting."""

    async def test_allows_requests_in_window(self, rate_limiter):
        """Test requests within fixed window."""
        config = RateLimitConfig(
            max_requests=5,
            window_seconds=60,
            strategy=RateLimitStrategy.FIXED_WINDOW,
        )

        # All 5 requests should be allowed
        for i in range(5):
            result = await rate_limiter.check_fixed_window(
                identifier="test_user",
                config=config,
                scope="test",
            )

            assert result.allowed is True

    async def test_blocks_after_limit(self, rate_limiter):
        """Test blocking after window limit reached."""
        config = RateLimitConfig(
            max_requests=3,
            window_seconds=60,
            strategy=RateLimitStrategy.FIXED_WINDOW,
        )

        # Use up limit
        for _ in range(3):
            result = await rate_limiter.check_fixed_window(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Next request should be blocked
        result = await rate_limiter.check_fixed_window(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is False

    async def test_window_reset(self, rate_limiter):
        """Test that counter resets in new window."""
        config = RateLimitConfig(
            max_requests=2,
            window_seconds=1,
            strategy=RateLimitStrategy.FIXED_WINDOW,
        )

        # Use up limit
        for _ in range(2):
            result = await rate_limiter.check_fixed_window(
                identifier="test_user",
                config=config,
                scope="test",
            )
            assert result.allowed is True

        # Wait for new window
        await asyncio.sleep(1.1)

        # Should have fresh limit
        result = await rate_limiter.check_fixed_window(
            identifier="test_user",
            config=config,
            scope="test",
        )

        assert result.allowed is True


@pytest.mark.asyncio
class TestRateLimiter:
    """Test unified rate limiter interface."""

    async def test_check_limit_dispatches_correctly(self, rate_limiter):
        """Test that check_limit uses correct strategy."""
        configs = [
            RateLimitConfig(5, 60, RateLimitStrategy.TOKEN_BUCKET),
            RateLimitConfig(5, 60, RateLimitStrategy.SLIDING_WINDOW),
            RateLimitConfig(5, 60, RateLimitStrategy.FIXED_WINDOW),
        ]

        for i, config in enumerate(configs):
            result = await rate_limiter.check_limit(
                identifier=f"user_{i}",
                config=config,
                scope="test",
            )

            assert result.allowed is True
            assert isinstance(result, RateLimitResult)

    async def test_reset_limit(self, rate_limiter):
        """Test resetting rate limits."""
        config = RateLimitConfig(2, 60, RateLimitStrategy.TOKEN_BUCKET)

        # Use up limit
        for _ in range(2):
            await rate_limiter.check_limit("test_user", config, "test")

        # Reset limit
        reset = await rate_limiter.reset_limit("test_user", "test")
        assert reset is True

        # Should be able to make requests again
        result = await rate_limiter.check_limit("test_user", config, "test")
        assert result.allowed is True

    async def test_different_scopes_independent(self, rate_limiter):
        """Test that different scopes have independent limits."""
        config = RateLimitConfig(1, 60, RateLimitStrategy.TOKEN_BUCKET)

        # Use up limit in scope1
        result1 = await rate_limiter.check_limit("user", config, "scope1")
        assert result1.allowed is True

        result2 = await rate_limiter.check_limit("user", config, "scope1")
        assert result2.allowed is False

        # Should still be able to use scope2
        result3 = await rate_limiter.check_limit("user", config, "scope2")
        assert result3.allowed is True


class TestRateLimitResult:
    """Test RateLimitResult class."""

    def test_headers_generation(self):
        """Test HTTP header generation."""
        result = RateLimitResult(
            allowed=True,
            remaining=5,
            reset_at=1234567890,
            retry_after=None,
        )

        headers = result.headers

        assert "X-RateLimit-Limit" in headers
        assert "X-RateLimit-Remaining" in headers
        assert "X-RateLimit-Reset" in headers
        assert headers["X-RateLimit-Remaining"] == "5"

    def test_headers_with_retry_after(self):
        """Test headers include Retry-After when blocked."""
        result = RateLimitResult(
            allowed=False,
            remaining=0,
            reset_at=1234567890,
            retry_after=60,
        )

        headers = result.headers

        assert "Retry-After" in headers
        assert headers["Retry-After"] == "60"


class TestRateLimitConfigurations:
    """Test predefined rate limit configurations."""

    def test_get_rate_limit_config(self):
        """Test getting predefined configurations."""
        config = get_rate_limit_config("api:default")

        assert isinstance(config, RateLimitConfig)
        assert config.max_requests > 0
        assert config.window_seconds > 0

    def test_karakeep_specific_configs(self):
        """Test Karakeep-specific configurations exist."""
        configs = [
            "api:karakeep:list",
            "api:karakeep:search",
            "api:karakeep:ingest",
            "api:karakeep:sync",
        ]

        for config_key in configs:
            config = get_rate_limit_config(config_key)
            assert isinstance(config, RateLimitConfig)

    def test_fallback_to_default(self):
        """Test fallback to default for unknown configs."""
        config = get_rate_limit_config("nonexistent:config")

        # Should return default config
        default_config = get_rate_limit_config("api:default")
        assert config.max_requests == default_config.max_requests
