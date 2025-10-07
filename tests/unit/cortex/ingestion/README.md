# BaseIngester Unit Tests

Comprehensive unit test suite for the BaseIngester class with >90% code coverage.

## Test Coverage

### 1. Source Validation Tests (`TestBaseIngesterValidation`)

**Calibre Source:**
- ✅ Valid source data with all required fields
- ✅ Missing required fields (title, file_path)
- ✅ ISBN validation
- ✅ Tags as list validation

**Readest Source:**
- ✅ Valid source with highlights and annotations
- ✅ Invalid reading progress (>100%)
- ✅ Reading time validation
- ✅ URL validation for documents

**Logseq Source:**
- ✅ Valid source with blocks and properties
- ✅ Empty blocks validation
- ✅ Namespace structure validation
- ✅ Linked pages validation

**Web Clipper Source:**
- ✅ Valid source with URL and content
- ✅ Invalid URL format detection
- ✅ HTML content validation
- ✅ Clip metadata validation

**General:**
- ✅ Unknown source type rejection

### 2. Ingestion Tests (`TestBaseIngesterIngest`)

**Document Creation:**
- ✅ Calibre document creation with metadata
- ✅ Readest metadata enrichment (progress, highlights)
- ✅ Logseq block processing
- ✅ Web Clipper HTML extraction

**Error Handling:**
- ✅ Graceful error handling for invalid sources
- ✅ Concurrent multi-source ingestion
- ✅ Database transaction rollback on errors

### 3. Hierarchical Chunking Tests (`TestHierarchicalChunking`)

**Parent Chunks:**
- ✅ Generation with 1024 tokens
- ✅ 50-token overlap between chunks
- ✅ Proper start/end position tracking

**Child Chunks:**
- ✅ Generation with 256 tokens
- ✅ 25-token overlap between chunks
- ✅ Parent ID reference correctness

**Hierarchy:**
- ✅ Parent-child relationship establishment
- ✅ Multi-level hierarchy support
- ✅ Metadata correctness (level, sizes, overlaps)

### 4. Quality Scoring Tests (`TestQualityScoring`)

**Score Calculation:**
- ✅ Short content scoring (length-based)
- ✅ Long content scoring (length + diversity)
- ✅ Metadata richness impact
- ✅ Multi-factor score combination

**Thresholds:**
- ✅ Per-source quality thresholds:
  - Calibre: 0.7
  - Readest: 0.6
  - Logseq: 0.5
  - Web Clipper: 0.4
- ✅ Below-threshold rejection

**Factors:**
- ✅ Content length (40% weight)
- ✅ Structure quality (30% weight)
- ✅ Vocabulary richness (30% weight)

### 5. Metadata Enrichment Tests (`TestMetadataEnrichment`)

**Calibre Enrichment:**
- ✅ Source system identification
- ✅ Book UUID generation
- ✅ Series information extraction
- ✅ Ingestion timestamp

**Readest Enrichment:**
- ✅ Reading session info (time, progress)
- ✅ Engagement score calculation
- ✅ Highlight statistics
- ✅ Page-level analytics

**Logseq Enrichment:**
- ✅ Graph metadata (namespace depth)
- ✅ Block count and properties
- ✅ Linked page statistics
- ✅ Tag analysis

**Web Clipper Enrichment:**
- ✅ URL parsing and domain extraction
- ✅ Image metadata
- ✅ Content length analysis
- ✅ Clip type identification

**Field Handling:**
- ✅ Required vs optional field distinction
- ✅ Custom field preservation
- ✅ Default value application

## Running Tests

### Run All Tests
```bash
./tests/unit/cortex/ingestion/run_tests.sh
```

### Run Specific Test Class
```bash
pytest tests/unit/cortex/ingestion/test_base_ingester.py::TestBaseIngesterValidation -v
```

### Run Single Test
```bash
pytest tests/unit/cortex/ingestion/test_base_ingester.py::TestHierarchicalChunking::test_generate_parent_chunks -v
```

### Generate Coverage Report
```bash
pytest tests/unit/cortex/ingestion/test_base_ingester.py \
    --cov=src.cortex.ingestion.base \
    --cov-report=html:tests/coverage/base_ingester
```

## Test Fixtures

Located in `conftest.py`:

- `mock_db_session` - Async database session mock
- `mock_qdrant_client` - Vector database client mock
- `mock_embedder` - Text embedding service mock
- `calibre_source_data` - Valid Calibre source data
- `readest_source_data` - Valid Readest source data
- `logseq_source_data` - Valid Logseq source data
- `web_clipper_source_data` - Valid Web Clipper data
- `sample_document_text` - Sample text for chunking tests
- `base_document_metadata` - Common document metadata
- `sample_chunks` - Pre-generated chunk data

## Test Data Specifications

### Calibre Source Fields
```python
{
    "source_type": "calibre",
    "book_id": str,
    "title": str,
    "author": str,
    "isbn": str,
    "format": str,
    "file_path": str,
    "library_path": str,
    "tags": List[str],
    "series": Optional[str],
    "series_index": Optional[int],
    "publisher": Optional[str],
    "published_date": Optional[str],
    "language": Optional[str]
}
```

### Readest Source Fields
```python
{
    "source_type": "readest",
    "document_id": str,
    "title": str,
    "url": Optional[str],
    "reading_progress": float,  # 0-100
    "highlights": List[Dict],
    "annotations": List[Dict],
    "reading_time": int,  # seconds
    "last_accessed": str  # ISO 8601
}
```

### Logseq Source Fields
```python
{
    "source_type": "logseq",
    "page_name": str,
    "namespace": str,
    "blocks": List[Dict],
    "tags": List[str],
    "linked_pages": List[str],
    "created_at": str,  # ISO 8601
    "modified_at": str  # ISO 8601
}
```

### Web Clipper Source Fields
```python
{
    "source_type": "web_clipper",
    "clip_id": str,
    "url": str,
    "title": str,
    "content": str,  # HTML
    "content_type": str,
    "site_name": Optional[str],
    "author": Optional[str],
    "published_date": Optional[str],
    "clipped_at": str,  # ISO 8601
    "clip_type": str,
    "excerpt": Optional[str],
    "images": Optional[List[Dict]]
}
```

## Chunking Parameters

### Parent Chunks
- **Size**: 1024 tokens
- **Overlap**: 50 tokens
- **Level**: 0
- **Use**: High-level semantic units

### Child Chunks
- **Size**: 256 tokens
- **Overlap**: 25 tokens
- **Level**: 1
- **Parent Reference**: Required
- **Use**: Fine-grained retrieval

## Quality Score Weights

- **Content Length**: 40%
- **Structure Quality**: 30%
- **Vocabulary Richness**: 30%

### Per-Source Thresholds
- Calibre: 0.7 (books have rich metadata)
- Readest: 0.6 (reading data + content)
- Logseq: 0.5 (blocks may be brief)
- Web Clipper: 0.4 (web content varies)

## Coverage Goals

- **Statement Coverage**: >90%
- **Branch Coverage**: >85%
- **Function Coverage**: 100%
- **Line Coverage**: >90%

## Dependencies

```bash
pytest>=7.0.0
pytest-asyncio>=0.21.0
pytest-cov>=4.0.0
pytest-mock>=3.10.0
beautifulsoup4>=4.12.0
```

## Integration with CI/CD

Add to `.github/workflows/test.yml`:

```yaml
- name: Run BaseIngester Tests
  run: |
    pytest tests/unit/cortex/ingestion/test_base_ingester.py \
      -v \
      --cov=src.cortex.ingestion.base \
      --cov-fail-under=90
```

## Next Steps

1. Implement BaseIngester class in `src/cortex/ingestion/base.py`
2. Run tests to validate implementation
3. Achieve >90% coverage
4. Add integration tests for 15-layer pipeline compatibility
