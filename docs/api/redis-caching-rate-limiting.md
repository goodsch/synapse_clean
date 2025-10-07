# Redis Caching and Rate Limiting for Karakeep API

## Overview

The Synapse Karakeep API integration includes comprehensive Redis-based caching and rate limiting to optimize performance and protect against API abuse.

## Architecture

### Components

1. **Redis Cache Manager** (`src/cortex/core/redis_cache.py`)
   - Async connection pooling
   - TTL-based caching
   - JSON serialization
   - Batch operations
   - Pattern-based invalidation

2. **Rate Limiter** (`src/cortex/core/rate_limiter.py`)
   - Token bucket algorithm (smooth rate limiting with bursts)
   - Sliding window algorithm (precise time-based limiting)
   - Fixed window algorithm (simple, efficient)
   - Per-IP, per-user, per-token rate limits

3. **FastAPI Middleware** (`src/cortex/api/middleware/rate_limit.py`)
   - Automatic rate limit checking
   - Rate limit headers in responses
   - 429 Too Many Requests handling

4. **Cached Karakeep Client** (`src/integrations/karakeep_cached.py`)
   - Transparent caching for API operations
   - Configurable TTL per operation
   - Cache invalidation strategies

---

## Caching Strategy

### Cache TTL by Operation

| Operation | TTL | Rationale |
|-----------|-----|-----------|
| Individual bookmarks | 30 min | Bookmarks change infrequently |
| Bookmark lists | 5 min | Lists can have frequent additions |
| Search results | 10 min | Balance between freshness and performance |
| Tags | 1 hour | Tag sets rarely change |
| Lists metadata | 1 hour | List structure is stable |

### Cache Keys

Cache keys follow a hierarchical structure:

```
synapse:karakeep:{operation}:{params}
```

Examples:
- `synapse:karakeep:bookmark:abc123` - Individual bookmark
- `synapse:karakeep:bookmarks:l50:aall:ftrue:ctrue:nocur:sdesc` - List query
- `synapse:karakeep:search:machine_learning:l50:ctrue` - Search results
- `synapse:karakeep:tags` - All tags

### Cache Invalidation

**Automatic Invalidation:**
- On bookmark updates/deletions
- After sync operations
- On manual cache clear requests

**Manual Invalidation via API:**

```bash
# Clear all Karakeep cache
curl -X POST http://localhost:8000/api/karakeep/cache/invalidate?clear_all=true

# Clear specific bookmark
curl -X POST http://localhost:8000/api/karakeep/cache/invalidate?bookmark_id=abc123
```

**Programmatic Invalidation:**

```python
from src.integrations.karakeep_cached import get_cached_karakeep_client

async with get_cached_karakeep_client() as client:
    # Clear all cache
    await client.invalidate_cache(clear_all=True)

    # Clear specific bookmark
    await client.invalidate_cache(bookmark_id="abc123")
```

---

## Rate Limiting Configuration

### Rate Limit Profiles

Configured in `src/cortex/core/rate_limiter.py`:

```python
RATE_LIMITS = {
    # General API
    "api:default": RateLimitConfig(
        max_requests=100,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
    ),

    # Karakeep-specific
    "api:karakeep:list": RateLimitConfig(
        max_requests=30,
        window_seconds=60,
        strategy=RateLimitStrategy.TOKEN_BUCKET,
        burst_size=40,  # Allow short bursts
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
}
```

### Rate Limit Algorithms

#### Token Bucket (Default)
- **Best for:** General API operations
- **Characteristics:**
  - Smooth rate limiting
  - Allows short bursts
  - Tokens refill continuously
- **Use when:** You want to allow occasional traffic spikes

#### Sliding Window
- **Best for:** Critical operations (ingestion)
- **Characteristics:**
  - Precise time-based limiting
  - No boundary issues
  - Higher Redis overhead
- **Use when:** You need exact rate enforcement

#### Fixed Window
- **Best for:** Expensive operations (sync)
- **Characteristics:**
  - Simple and efficient
  - Lower Redis overhead
  - Potential boundary issues
- **Use when:** Efficiency matters more than precision

### Rate Limit Headers

All API responses include rate limit headers:

```http
X-RateLimit-Limit: 30
X-RateLimit-Remaining: 28
X-RateLimit-Reset: 1672531200
Retry-After: 15  # Only when rate limited
```

### Rate Limit Responses

**Success (200 OK):**
```json
{
  "bookmarks": [...],
  "count": 10
}
```

**Rate Limited (429 Too Many Requests):**
```json
{
  "error": "rate_limit_exceeded",
  "message": "Too many requests. Please try again later.",
  "retry_after": 15
}
```

---

## Usage Examples

### Using Cached Client

```python
from src.integrations.karakeep_cached import get_cached_karakeep_client

# Automatic caching
async with get_cached_karakeep_client() as client:
    # This will be cached for 5 minutes
    bookmarks = await client.get_bookmarks(limit=50)

    # This will be cached for 30 minutes
    bookmark = await client.get_bookmark_by_id("abc123")

    # This will be cached for 10 minutes
    results = await client.search_bookmarks("machine learning")

# Disable caching when needed
client = get_cached_karakeep_client(enable_cache=False)
async with client:
    # No caching
    fresh_data = await client.get_bookmarks()
```

### Adding Caching to Functions

```python
from src.cortex.core.redis_cache import cached
from datetime import timedelta

@cached(ttl=timedelta(minutes=10), key_prefix="api:custom")
async def expensive_operation(param1: str, param2: int):
    # Expensive computation
    result = await compute_something(param1, param2)
    return result

# First call - cache miss
result = await expensive_operation("test", 42)

# Second call - cache hit (returns cached result)
result = await expensive_operation("test", 42)
```

### Rate Limiting Endpoints

```python
from src.cortex.api.middleware.rate_limit import rate_limit
from fastapi import APIRouter

router = APIRouter()

@router.post("/expensive-operation")
@rate_limit("api:karakeep:ingest")  # Use specific rate limit
async def perform_operation():
    # Operation logic
    return {"status": "success"}
```

---

## Configuration via Environment Variables

```bash
# Redis connection
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-password

# Karakeep caching
KARAKEEP_ENABLE_CACHING=true
KARAKEEP_CACHE_TTL=300  # Default TTL in seconds

# Rate limiting (optional overrides)
RATE_LIMIT_ENABLED=true
RATE_LIMIT_STRATEGY=token_bucket  # or sliding_window, fixed_window
```

---

## Monitoring and Metrics

### Cache Performance Metrics

```python
from src.cortex.core.redis_cache import get_cache

cache = await get_cache()

# Health check
health = await cache.health_check()
print(health)  # {'connected': True, 'redis_version': '7.0.0', ...}

# Cache statistics (implement via Redis INFO command)
info = await cache._client.info("stats")
```

### Rate Limit Monitoring

Monitor rate limit hits via logs:

```
[WARNING] Rate limit exceeded for ip:192.168.1.100 on api:karakeep:sync (retry after 120s)
```

### Recommended Monitoring

1. **Cache Hit Ratio**
   - Target: >80% for bookmark lookups
   - Alert if <60%

2. **Rate Limit Hit Rate**
   - Target: <5% of requests blocked
   - Alert if >10%

3. **Redis Connection Pool**
   - Monitor active connections
   - Alert on connection exhaustion

4. **Cache Memory Usage**
   - Monitor Redis memory
   - Set up eviction policy

---

## Performance Impact

### Before Caching
- Bookmark list: ~200-500ms
- Individual bookmark: ~100-200ms
- Search: ~300-800ms

### After Caching (Cache Hit)
- Bookmark list: ~5-10ms (20-50x faster)
- Individual bookmark: ~2-5ms (20-100x faster)
- Search: ~5-15ms (20-160x faster)

### Rate Limiting Overhead
- Token bucket check: ~1-2ms
- Sliding window check: ~3-5ms
- Fixed window check: ~1-2ms

---

## Best Practices

### Caching

1. **Use appropriate TTLs**
   - Short TTL (1-5 min) for frequently changing data
   - Long TTL (30-60 min) for stable data

2. **Invalidate strategically**
   - Invalidate on writes
   - Use pattern-based invalidation for related data
   - Clear specific keys when possible

3. **Monitor cache effectiveness**
   - Track hit/miss ratios
   - Identify frequently missed keys
   - Adjust TTLs based on usage patterns

### Rate Limiting

1. **Choose appropriate algorithms**
   - Token bucket for general APIs
   - Sliding window for critical operations
   - Fixed window for simplicity

2. **Set reasonable limits**
   - Balance UX with protection
   - Allow bursts for legitimate usage
   - Be more restrictive on expensive operations

3. **Provide clear feedback**
   - Include rate limit headers
   - Return retry_after times
   - Log rate limit violations

### Redis Best Practices

1. **Connection pooling**
   - Reuse connections
   - Set appropriate pool size (default: 50)

2. **Key naming**
   - Use consistent prefixes
   - Include namespace isolation
   - Make keys human-readable

3. **Memory management**
   - Set maxmemory policy
   - Monitor memory usage
   - Use appropriate data structures

---

## Troubleshooting

### Cache Not Working

**Symptoms:** Cache always misses

**Solutions:**
1. Check Redis connection:
   ```python
   cache = await get_cache()
   health = await cache.health_check()
   ```

2. Verify caching is enabled:
   ```python
   client = get_cached_karakeep_client()
   print(client._cache_enabled)  # Should be True
   ```

3. Check cache keys:
   ```bash
   redis-cli KEYS "synapse:karakeep:*"
   ```

### Rate Limiting Too Aggressive

**Symptoms:** Legitimate requests being blocked

**Solutions:**
1. Increase rate limits:
   ```python
   # In rate_limiter.py
   "api:karakeep:list": RateLimitConfig(
       max_requests=60,  # Increase from 30
       window_seconds=60,
   )
   ```

2. Increase burst size:
   ```python
   burst_size=100  # Allow larger bursts
   ```

3. Use per-user limits instead of per-IP:
   ```python
   # In middleware, prioritize user ID over IP
   ```

### Redis Connection Issues

**Symptoms:** Connection timeouts, failures

**Solutions:**
1. Check Redis server:
   ```bash
   redis-cli ping  # Should return PONG
   ```

2. Verify connection settings:
   ```python
   REDIS_HOST=localhost  # Correct hostname?
   REDIS_PORT=6379       # Correct port?
   ```

3. Increase connection pool:
   ```python
   cache = RedisCache(max_connections=100)
   ```

---

## Future Enhancements

1. **Distributed Rate Limiting**
   - Coordinate limits across multiple instances
   - Use Redis Cluster for scalability

2. **Advanced Cache Strategies**
   - Predictive prefetching
   - Cache warming on startup
   - LRU-based eviction

3. **Metrics Dashboard**
   - Real-time cache hit ratios
   - Rate limit violations
   - Performance analytics

4. **Dynamic Rate Limits**
   - Adjust limits based on load
   - Premium tier with higher limits
   - Adaptive algorithms

---

## References

- [Redis Best Practices](https://redis.io/topics/best-practices)
- [FastAPI Middleware](https://fastapi.tiangolo.com/tutorial/middleware/)
- [Rate Limiting Algorithms](https://en.wikipedia.org/wiki/Token_bucket)
- [Caching Strategies](https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/welcome.html)
