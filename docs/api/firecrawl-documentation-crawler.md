# Firecrawl Documentation Crawler API

Complete API reference for the Firecrawl documentation crawler integration in Synapse. This API enables automated crawling and ingestion of documentation sites, API references, and technical content.

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [API Endpoints](#api-endpoints)
- [Configuration](#configuration)
- [Usage Examples](#usage-examples)
- [Best Practices](#best-practices)
- [Error Handling](#error-handling)

---

## Overview

### What is Firecrawl?

Firecrawl is a web scraping and crawling service optimized for extracting content from documentation sites. The Synapse integration provides:

- **Intelligent Crawling**: Depth-limited crawling with tag filtering
- **Content Extraction**: Markdown, HTML, and structured text extraction
- **Link Discovery**: Automatic extraction of internal and external links
- **Knowledge Graph Integration**: Automatic relationship creation in Neo4j
- **Quality Scoring**: Content quality assessment for ingestion filtering

### Key Features

- Site-wide documentation crawling
- Single-page scraping
- Tag-based content filtering (include/exclude)
- Path exclusion patterns
- Depth-limited traversal
- Rate limiting and retry logic
- Async processing with job status tracking
- Neo4j knowledge graph integration

### Architecture

```
┌─────────────────┐
│  Firecrawl API  │
└────────┬────────┘
         │
         ↓
┌─────────────────────┐
│  Cortex Ingestion   │
│  (FastAPI Routes)   │
└────────┬────────────┘
         │
    ┌────┴─────┬───────────────┬──────────────┐
    ↓          ↓               ↓              ↓
PostgreSQL  Qdrant (vectors)  Neo4j (graph)  Redis (cache)
```

---

## Quick Start

### 1. Installation

```bash
# Install Firecrawl Python SDK
pip install firecrawl-py>=0.0.5

# Set API key in environment
export FIRECRAWL_API_KEY="your_api_key_here"

# Or add to .env file
echo "FIRECRAWL_API_KEY=your_api_key_here" >> .env
```

### 2. Basic Usage

```python
import httpx

# Crawl Python documentation
response = httpx.post(
    "http://localhost:8001/api/firecrawl/crawl/site",
    json={
        "url": "https://docs.python.org/3/",
        "max_depth": 2,
        "max_pages": 50,
        "include_tags": ["article", "main"],
        "exclude_tags": ["nav", "footer"]
    }
)

job = response.json()
print(f"Crawl job started: {job['job_id']}")
```

### 3. Check Status

```python
# Poll for completion
job_id = job['job_id']
status_response = httpx.get(
    f"http://localhost:8001/api/firecrawl/crawl/status/{job_id}"
)

status = status_response.json()
print(f"Progress: {status['current']}/{status['total']} pages")
```

---

## API Endpoints

### POST /api/firecrawl/crawl/site

Crawl an entire documentation site with depth and filtering controls.

**Request Body:**

```json
{
  "url": "https://docs.example.com",
  "max_depth": 3,
  "max_pages": 100,
  "include_tags": ["article", "documentation", "main"],
  "exclude_tags": ["nav", "footer", "sidebar", "header"],
  "exclude_paths": ["/blog/*", "/changelog/*", "/archive/*"],
  "wait_for": 1000,
  "extract_links": true,
  "create_relationships": true
}
```

**Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `url` | string | Yes | - | Base URL to crawl |
| `max_depth` | integer | No | 3 | Maximum crawl depth from base URL |
| `max_pages` | integer | No | 100 | Maximum number of pages to crawl |
| `include_tags` | array | No | `["article", "main"]` | HTML tags to include in extraction |
| `exclude_tags` | array | No | `["nav", "footer", "script", "style"]` | HTML tags to exclude |
| `exclude_paths` | array | No | `[]` | URL path patterns to exclude (glob patterns) |
| `wait_for` | integer | No | 0 | Milliseconds to wait for page load |
| `extract_links` | boolean | No | `true` | Extract links for relationship mapping |
| `create_relationships` | boolean | No | `true` | Create Neo4j relationships between pages |

**Response (202 Accepted):**

```json
{
  "job_id": "crawl_abc123xyz",
  "status": "started",
  "url": "https://docs.example.com",
  "estimated_pages": 85,
  "message": "Crawl job started. Poll /status/{job_id} for progress."
}
```

**Response Codes:**

- `202 Accepted`: Crawl job started successfully
- `400 Bad Request`: Invalid parameters
- `401 Unauthorized`: Missing or invalid API key
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Server error

---

### POST /api/firecrawl/crawl/url

Scrape a single URL with optional link extraction and relationship creation.

**Request Body:**

```json
{
  "url": "https://docs.example.com/api/authentication",
  "include_tags": ["article", "code"],
  "exclude_tags": ["nav", "footer"],
  "extract_links": true,
  "create_relationships": true,
  "wait_for": 500
}
```

**Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `url` | string | Yes | - | URL to scrape |
| `include_tags` | array | No | `["article", "main"]` | HTML tags to include |
| `exclude_tags` | array | No | `["nav", "footer"]` | HTML tags to exclude |
| `extract_links` | boolean | No | `true` | Extract links from page |
| `create_relationships` | boolean | No | `true` | Create Neo4j relationships |
| `wait_for` | integer | No | 0 | Page load wait time (ms) |

**Response (200 OK):**

```json
{
  "document_id": "doc_xyz789",
  "url": "https://docs.example.com/api/authentication",
  "title": "API Authentication Guide",
  "content_length": 5432,
  "links_extracted": 12,
  "relationships_created": 8,
  "quality_score": 0.92,
  "metadata": {
    "title": "API Authentication Guide",
    "description": "Learn how to authenticate with our API",
    "language": "en",
    "status_code": 200
  }
}
```

**Response Codes:**

- `200 OK`: URL scraped successfully
- `400 Bad Request`: Invalid URL or parameters
- `401 Unauthorized`: Missing or invalid API key
- `404 Not Found`: URL not accessible
- `422 Unprocessable Entity`: Content extraction failed
- `500 Internal Server Error`: Server error

---

### GET /api/firecrawl/crawl/status/{job_id}

Get the status and progress of a crawl job.

**Path Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `job_id` | string | Yes | Job ID returned from crawl/site |

**Response (200 OK - In Progress):**

```json
{
  "job_id": "crawl_abc123xyz",
  "status": "running",
  "progress": 0.45,
  "current": 45,
  "total": 100,
  "started_at": "2025-10-04T10:30:00Z",
  "elapsed_seconds": 125,
  "estimated_completion": "2025-10-04T10:35:00Z",
  "pages_processed": [
    {
      "url": "https://docs.example.com/",
      "title": "Documentation Home",
      "document_id": "doc_abc123",
      "processed_at": "2025-10-04T10:30:15Z"
    }
  ]
}
```

**Response (200 OK - Completed):**

```json
{
  "job_id": "crawl_abc123xyz",
  "status": "completed",
  "progress": 1.0,
  "current": 85,
  "total": 85,
  "started_at": "2025-10-04T10:30:00Z",
  "completed_at": "2025-10-04T10:35:30Z",
  "elapsed_seconds": 330,
  "documents_created": 85,
  "relationships_created": 234,
  "total_content_size": 1234567,
  "average_quality_score": 0.87,
  "pages_processed": [ /* ... */ ],
  "summary": {
    "successful": 85,
    "failed": 0,
    "skipped": 3,
    "duplicate": 2
  }
}
```

**Response Codes:**

- `200 OK`: Status retrieved successfully
- `404 Not Found`: Job ID not found
- `500 Internal Server Error`: Server error

---

## Configuration

### Environment Variables

```bash
# Required
FIRECRAWL_API_KEY=your_api_key_here

# Optional
FIRECRAWL_MAX_CONCURRENT_JOBS=5
FIRECRAWL_DEFAULT_MAX_PAGES=100
FIRECRAWL_DEFAULT_MAX_DEPTH=3
FIRECRAWL_RATE_LIMIT_REQUESTS=100
FIRECRAWL_RATE_LIMIT_WINDOW=3600
```

### Default Tag Filters

**Include Tags (default):**
- `article` - Main article content
- `main` - Main page content
- `section` - Content sections

**Exclude Tags (default):**
- `nav` - Navigation menus
- `footer` - Page footers
- `header` - Page headers
- `aside` - Sidebars
- `script` - JavaScript code
- `style` - CSS styles
- `noscript` - No-script content

### Path Exclusion Patterns

Common patterns to exclude:

```python
exclude_paths = [
    "/blog/*",           # Blog posts
    "/changelog/*",      # Changelogs
    "/news/*",           # News articles
    "/archive/*",        # Archives
    "*.pdf",             # PDF files
    "*.zip",             # Download files
    "/search",           # Search pages
    "/login",            # Authentication pages
    "/admin/*"           # Admin pages
]
```

---

## Usage Examples

### Example 1: Crawl Python Documentation

```python
import httpx
import time

# Start crawl
response = httpx.post(
    "http://localhost:8001/api/firecrawl/crawl/site",
    json={
        "url": "https://docs.python.org/3/library/",
        "max_depth": 2,
        "max_pages": 200,
        "include_tags": ["article", "section"],
        "exclude_tags": ["nav", "footer", "aside"],
        "exclude_paths": ["/download.html", "/bugs.html"],
        "create_relationships": True
    }
)

job = response.json()
job_id = job['job_id']

# Poll for completion
while True:
    status_response = httpx.get(
        f"http://localhost:8001/api/firecrawl/crawl/status/{job_id}"
    )
    status = status_response.json()

    print(f"Progress: {status['current']}/{status['total']} pages "
          f"({status['progress']*100:.1f}%)")

    if status['status'] == 'completed':
        print(f"Crawl complete! Processed {status['documents_created']} pages")
        break
    elif status['status'] == 'failed':
        print(f"Crawl failed: {status.get('error')}")
        break

    time.sleep(5)  # Poll every 5 seconds
```

### Example 2: Scrape Single API Documentation Page

```python
import httpx

# Scrape authentication docs
response = httpx.post(
    "http://localhost:8001/api/firecrawl/crawl/url",
    json={
        "url": "https://api.example.com/docs/authentication",
        "include_tags": ["article", "code", "pre"],
        "extract_links": True,
        "create_relationships": True
    }
)

result = response.json()

print(f"Document ID: {result['document_id']}")
print(f"Title: {result['title']}")
print(f"Content Length: {result['content_length']} chars")
print(f"Links Found: {result['links_extracted']}")
print(f"Quality Score: {result['quality_score']}")
```

### Example 3: Crawl with Custom Filters

```python
import httpx

# Crawl React documentation with custom filters
response = httpx.post(
    "http://localhost:8001/api/firecrawl/crawl/site",
    json={
        "url": "https://react.dev/learn",
        "max_depth": 3,
        "max_pages": 150,
        "include_tags": ["article", "main", "code"],
        "exclude_tags": ["nav", "footer", "aside", "header"],
        "exclude_paths": [
            "/blog/*",
            "/community/*",
            "/versions/*"
        ],
        "wait_for": 1000,  # Wait 1s for dynamic content
        "extract_links": True,
        "create_relationships": True
    }
)

print(f"Crawl job started: {response.json()['job_id']}")
```

### Example 4: Batch Crawl Multiple Documentation Sites

```python
import httpx
import asyncio

async def crawl_site(url, config):
    """Crawl a single site"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "http://localhost:8001/api/firecrawl/crawl/site",
            json={"url": url, **config}
        )
        return response.json()

async def crawl_multiple_sites():
    """Crawl multiple sites in parallel"""

    sites = [
        {
            "url": "https://docs.python.org/3/",
            "config": {"max_pages": 100, "max_depth": 2}
        },
        {
            "url": "https://fastapi.tiangolo.com/",
            "config": {"max_pages": 80, "max_depth": 3}
        },
        {
            "url": "https://pydantic-docs.helpmanual.io/",
            "config": {"max_pages": 60, "max_depth": 2}
        }
    ]

    tasks = [crawl_site(site['url'], site['config']) for site in sites]
    results = await asyncio.gather(*tasks)

    for result in results:
        print(f"Started crawl: {result['job_id']} for {result['url']}")

# Run batch crawl
asyncio.run(crawl_multiple_sites())
```

---

## Best Practices

### 1. Crawl Configuration

**Start Small:**
```python
# First crawl - explore site structure
{
  "max_depth": 1,
  "max_pages": 10
}

# Then expand based on results
{
  "max_depth": 3,
  "max_pages": 200
}
```

**Use Appropriate Depth:**
- Depth 1: Top-level pages only
- Depth 2: One level of navigation
- Depth 3: Full documentation hierarchy
- Depth 4+: Usually unnecessary, may cause over-crawling

### 2. Tag Filtering

**Documentation Sites:**
```python
{
  "include_tags": ["article", "main", "section"],
  "exclude_tags": ["nav", "footer", "aside", "header"]
}
```

**API Reference Sites:**
```python
{
  "include_tags": ["article", "code", "pre", "main"],
  "exclude_tags": ["nav", "footer", "sidebar"]
}
```

**Tutorial Sites:**
```python
{
  "include_tags": ["article", "tutorial", "lesson"],
  "exclude_tags": ["nav", "footer", "comments", "related"]
}
```

### 3. Path Exclusion

**Exclude Non-Documentation:**
```python
{
  "exclude_paths": [
    "/blog/*",        # Blog posts (often outdated)
    "/news/*",        # News articles
    "/changelog/*",   # Version changelogs
    "/search",        # Search results
    "/download",      # Download pages
    "/pricing",       # Pricing pages
    "/login",         # Auth pages
    "*.pdf",          # Binary files
    "*.zip"           # Archives
  ]
}
```

### 4. Rate Limiting

**Respect Server Resources:**
```python
# Crawl during off-peak hours
# Use reasonable max_pages limits
# Add wait_for delays for heavy sites

{
  "max_pages": 100,      # Don't overload servers
  "wait_for": 500,       # 500ms delay between pages
  "max_depth": 2         # Limit traversal depth
}
```

### 5. Monitoring and Retries

```python
import time

def poll_crawl_status(job_id, max_retries=60, interval=5):
    """Poll crawl status with retries"""

    for attempt in range(max_retries):
        try:
            response = httpx.get(
                f"http://localhost:8001/api/firecrawl/crawl/status/{job_id}"
            )
            status = response.json()

            if status['status'] in ['completed', 'failed']:
                return status

            print(f"Progress: {status['progress']*100:.1f}%")
            time.sleep(interval)

        except Exception as e:
            print(f"Error polling status: {e}")
            time.sleep(interval)

    raise TimeoutError(f"Crawl {job_id} did not complete in time")
```

### 6. Error Handling

```python
def safe_crawl(url, config):
    """Crawl with comprehensive error handling"""

    try:
        response = httpx.post(
            "http://localhost:8001/api/firecrawl/crawl/site",
            json={"url": url, **config},
            timeout=30.0
        )
        response.raise_for_status()

        return response.json()

    except httpx.HTTPStatusError as e:
        if e.response.status_code == 429:
            print("Rate limited. Waiting 60s...")
            time.sleep(60)
            return safe_crawl(url, config)  # Retry
        else:
            raise

    except httpx.RequestError as e:
        print(f"Network error: {e}")
        raise
```

---

## Error Handling

### Common Errors

#### 400 Bad Request

**Cause:** Invalid parameters

```json
{
  "error": "ValidationError",
  "message": "Invalid URL format",
  "details": {
    "field": "url",
    "issue": "Must be valid HTTP/HTTPS URL"
  }
}
```

**Solution:** Validate URL format and parameters

#### 401 Unauthorized

**Cause:** Missing or invalid API key

```json
{
  "error": "AuthenticationError",
  "message": "Invalid or missing FIRECRAWL_API_KEY"
}
```

**Solution:** Set `FIRECRAWL_API_KEY` environment variable

#### 429 Too Many Requests

**Cause:** Rate limit exceeded

```json
{
  "error": "RateLimitError",
  "message": "Rate limit exceeded",
  "retry_after": 60
}
```

**Solution:** Implement exponential backoff and retry logic

#### 422 Unprocessable Entity

**Cause:** Content extraction failed

```json
{
  "error": "ExtractionError",
  "message": "Failed to extract content from URL",
  "details": {
    "url": "https://example.com/page",
    "reason": "No content found after filtering"
  }
}
```

**Solution:** Adjust tag filters or check page structure

### Error Recovery Patterns

**Exponential Backoff:**

```python
import time
import random

def crawl_with_retry(url, config, max_retries=3):
    """Crawl with exponential backoff"""

    for attempt in range(max_retries):
        try:
            response = httpx.post(
                "http://localhost:8001/api/firecrawl/crawl/site",
                json={"url": url, **config}
            )
            response.raise_for_status()
            return response.json()

        except httpx.HTTPStatusError as e:
            if e.response.status_code == 429:
                # Rate limited
                wait_time = (2 ** attempt) + random.uniform(0, 1)
                print(f"Rate limited. Waiting {wait_time:.1f}s...")
                time.sleep(wait_time)
            else:
                raise

    raise Exception("Max retries exceeded")
```

---

## Neo4j Knowledge Graph Integration

### Relationship Types Created

When `create_relationships: true`, the crawler creates these Neo4j relationships:

**exemplifies** - Page provides examples of concepts
```cypher
(page)-[:EXEMPLIFIES]->(concept)
```

**implemented_by** - Concept is implemented by code/page
```cypher
(concept)-[:IMPLEMENTED_BY]->(page)
```

**links_to** - Page links to another page
```cypher
(page1)-[:LINKS_TO]->(page2)
```

**part_of** - Page is part of section/chapter
```cypher
(page)-[:PART_OF]->(section)
```

### Querying Relationships

```cypher
// Find all pages implementing a concept
MATCH (c:Concept {name: "Authentication"})<-[:IMPLEMENTED_BY]-(p:Page)
RETURN p.title, p.url

// Find related documentation pages
MATCH (p1:Page {url: "https://docs.example.com/auth"})-[:LINKS_TO]->(p2:Page)
RETURN p2.title, p2.url

// Find documentation hierarchy
MATCH path = (root:Section {name: "API Reference"})<-[:PART_OF*]-(page:Page)
RETURN path
```

---

## Performance Considerations

### Optimal Configuration

**Small Sites (<50 pages):**
```python
{
  "max_depth": 3,
  "max_pages": 50,
  "wait_for": 0
}
# Expected time: 2-5 minutes
```

**Medium Sites (50-200 pages):**
```python
{
  "max_depth": 2,
  "max_pages": 200,
  "wait_for": 500
}
# Expected time: 10-20 minutes
```

**Large Sites (200+ pages):**
```python
{
  "max_depth": 2,
  "max_pages": 300,
  "wait_for": 1000
}
# Expected time: 30-60 minutes
```

### Performance Metrics

- **Scrape Rate:** ~5-10 pages per minute (with rate limiting)
- **Memory Usage:** ~50MB per concurrent crawl
- **Storage:** ~100KB average per page (content + metadata)
- **Neo4j Relationships:** ~5-10 relationships per page

---

## API Changelog

### v1.0.0 (2025-10-04)

- Initial Firecrawl integration release
- Site crawling with depth limits
- Single URL scraping
- Tag-based content filtering
- Path exclusion patterns
- Neo4j knowledge graph integration
- Async job processing
- Quality scoring

---

**API Version:** 1.0.0
**Last Updated:** 2025-10-04
**Maintainer:** Synapse Development Team
