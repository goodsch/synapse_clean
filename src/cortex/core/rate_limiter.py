"""
Redis-based Rate Limiter for Synapse Cortex

Implements token bucket and sliding window rate limiting algorithms.
Supports per-user, per-IP, per-endpoint, and per-API-token rate limits.
"""

import time
import asyncio
from typing import Optional, Tuple, Dict, Any
from datetime import datetime, timedelta
from dataclasses import dataclass
from enum import Enum
import logging

from .redis_cache import RedisCache, get_cache, make_cache_key


logger = logging.getLogger(__name__)


class RateLimitStrategy(Enum):
    """Rate limiting strategies"""
    TOKEN_BUCKET = "token_bucket"
    SLIDING_WINDOW = "sliding_window"
    FIXED_WINDOW = "fixed_window"


@dataclass
class RateLimitConfig:
    """
    Rate limit configuration.

    Attributes:
        max_requests: Maximum requests allowed
        window_seconds: Time window in seconds
        strategy: Rate limiting strategy
        burst_size: Maximum burst size (for token bucket)
    """
    max_requests: int
    window_seconds: int
    strategy: RateLimitStrategy = RateLimitStrategy.TOKEN_BUCKET
    burst_size: Optional[int] = None

    def __post_init__(self):
        """Set default burst size to max_requests if not specified."""
        if self.burst_size is None:
            self.burst_size = self.max_requests


@dataclass
class RateLimitResult:
    """
    Result of rate limit check.

    Attributes:
        allowed: Whether request is allowed
        remaining: Requests remaining in window
        reset_at: Unix timestamp when limit resets
        retry_after: Seconds to wait before retry (if blocked)
    """
    allowed: bool
    remaining: int
    reset_at: int
    retry_after: Optional[int] = None

    @property
    def headers(self) -> Dict[str, str]:
        """
        Generate rate limit headers for HTTP response.

        Returns:
            Dict of X-RateLimit-* headers
        """
        headers = {
            "X-RateLimit-Limit": str(self.remaining + (0 if self.allowed else 1)),
            "X-RateLimit-Remaining": str(max(0, self.remaining)),
            "X-RateLimit-Reset": str(self.reset_at),
        }

        if self.retry_after is not None:
            headers["Retry-After"] = str(self.retry_after)

        return headers


class RateLimiter:
    """
    Redis-based rate limiter with multiple strategies.

    Supports:
    - Token bucket algorithm (smooth rate limiting with bursts)
    - Sliding window algorithm (precise time-based limiting)
    - Fixed window algorithm (simple, efficient)
    """

    def __init__(self, cache: Optional[RedisCache] = None):
        """
        Initialize rate limiter.

        Args:
            cache: Optional RedisCache instance (creates one if not provided)
        """
        self._cache = cache
        self._key_prefix = "ratelimit"

    async def _get_cache(self) -> RedisCache:
        """Get or create cache instance."""
        if self._cache is None:
            self._cache = await get_cache()
        return self._cache

    def _make_limit_key(self, identifier: str, scope: str = "global") -> str:
        """
        Create rate limit key.

        Args:
            identifier: Unique identifier (user_id, IP, token, etc.)
            scope: Limit scope (endpoint, api, global)

        Returns:
            Rate limit key
        """
        return make_cache_key(self._key_prefix, scope, identifier)

    # ==================== Token Bucket Algorithm ====================

    async def check_token_bucket(
        self,
        identifier: str,
        config: RateLimitConfig,
        scope: str = "global",
    ) -> RateLimitResult:
        """
        Check rate limit using token bucket algorithm.

        Token bucket allows smooth rate limiting with burst capacity.
        Tokens are added at a constant rate and consumed per request.

        Args:
            identifier: Unique identifier for the limit
            config: Rate limit configuration
            scope: Limit scope

        Returns:
            RateLimitResult with allow/deny decision
        """
        cache = await self._get_cache()
        key = self._make_limit_key(identifier, scope)

        # Calculate token refill rate
        refill_rate = config.max_requests / config.window_seconds  # tokens per second

        # Get current bucket state
        bucket_data = await cache.get(key)

        current_time = time.time()

        if bucket_data is None:
            # Initialize new bucket
            tokens = config.burst_size - 1  # Consume one token for current request
            last_refill = current_time
            allowed = True

        else:
            # Load existing bucket
            tokens = bucket_data.get("tokens", 0)
            last_refill = bucket_data.get("last_refill", current_time)

            # Refill tokens based on elapsed time
            elapsed = current_time - last_refill
            new_tokens = elapsed * refill_rate
            tokens = min(config.burst_size, tokens + new_tokens)

            # Try to consume token
            if tokens >= 1:
                tokens -= 1
                allowed = True
            else:
                allowed = False

            last_refill = current_time

        # Save bucket state
        bucket_state = {
            "tokens": tokens,
            "last_refill": last_refill,
        }
        await cache.set(key, bucket_state, ttl=config.window_seconds * 2)

        # Calculate reset time
        if tokens < config.burst_size:
            # Time until bucket is full
            tokens_needed = config.burst_size - tokens
            reset_seconds = int(tokens_needed / refill_rate)
        else:
            reset_seconds = 0

        reset_at = int(current_time + reset_seconds)

        # Calculate retry_after if blocked
        retry_after = None
        if not allowed:
            # Time until we have at least 1 token
            retry_after = int((1 - tokens) / refill_rate) + 1

        return RateLimitResult(
            allowed=allowed,
            remaining=int(tokens),
            reset_at=reset_at,
            retry_after=retry_after,
        )

    # ==================== Sliding Window Algorithm ====================

    async def check_sliding_window(
        self,
        identifier: str,
        config: RateLimitConfig,
        scope: str = "global",
    ) -> RateLimitResult:
        """
        Check rate limit using sliding window algorithm.

        More precise than fixed window, prevents boundary issues.
        Uses sorted sets to track request timestamps.

        Args:
            identifier: Unique identifier for the limit
            config: Rate limit configuration
            scope: Limit scope

        Returns:
            RateLimitResult with allow/deny decision
        """
        cache = await self._get_cache()
        key = self._make_limit_key(identifier, scope)

        current_time = time.time()
        window_start = current_time - config.window_seconds

        # Use Redis sorted set for timestamp tracking
        pipe = cache._client.pipeline()

        # Remove old timestamps outside the window
        pipe.zremrangebyscore(cache._make_key(key), 0, window_start)

        # Count requests in current window
        pipe.zcard(cache._make_key(key))

        # Add current request timestamp
        pipe.zadd(cache._make_key(key), {str(current_time): current_time})

        # Set expiration
        pipe.expire(cache._make_key(key), config.window_seconds * 2)

        results = await pipe.execute()

        # Extract count (before adding current request)
        request_count = results[1]

        # Check if allowed
        allowed = request_count < config.max_requests

        if not allowed:
            # Remove the request we just added
            await cache._client.zrem(
                cache._make_key(key),
                str(current_time)
            )

        # Calculate remaining and reset
        remaining = max(0, config.max_requests - request_count - (1 if allowed else 0))
        reset_at = int(current_time + config.window_seconds)

        # Calculate retry_after if blocked
        retry_after = None
        if not allowed:
            # Get oldest request timestamp in window
            oldest = await cache._client.zrange(
                cache._make_key(key),
                0,
                0,
                withscores=True
            )

            if oldest:
                oldest_time = oldest[0][1]
                retry_after = int(oldest_time + config.window_seconds - current_time) + 1

        return RateLimitResult(
            allowed=allowed,
            remaining=remaining,
            reset_at=reset_at,
            retry_after=retry_after,
        )

    # ==================== Fixed Window Algorithm ====================

    async def check_fixed_window(
        self,
        identifier: str,
        config: RateLimitConfig,
        scope: str = "global",
    ) -> RateLimitResult:
        """
        Check rate limit using fixed window algorithm.

        Simple and efficient but has boundary issues.
        Counter resets at fixed intervals.

        Args:
            identifier: Unique identifier for the limit
            config: Rate limit configuration
            scope: Limit scope

        Returns:
            RateLimitResult with allow/deny decision
        """
        cache = await self._get_cache()

        current_time = time.time()
        window_start = int(current_time / config.window_seconds) * config.window_seconds

        # Create window-specific key
        window_key = f"{self._make_limit_key(identifier, scope)}:{window_start}"

        # Increment counter
        count = await cache.increment(window_key)

        # Set expiration on first request in window
        if count == 1:
            await cache._client.expire(
                cache._make_key(window_key),
                config.window_seconds * 2
            )

        # Check if allowed
        allowed = count <= config.max_requests

        # Calculate remaining and reset
        remaining = max(0, config.max_requests - count)
        reset_at = window_start + config.window_seconds

        # Calculate retry_after if blocked
        retry_after = None
        if not allowed:
            retry_after = int(reset_at - current_time) + 1

        return RateLimitResult(
            allowed=allowed,
            remaining=remaining,
            reset_at=reset_at,
            retry_after=retry_after,
        )

    # ==================== Unified Check Method ====================

    async def check_limit(
        self,
        identifier: str,
        config: RateLimitConfig,
        scope: str = "global",
    ) -> RateLimitResult:
        """
        Check rate limit using configured strategy.

        Args:
            identifier: Unique identifier for the limit
            config: Rate limit configuration
            scope: Limit scope

        Returns:
            RateLimitResult with allow/deny decision
        """
        try:
            if config.strategy == RateLimitStrategy.TOKEN_BUCKET:
                return await self.check_token_bucket(identifier, config, scope)

            elif config.strategy == RateLimitStrategy.SLIDING_WINDOW:
                return await self.check_sliding_window(identifier, config, scope)

            elif config.strategy == RateLimitStrategy.FIXED_WINDOW:
                return await self.check_fixed_window(identifier, config, scope)

            else:
                raise ValueError(f"Unknown rate limit strategy: {config.strategy}")

        except Exception as e:
            logger.error(f"Rate limit check failed for {identifier}: {e}")

            # Fail open (allow request) on errors
            return RateLimitResult(
                allowed=True,
                remaining=config.max_requests,
                reset_at=int(time.time() + config.window_seconds),
            )

    async def reset_limit(self, identifier: str, scope: str = "global") -> bool:
        """
        Reset rate limit for identifier.

        Args:
            identifier: Unique identifier
            scope: Limit scope

        Returns:
            True if reset successful
        """
        cache = await self._get_cache()
        key = self._make_limit_key(identifier, scope)

        # Clear all keys matching pattern
        pattern = f"{key}*"
        deleted = await cache.clear_pattern(pattern)

        logger.info(f"Reset rate limit for {identifier} (scope: {scope}), deleted {deleted} keys")

        return deleted > 0


# ==================== Predefined Rate Limit Configurations ====================

# API rate limits
RATE_LIMITS = {
    # General API limits
    "api:default": RateLimitConfig(
        max_requests=100,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
    ),

    # Karakeep-specific limits
    "api:karakeep:list": RateLimitConfig(
        max_requests=30,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
        burst_size=40,
    ),
    "api:karakeep:search": RateLimitConfig(
        max_requests=20,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
        burst_size=25,
    ),
    "api:karakeep:ingest": RateLimitConfig(
        max_requests=10,
        window_seconds=60,
        strategy=RateLimitStrategy.SLIDING_WINDOW,
    ),
    "api:karakeep:sync": RateLimitConfig(
        max_requests=2,
        window_seconds=300,  # 5 minutes
        strategy=RateLimitStrategy.FIXED_WINDOW,
    ),

    # Ingestion limits
    "ingestion:default": RateLimitConfig(
        max_requests=50,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
    ),

    # Per-token limits (authenticated users)
    "token:default": RateLimitConfig(
        max_requests=200,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
        burst_size=250,
    ),
}


def get_rate_limit_config(limit_key: str) -> RateLimitConfig:
    """
    Get rate limit configuration by key.

    Args:
        limit_key: Rate limit key (e.g., "api:karakeep:search")

    Returns:
        RateLimitConfig instance

    Raises:
        KeyError: If limit_key not found
    """
    if limit_key not in RATE_LIMITS:
        # Return default if specific config not found
        logger.warning(f"Rate limit config not found for {limit_key}, using default")
        return RATE_LIMITS.get("api:default")

    return RATE_LIMITS[limit_key]


# ==================== Global Rate Limiter Instance ====================

_limiter_instance: Optional[RateLimiter] = None


async def get_rate_limiter() -> RateLimiter:
    """
    Get or create global rate limiter instance.

    Returns:
        RateLimiter instance
    """
    global _limiter_instance

    if _limiter_instance is None:
        cache = await get_cache()
        _limiter_instance = RateLimiter(cache=cache)

    return _limiter_instance
