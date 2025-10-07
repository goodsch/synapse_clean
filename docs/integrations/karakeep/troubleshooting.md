# Karakeep Integration Troubleshooting

Common issues and solutions for Synapse's Karakeep integration.

## Connection Issues

### Cannot Connect to Karakeep Server

**Symptoms:**
- Health check fails with "Cannot connect to server"
- Connection timeout errors
- "Connection refused" errors

**Diagnosis:**

```bash
# Check health endpoint
curl http://localhost:8000/api/karakeep/health

# Test direct Karakeep access
curl http://your-karakeep-server:3000/api/v1/bookmarks?limit=1 \
  -H "Authorization: Bearer YOUR_API_KEY"
```

**Solutions:**

1. **Verify Karakeep is Running**
   ```bash
   # Docker
   docker ps | grep karakeep

   # Check Karakeep logs
   docker logs karakeep
   ```

2. **Check Network Connectivity**
   ```bash
   # From Synapse container
   docker exec -it synapse-cortex ping karakeep
   docker exec -it synapse-cortex curl http://karakeep:3000
   ```

3. **Verify API URL**
   ```bash
   # Must include /api/v1
   KARAKEEP_API_URL=http://karakeep:3000/api/v1  # ✓ Correct
   KARAKEEP_API_URL=http://karakeep:3000         # ✗ Wrong
   ```

4. **Check Docker Network**
   ```yaml
   # docker-compose.yml
   services:
     cortex:
       networks:
         - synapse-network
     karakeep:
       networks:
         - synapse-network

   networks:
     synapse-network:
       driver: bridge
   ```

---

### Authentication Failed

**Symptoms:**
- "401 Unauthorized" errors
- "Authentication failed" messages
- "Invalid API key format" warnings

**Diagnosis:**

```bash
# Check API key format
echo $KARAKEEP_API_KEY
# Should be: ak2_xxxxx_yyyyyy or ak1_xxxxx_yyyyyy
```

**Solutions:**

1. **Verify API Key Format**
   ```bash
   # API v2 (recommended)
   KARAKEEP_API_KEY=ak2_abc123_def456xyz

   # API v1 (legacy)
   KARAKEEP_API_KEY=ak1_abc123_def456xyz

   # Wrong formats:
   # - Missing prefix (ak2_)
   # - Spaces or special characters
   # - Truncated key
   ```

2. **Generate New API Key**
   - Log into Karakeep web UI
   - Settings → API Keys
   - Generate New Key
   - Copy complete key including prefix

3. **Check Key Permissions**
   - Ensure key has read access to bookmarks
   - Verify key is not expired
   - Check key scope includes necessary endpoints

4. **Environment Variable Issues**
   ```bash
   # Check if variable is set
   docker exec synapse-cortex env | grep KARAKEEP

   # Restart after env changes
   docker-compose down
   docker-compose up -d
   ```

---

## Data Issues

### No Bookmarks Returned

**Symptoms:**
- Empty bookmark lists
- Zero results from selection
- "No unprocessed bookmarks" messages

**Diagnosis:**

```bash
# Check total bookmarks
curl http://localhost:8000/api/karakeep/health

# Try without filters
curl http://localhost:8000/api/karakeep/bookmarks?limit=100

# Check specific bookmark
curl http://localhost:8000/api/karakeep/bookmarks/{bookmark_id}
```

**Solutions:**

1. **Check Bookmark Filters**
   ```bash
   # Too restrictive filters
   KARAKEEP_MIN_QUALITY_SCORE=0.9  # Try 0.5
   KARAKEEP_MIN_CONTENT_LENGTH=5000  # Try 500
   KARAKEEP_REQUIRED_TAGS=very,specific,tags  # Remove or broaden
   ```

2. **Verify Bookmark Status**
   - Are bookmarks archived? (Use `include_archived=true`)
   - Are bookmarks favorited? (Check `favourited` filter)
   - Do bookmarks have content? (Check content extraction)

3. **Check Date Filters**
   ```bash
   # Expand date range
   KARAKEEP_SYNC_SINCE_DAYS=30  # Try 90 or 0 (all time)
   KARAKEEP_EXCLUDE_OLDER_THAN_DAYS=365  # Try 0 (no limit)
   ```

4. **Review Selection Criteria**
   ```python
   # Use less restrictive strategy
   POST /api/karakeep/bookmarks/select
   {
     "strategy": "comprehensive",  # Instead of "research_focused"
     "limit": 100
   }
   ```

---

### Content Quality Issues

**Symptoms:**
- Low quality scores for good content
- Missing content in bookmarks
- Incomplete text extraction

**Diagnosis:**

```bash
# Check bookmark details
curl http://localhost:8000/api/karakeep/bookmarks/{bookmark_id}

# Review quality stats
POST /api/karakeep/bookmarks/select
{
  "strategy": "high_quality",
  "limit": 100
}
# Check quality_stats in response
```

**Solutions:**

1. **Adjust Quality Threshold**
   ```bash
   # Lower threshold
   KARAKEEP_MIN_QUALITY_SCORE=0.3  # From 0.5 or 0.6
   ```

2. **Check Content Extraction**
   - Verify Karakeep readability processing is complete
   - Check `tagging_status` and `summarization_status`
   - Wait for AI processing to complete

3. **Review Quality Calculation**
   Quality score factors:
   - Content length (30%)
   - Title quality (10%)
   - AI summary (20%)
   - Human tags (10%)
   - Favorited (20%)
   - Personal notes (10%)

4. **Force Content Reprocessing**
   ```bash
   # In Karakeep UI
   # Select bookmark → Actions → Reprocess Content
   ```

---

## Sync Issues

### Automatic Sync Not Working

**Symptoms:**
- Bookmarks not syncing automatically
- Sync status shows "sync_in_progress: false" always
- New bookmarks not appearing

**Diagnosis:**

```bash
# Check sync status
curl http://localhost:8000/api/karakeep/sync/status

# Check sync configuration
curl http://localhost:8000/api/karakeep/config
```

**Solutions:**

1. **Enable Sync**
   ```bash
   KARAKEEP_SYNC_ENABLED=true
   ```

2. **Verify Sync Interval**
   ```bash
   # Check interval (in seconds)
   KARAKEEP_AUTO_SYNC_INTERVAL=3600  # 1 hour

   # For testing, use shorter interval
   KARAKEEP_AUTO_SYNC_INTERVAL=300  # 5 minutes
   ```

3. **Manual Sync Test**
   ```bash
   # Trigger manual sync
   curl -X POST "http://localhost:8000/api/karakeep/sync?strategy=comprehensive&limit=50"
   ```

4. **Check Background Tasks**
   ```bash
   # Review cortex logs
   docker logs synapse-cortex | grep -i karakeep
   docker logs synapse-cortex | grep -i sync
   ```

---

### Duplicate Bookmarks

**Symptoms:**
- Same bookmark ingested multiple times
- Duplicate entries in knowledge graph

**Diagnosis:**

```bash
# Check for duplicates in queue
curl http://localhost:8000/api/queue/items

# Search for bookmark in knowledge graph
curl http://localhost:8000/api/search?q=bookmark_id
```

**Solutions:**

1. **Enable Duplicate Detection**
   ```python
   # Ensure bookmark ID is tracked
   # In metadata during ingestion
   metadata={
       'karakeep_id': bookmark.id,  # Used for deduplication
       'source_type': 'karakeep_bookmark'
   }
   ```

2. **Check Ingestion History**
   ```bash
   # Query for processed bookmarks
   GET /api/karakeep/bookmarks/unprocessed?since=2025-01-01
   ```

3. **Clear Duplicate Queue Items**
   ```bash
   # Remove duplicates from queue
   DELETE /api/queue/items/{duplicate_item_id}
   ```

---

## Performance Issues

### Slow Bookmark Fetching

**Symptoms:**
- Long response times
- Timeout errors
- API requests taking >30 seconds

**Diagnosis:**

```bash
# Time API requests
time curl http://localhost:8000/api/karakeep/bookmarks?limit=100

# Check Karakeep server performance
docker stats karakeep
```

**Solutions:**

1. **Reduce Batch Size**
   ```bash
   KARAKEEP_BATCH_SIZE=25  # From 50 or 100
   ```

2. **Limit Concurrent Requests**
   ```bash
   KARAKEEP_MAX_CONCURRENT_REQUESTS=3  # From 5 or 10
   ```

3. **Increase Timeout**
   ```bash
   KARAKEEP_REQUEST_TIMEOUT=60  # From 30
   ```

4. **Enable Caching**
   ```bash
   KARAKEEP_ENABLE_CACHING=true
   KARAKEEP_CACHE_TTL=600  # 10 minutes
   ```

5. **Optimize Karakeep Server**
   - Increase Karakeep database connection pool
   - Add database indexes
   - Optimize Karakeep queries

---

### High Memory Usage

**Symptoms:**
- Container OOM errors
- Slow performance with large batches
- Memory leaks

**Diagnosis:**

```bash
# Check container memory
docker stats synapse-cortex

# Monitor memory during sync
docker logs -f synapse-cortex
```

**Solutions:**

1. **Reduce Batch Size**
   ```bash
   KARAKEEP_BATCH_SIZE=25  # Smaller batches
   ```

2. **Process in Smaller Chunks**
   ```python
   # Split large selections
   POST /api/karakeep/bookmarks/select
   {
     "strategy": "research_focused",
     "limit": 50  # Instead of 500
   }
   ```

3. **Disable Content Caching**
   ```bash
   KARAKEEP_ENABLE_CACHING=false  # If memory constrained
   ```

4. **Increase Container Memory**
   ```yaml
   # docker-compose.yml
   services:
     cortex:
       deploy:
         resources:
           limits:
             memory: 4G  # Increase from 2G
   ```

---

## API Issues

### Invalid Strategy Error

**Symptoms:**
- "Invalid strategy: xxx" error
- Strategy not recognized

**Diagnosis:**

```bash
# List available strategies
curl http://localhost:8000/api/karakeep/selection/strategies
```

**Solutions:**

1. **Use Valid Strategy**
   Valid strategies:
   - `research_focused`
   - `recent_favorites`
   - `learning_materials`
   - `high_quality`
   - `ai_tagged`
   - `comprehensive`

2. **Check Strategy Name**
   ```bash
   # Wrong
   "strategy": "research-focused"  # Hyphen
   "strategy": "Research_Focused"  # Capital letters

   # Correct
   "strategy": "research_focused"  # Underscore, lowercase
   ```

---

### Bookmark Not Found

**Symptoms:**
- 404 errors for bookmark IDs
- "Bookmark not found" messages

**Diagnosis:**

```bash
# Verify bookmark exists in Karakeep
curl http://your-karakeep:3000/api/v1/bookmarks/{bookmark_id} \
  -H "Authorization: Bearer YOUR_API_KEY"

# Check ID format
curl http://localhost:8000/api/karakeep/bookmarks/{bookmark_id}
```

**Solutions:**

1. **Verify Bookmark ID**
   - Check ID is correct and complete
   - No extra spaces or characters
   - Use exact ID from Karakeep

2. **Check Bookmark Status**
   - Bookmark may be deleted
   - Bookmark may be archived
   - Check Karakeep directly

3. **Refresh Bookmark List**
   ```bash
   # Get latest bookmarks
   curl http://localhost:8000/api/karakeep/bookmarks?limit=100
   ```

---

## Ingestion Issues

### Bookmarks Not Queued

**Symptoms:**
- Ingestion fails silently
- Queue empty after ingestion request
- "Successfully queued: 0" messages

**Diagnosis:**

```bash
# Check queue status
curl http://localhost:8000/api/queue/status

# Verify ingestion response
curl -X POST http://localhost:8000/api/karakeep/bookmarks/ingest \
  -H "Content-Type: application/json" \
  -d '{"bookmark_ids": ["xxx"], "priority": "high"}'
```

**Solutions:**

1. **Check Queue Manager**
   ```bash
   # Ensure queue service is running
   docker ps | grep queue
   docker logs synapse-queue
   ```

2. **Verify Bookmark Data**
   - Bookmark must have URL or content
   - Bookmark must meet quality threshold
   - Check bookmark details before ingestion

3. **Check Priority Setting**
   ```bash
   # Valid priorities
   "priority": "urgent"
   "priority": "high"
   "priority": "medium"
   "priority": "low"
   ```

4. **Review Queue Limits**
   - Check queue capacity
   - Verify no queue size limits hit
   - Check for queue processing errors

---

### Processing Stuck

**Symptoms:**
- Queue items stuck in "pending" state
- No processing progress
- Items not moving to "completed"

**Diagnosis:**

```bash
# Check queue items
curl http://localhost:8000/api/queue/items

# Check processing workers
docker logs synapse-workers
```

**Solutions:**

1. **Restart Workers**
   ```bash
   docker-compose restart synapse-workers
   ```

2. **Check Worker Status**
   ```bash
   # Ensure workers are running
   curl http://localhost:8000/api/workers/status
   ```

3. **Manual Processing**
   ```bash
   # Force process stuck item
   curl -X POST http://localhost:8000/api/queue/items/{item_id}/process
   ```

4. **Clear Queue**
   ```bash
   # Remove stuck items (caution!)
   curl -X DELETE http://localhost:8000/api/queue/items/{item_id}
   ```

---

## Configuration Issues

### Environment Variables Not Applied

**Symptoms:**
- Configuration changes not taking effect
- Old values still used
- Settings reverting to defaults

**Solutions:**

1. **Restart Services**
   ```bash
   docker-compose down
   docker-compose up -d
   ```

2. **Verify Variable Loading**
   ```bash
   # Check loaded environment
   docker exec synapse-cortex env | grep KARAKEEP
   ```

3. **Check .env File**
   ```bash
   # Verify .env syntax
   cat .env | grep KARAKEEP

   # No spaces around =
   KARAKEEP_API_URL=http://...  # ✓
   KARAKEEP_API_URL = http://... # ✗
   ```

4. **Docker Compose Env**
   ```yaml
   # Explicit env in docker-compose.yml
   services:
     cortex:
       environment:
         - KARAKEEP_API_URL=${KARAKEEP_API_URL}
       env_file:
         - .env
   ```

---

## Debugging Tools

### Enable Debug Logging

```bash
# Maximum verbosity
KARAKEEP_LOG_LEVEL=DEBUG
KARAKEEP_LOG_API_REQUESTS=true

# Restart to apply
docker-compose restart cortex
```

### Monitor API Calls

```bash
# Follow logs in real-time
docker logs -f synapse-cortex | grep -i karakeep

# Filter for errors only
docker logs synapse-cortex | grep -i "error.*karakeep"
```

### Test Connection Script

```python
#!/usr/bin/env python3
import asyncio
import os
from src.integrations.karakeep import KarakeepClient

async def debug_connection():
    api_url = os.getenv('KARAKEEP_API_URL')
    api_key = os.getenv('KARAKEEP_API_KEY')

    print(f"API URL: {api_url}")
    print(f"API Key: {api_key[:10]}..." if api_key else "No API key")

    try:
        async with KarakeepClient(api_url, api_key) as client:
            health = await client.health_check()
            print(f"Health: {health}")

            bookmarks = await client.get_bookmarks(limit=5)
            print(f"Bookmarks: {len(bookmarks.get('bookmarks', []))}")

    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(debug_connection())
```

---

## Getting Help

### Information to Provide

When reporting issues, include:

1. **Environment Details**
   ```bash
   # Version info
   docker --version
   docker-compose --version

   # Container status
   docker ps -a | grep -E "(karakeep|cortex)"

   # Configuration (sanitized)
   cat .env | grep KARAKEEP | sed 's/API_KEY=.*/API_KEY=***/'
   ```

2. **Error Messages**
   ```bash
   # Recent logs
   docker logs synapse-cortex --tail 100
   docker logs karakeep --tail 100
   ```

3. **API Responses**
   ```bash
   # Health check
   curl http://localhost:8000/api/karakeep/health

   # Config
   curl http://localhost:8000/api/karakeep/config
   ```

4. **Reproduction Steps**
   - Exact API calls or commands
   - Expected vs actual behavior
   - When issue started occurring

### Support Channels

- **GitHub Issues**: Bug reports and feature requests
- **Slack**: `#synapse-integrations` channel
- **Documentation**: Check other guides in `/docs/integrations/karakeep/`

---

## Common Error Messages

### "Karakeep not configured"

**Cause:** Missing `KARAKEEP_API_URL` or `KARAKEEP_API_KEY`

**Fix:**
```bash
echo "KARAKEEP_API_URL=http://karakeep:3000/api/v1" >> .env
echo "KARAKEEP_API_KEY=ak2_xxxxx" >> .env
docker-compose restart cortex
```

### "Connection timeout"

**Cause:** Cannot reach Karakeep server

**Fix:**
- Check Karakeep is running: `docker ps | grep karakeep`
- Verify network connectivity
- Check firewall rules
- Increase timeout: `KARAKEEP_REQUEST_TIMEOUT=60`

### "Invalid API key format"

**Cause:** API key missing prefix or malformed

**Fix:**
- Generate new key in Karakeep UI
- Ensure format: `ak2_xxxxx_yyyyyy`
- Check for spaces or special characters

### "No bookmarks match criteria"

**Cause:** Filters too restrictive

**Fix:**
- Lower quality threshold
- Reduce content length requirement
- Use broader selection strategy
- Check date range filters
