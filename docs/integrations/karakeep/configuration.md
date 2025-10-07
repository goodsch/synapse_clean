# Karakeep Configuration Guide

Complete configuration reference for Synapse's Karakeep integration.

## Environment Variables

### Connection Settings

#### KARAKEEP_API_URL
**Type:** String (URL)
**Required:** Yes
**Description:** Karakeep server API endpoint

```bash
# Local development
KARAKEEP_API_URL=http://localhost:3000/api/v1

# Docker compose
KARAKEEP_API_URL=http://karakeep:3000/api/v1

# Remote server
KARAKEEP_API_URL=https://karakeep.example.com/api/v1
```

**Notes:**
- Must include `/api/v1` path
- HTTP or HTTPS supported
- No trailing slash

#### KARAKEEP_API_KEY
**Type:** String
**Required:** Yes
**Description:** Karakeep API authentication key

```bash
# API v2 format (recommended)
KARAKEEP_API_KEY=ak2_abc123_def456xyz

# API v1 format (legacy)
KARAKEEP_API_KEY=ak1_abc123_def456xyz
```

**Getting Your API Key:**
1. Log into Karakeep web UI
2. Navigate to Settings → API Keys
3. Click "Generate New Key"
4. Copy the complete key (including prefix)
5. Store securely in `.env` file

**Security Notes:**
- Never commit API keys to git
- Use environment variables only
- Rotate keys periodically
- Restrict key permissions to read-only

---

### Synchronization Settings

#### KARAKEEP_SYNC_ENABLED
**Type:** Boolean
**Default:** `true`
**Description:** Enable automatic bookmark synchronization

```bash
# Enable sync
KARAKEEP_SYNC_ENABLED=true

# Disable sync (manual only)
KARAKEEP_SYNC_ENABLED=false
```

#### KARAKEEP_AUTO_SYNC_INTERVAL
**Type:** Integer (seconds)
**Default:** `3600` (1 hour)
**Description:** Interval between automatic syncs

```bash
# Every 30 minutes
KARAKEEP_AUTO_SYNC_INTERVAL=1800

# Every hour (default)
KARAKEEP_AUTO_SYNC_INTERVAL=3600

# Every 6 hours
KARAKEEP_AUTO_SYNC_INTERVAL=21600

# Daily
KARAKEEP_AUTO_SYNC_INTERVAL=86400
```

**Recommended Values:**
- **Development:** 3600 (1 hour)
- **Production:** 7200-14400 (2-4 hours)
- **High volume:** 1800 (30 min)
- **Low volume:** 86400 (daily)

#### KARAKEEP_DEFAULT_CRITERIA
**Type:** String
**Default:** `favourited_only`
**Description:** Default selection criteria for auto-sync

```bash
# Only favorited bookmarks
KARAKEEP_DEFAULT_CRITERIA=favourited_only

# All bookmarks
KARAKEEP_DEFAULT_CRITERIA=all

# Research content only
KARAKEEP_DEFAULT_CRITERIA=research_only

# High quality only
KARAKEEP_DEFAULT_CRITERIA=high_quality
```

---

### Quality & Filtering

#### KARAKEEP_MIN_QUALITY_SCORE
**Type:** Float (0.0-1.0)
**Default:** `0.5`
**Description:** Minimum quality score for ingestion

```bash
# Strict quality (only best content)
KARAKEEP_MIN_QUALITY_SCORE=0.7

# Balanced (default)
KARAKEEP_MIN_QUALITY_SCORE=0.5

# Permissive (most content)
KARAKEEP_MIN_QUALITY_SCORE=0.3
```

#### KARAKEEP_MIN_CONTENT_LENGTH
**Type:** Integer (characters)
**Default:** `500`
**Description:** Minimum content length for ingestion

```bash
# Short snippets
KARAKEEP_MIN_CONTENT_LENGTH=200

# Standard articles (default)
KARAKEEP_MIN_CONTENT_LENGTH=500

# Long-form content only
KARAKEEP_MIN_CONTENT_LENGTH=2000
```

#### KARAKEEP_REQUIRE_AI_SUMMARY
**Type:** Boolean
**Default:** `false`
**Description:** Require AI-generated summary

```bash
# Require AI summaries
KARAKEEP_REQUIRE_AI_SUMMARY=true

# Optional summaries (default)
KARAKEEP_REQUIRE_AI_SUMMARY=false
```

---

### Content Type Filters

#### KARAKEEP_ALLOWED_CONTENT_TYPES
**Type:** Comma-separated list
**Default:** `link,text,asset`
**Description:** Allowed bookmark content types

```bash
# All types (default)
KARAKEEP_ALLOWED_CONTENT_TYPES=link,text,asset

# Links only
KARAKEEP_ALLOWED_CONTENT_TYPES=link

# Links and texts
KARAKEEP_ALLOWED_CONTENT_TYPES=link,text

# No assets
KARAKEEP_ALLOWED_CONTENT_TYPES=link,text
```

**Content Types:**
- `link` - Web pages and articles
- `text` - Personal notes and highlights
- `asset` - PDFs and images

#### KARAKEEP_ALLOWED_ASSET_TYPES
**Type:** Comma-separated list
**Default:** `pdf,image`
**Description:** Allowed asset types (when assets enabled)

```bash
# PDFs only
KARAKEEP_ALLOWED_ASSET_TYPES=pdf

# All assets (default)
KARAKEEP_ALLOWED_ASSET_TYPES=pdf,image
```

---

### Tag & List Filtering

#### KARAKEEP_REQUIRED_TAGS
**Type:** Comma-separated list
**Default:** None
**Description:** Tags that bookmarks must have

```bash
# Research tags only
KARAKEEP_REQUIRED_TAGS=research,academic,study

# AI/ML content
KARAKEEP_REQUIRED_TAGS=machine-learning,ai,data-science

# No tag requirement (default)
# KARAKEEP_REQUIRED_TAGS=
```

#### KARAKEEP_EXCLUDED_TAGS
**Type:** Comma-separated list
**Default:** None
**Description:** Tags that exclude bookmarks

```bash
# Exclude drafts and temp
KARAKEEP_EXCLUDED_TAGS=draft,temporary,wip

# Exclude personal bookmarks
KARAKEEP_EXCLUDED_TAGS=personal,private

# No exclusions (default)
# KARAKEEP_EXCLUDED_TAGS=
```

#### KARAKEEP_ALLOWED_LISTS
**Type:** Comma-separated list (list IDs)
**Default:** None
**Description:** Only sync from these lists

```bash
# Specific lists only
KARAKEEP_ALLOWED_LISTS=list-123,list-456

# All lists (default)
# KARAKEEP_ALLOWED_LISTS=
```

---

### Date & Time Filters

#### KARAKEEP_SYNC_SINCE_DAYS
**Type:** Integer (days)
**Default:** `30`
**Description:** Only sync bookmarks from last N days

```bash
# Last week
KARAKEEP_SYNC_SINCE_DAYS=7

# Last month (default)
KARAKEEP_SYNC_SINCE_DAYS=30

# Last 3 months
KARAKEEP_SYNC_SINCE_DAYS=90

# All time
KARAKEEP_SYNC_SINCE_DAYS=0
```

#### KARAKEEP_EXCLUDE_OLDER_THAN_DAYS
**Type:** Integer (days)
**Default:** `365`
**Description:** Exclude bookmarks older than N days

```bash
# Last year (default)
KARAKEEP_EXCLUDE_OLDER_THAN_DAYS=365

# Last 6 months
KARAKEEP_EXCLUDE_OLDER_THAN_DAYS=180

# No age limit
KARAKEEP_EXCLUDE_OLDER_THAN_DAYS=0
```

---

### Processing Settings

#### KARAKEEP_BATCH_SIZE
**Type:** Integer
**Default:** `50`
**Description:** Number of bookmarks to process per batch

```bash
# Small batches
KARAKEEP_BATCH_SIZE=25

# Standard (default)
KARAKEEP_BATCH_SIZE=50

# Large batches
KARAKEEP_BATCH_SIZE=100
```

**Considerations:**
- Larger batches = faster processing
- Smaller batches = better error isolation
- Adjust based on server resources

#### KARAKEEP_MAX_CONCURRENT_REQUESTS
**Type:** Integer
**Default:** `5`
**Description:** Maximum concurrent API requests

```bash
# Conservative
KARAKEEP_MAX_CONCURRENT_REQUESTS=3

# Balanced (default)
KARAKEEP_MAX_CONCURRENT_REQUESTS=5

# Aggressive
KARAKEEP_MAX_CONCURRENT_REQUESTS=10
```

#### KARAKEEP_REQUEST_TIMEOUT
**Type:** Integer (seconds)
**Default:** `30`
**Description:** API request timeout

```bash
# Short timeout
KARAKEEP_REQUEST_TIMEOUT=15

# Standard (default)
KARAKEEP_REQUEST_TIMEOUT=30

# Long timeout (slow connections)
KARAKEEP_REQUEST_TIMEOUT=60
```

---

### Ingestion Priority

#### KARAKEEP_DEFAULT_PRIORITY
**Type:** String
**Default:** `medium`
**Description:** Default ingestion queue priority

```bash
# High priority
KARAKEEP_DEFAULT_PRIORITY=high

# Normal priority (default)
KARAKEEP_DEFAULT_PRIORITY=medium

# Low priority (background)
KARAKEEP_DEFAULT_PRIORITY=low
```

**Priority Levels:**
- `urgent` - Process immediately
- `high` - Priority processing
- `medium` - Standard processing (default)
- `low` - Background processing

---

### Caching & Performance

#### KARAKEEP_ENABLE_CACHING
**Type:** Boolean
**Default:** `true`
**Description:** Enable response caching

```bash
# Enable caching (recommended)
KARAKEEP_ENABLE_CACHING=true

# Disable caching
KARAKEEP_ENABLE_CACHING=false
```

#### KARAKEEP_CACHE_TTL
**Type:** Integer (seconds)
**Default:** `300` (5 minutes)
**Description:** Cache time-to-live

```bash
# Short cache (1 minute)
KARAKEEP_CACHE_TTL=60

# Standard (5 minutes)
KARAKEEP_CACHE_TTL=300

# Long cache (1 hour)
KARAKEEP_CACHE_TTL=3600
```

---

### Logging & Debugging

#### KARAKEEP_LOG_LEVEL
**Type:** String
**Default:** `INFO`
**Description:** Logging verbosity level

```bash
# Minimal logging
KARAKEEP_LOG_LEVEL=ERROR

# Standard logging (default)
KARAKEEP_LOG_LEVEL=INFO

# Verbose logging
KARAKEEP_LOG_LEVEL=DEBUG
```

#### KARAKEEP_LOG_API_REQUESTS
**Type:** Boolean
**Default:** `false`
**Description:** Log all API requests

```bash
# Log API calls (debugging)
KARAKEEP_LOG_API_REQUESTS=true

# No API logging (default)
KARAKEEP_LOG_API_REQUESTS=false
```

---

## Configuration Examples

### Development Setup

```bash
# .env.development
KARAKEEP_API_URL=http://localhost:3000/api/v1
KARAKEEP_API_KEY=ak2_dev_xxxxx
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=1800
KARAKEEP_MIN_QUALITY_SCORE=0.3
KARAKEEP_LOG_LEVEL=DEBUG
KARAKEEP_LOG_API_REQUESTS=true
```

### Production Setup

```bash
# .env.production
KARAKEEP_API_URL=https://karakeep.example.com/api/v1
KARAKEEP_API_KEY=ak2_prod_xxxxx
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=7200
KARAKEEP_MIN_QUALITY_SCORE=0.6
KARAKEEP_REQUIRED_TAGS=research,verified
KARAKEEP_BATCH_SIZE=100
KARAKEEP_LOG_LEVEL=INFO
KARAKEEP_ENABLE_CACHING=true
```

### Research-Focused Setup

```bash
# .env.research
KARAKEEP_API_URL=http://karakeep:3000/api/v1
KARAKEEP_API_KEY=ak2_xxxxx
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_DEFAULT_CRITERIA=research_only
KARAKEEP_REQUIRED_TAGS=research,academic,study
KARAKEEP_MIN_CONTENT_LENGTH=1000
KARAKEEP_MIN_QUALITY_SCORE=0.7
KARAKEEP_REQUIRE_AI_SUMMARY=true
KARAKEEP_ALLOWED_CONTENT_TYPES=link,asset
```

### High-Volume Setup

```bash
# .env.highvolume
KARAKEEP_API_URL=http://karakeep:3000/api/v1
KARAKEEP_API_KEY=ak2_xxxxx
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=1800
KARAKEEP_BATCH_SIZE=100
KARAKEEP_MAX_CONCURRENT_REQUESTS=10
KARAKEEP_MIN_QUALITY_SCORE=0.4
KARAKEEP_ENABLE_CACHING=true
KARAKEEP_CACHE_TTL=600
```

---

## Configuration via Code

### Python Configuration

```python
from src.integrations.karakeep import KarakeepClient

# Custom client configuration
client = KarakeepClient(
    api_url="http://karakeep:3000/api/v1",
    api_key="ak2_xxxxx",
    timeout=60
)
```

### Selection Criteria in Code

```python
from src.integrations.karakeep import BookmarkSelectionCriteria

criteria = BookmarkSelectionCriteria(
    tags=["research", "ai"],
    min_content_length=1000,
    quality_threshold=0.7,
    favourited_only=True,
    ai_summary_required=True,
    limit=100
)
```

---

## Docker Compose Configuration

### Complete Example

```yaml
services:
  cortex:
    environment:
      # Karakeep connection
      - KARAKEEP_API_URL=http://karakeep:3000/api/v1
      - KARAKEEP_API_KEY=${KARAKEEP_API_KEY}

      # Sync settings
      - KARAKEEP_SYNC_ENABLED=true
      - KARAKEEP_AUTO_SYNC_INTERVAL=3600

      # Quality filters
      - KARAKEEP_MIN_QUALITY_SCORE=0.6
      - KARAKEEP_MIN_CONTENT_LENGTH=500

      # Processing
      - KARAKEEP_BATCH_SIZE=50
      - KARAKEEP_DEFAULT_PRIORITY=medium

  karakeep:
    image: karakeep/server:latest
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://...
```

---

## Validation & Testing

### Test Configuration

```bash
# Check connection
curl http://localhost:8000/api/karakeep/health

# Get current config
curl http://localhost:8000/api/karakeep/config

# Test new config
curl -X POST http://localhost:8000/api/karakeep/config \
  -H "Content-Type: application/json" \
  -d '{
    "api_url": "http://karakeep:3000/api/v1",
    "api_key": "ak2_xxxxx"
  }'
```

### Python Testing

```python
import asyncio
from src.integrations.karakeep import test_karakeep_connection

async def test():
    result = await test_karakeep_connection()
    print(result)

asyncio.run(test())
```

---

## Security Best Practices

1. **API Key Management**
   - Store in environment variables only
   - Never commit to version control
   - Use different keys for dev/prod
   - Rotate keys periodically

2. **Network Security**
   - Use HTTPS in production
   - Restrict API access by IP (if possible)
   - Use VPN for remote access

3. **Access Control**
   - Use read-only API keys
   - Limit key scope to bookmarks only
   - Monitor API usage

4. **Data Privacy**
   - Review bookmark content before ingestion
   - Exclude private/sensitive bookmarks
   - Use tag-based filtering for privacy

---

## Troubleshooting Configuration

See [Troubleshooting Guide](./troubleshooting.md) for configuration-related issues.
