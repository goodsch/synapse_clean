# Logseq Bidirectional Sync Engine

**Status**: ✅ Implemented (Subtask 23.2 Complete)
**Location**: `/src/integrations/logseq/`
**Dependencies**: aiosqlite >=0.19.0

## Overview

The Logseq sync engine provides bidirectional synchronization between Logseq knowledge base and Synapse's document/chunk system with Neo4j knowledge graph integration.

## Architecture

### Components

```
src/integrations/logseq/
├── __init__.py           # Public API exports
├── logseq_db.py          # Async SQLite database interface
└── sync_engine.py        # Bidirectional sync logic
```

### Data Flow

```
┌─────────────┐
│   Logseq    │
│  SQLite DB  │
└──────┬──────┘
       │
       │ LogseqDatabase (read)
       │
       ▼
┌──────────────────┐
│  Sync Engine     │
│  - Change detect │
│  - Transform     │
│  - Conflict res. │
└────────┬─────────┘
         │
         ▼
┌─────────────────────────┐
│      Synapse            │
│  - Documents (Qdrant)   │
│  - Chunks (hierarchical)│
│  - Relationships (Neo4j)│
└─────────────────────────┘
```

## Core Classes

### 1. LogseqDatabase

**Purpose**: Async interface to Logseq's SQLite database (read-only)

**Key Methods**:
- `get_pages()` - Retrieve pages with filtering
- `get_page_by_id()` / `get_page_by_name()` - Specific page lookup
- `get_blocks_for_page()` - Get all blocks for a page
- `get_page_with_blocks()` - Page with blocks loaded
- `search_pages()` - Full-text search
- `get_recent_pages()` - Recently modified pages
- `get_page_links()` - Extract page references for Neo4j

**Data Models**:
```python
@dataclass
class LogseqPage:
    id: int
    uuid: str
    name: str
    original_name: str
    created_at: Optional[datetime]
    updated_at: Optional[datetime]
    properties: Dict[str, Any]
    namespace: Optional[str]
    blocks: List[LogseqBlock]

@dataclass
class LogseqBlock:
    uuid: str
    content: str
    page_id: int
    parent_id: Optional[int]
    left_id: Optional[int]
    format: str
    created_at: Optional[datetime]
    updated_at: Optional[datetime]
    properties: Dict[str, Any]
```

### 2. LogseqSyncEngine

**Purpose**: Orchestrates bidirectional synchronization

**Key Methods**:
- `sync_to_synapse(page_ids)` - Logseq → Synapse
- `sync_from_synapse(document_ids)` - Synapse → Logseq
- `full_sync()` - Bidirectional sync
- `get_sync_status()` - Current sync state

**Sync Features**:
1. **Change Detection**: Content hashing to detect modifications
2. **Conflict Detection**: Concurrent modification detection
3. **UUID Preservation**: Maintains bidirectional mappings
4. **Metadata Enrichment**: Source tracking, namespace, properties

## Transformation Logic

### Page → Document

```python
LogseqPage
├── UUID → custom_metadata.page_uuid
├── name → title
├── namespace → custom_metadata.namespace
├── properties → custom_metadata.properties
├── is_journal → custom_metadata.is_journal
└── tags → ContentMetadata.tags
```

### Block → Chunk (Hierarchical)

```python
LogseqBlock
├── uuid → chunk_id (combined with page UUID)
├── content → chunk.content
├── parent_id → hierarchical_path (calculated)
├── properties → keywords extraction
└── format → content_type (markdown/org)
```

**Hierarchical Chunking**:
- Page-level blocks become top-level chunks
- Nested blocks maintain parent-child relationships
- Indentation preserved in chunk metadata
- Block depth calculated for proper hierarchy

### Page Links → Neo4j Relationships

```python
[[Page Reference]] in block content
    ↓
Neo4j Relationship:
  (source_page)-[REFERENCES]->(target_page)
  Properties:
    - block_uuid: Source block
    - link_type: "page_reference"
    - created_at: Timestamp
```

## Sync State Tracking

### SyncState Model

```python
@dataclass
class SyncState:
    entity_id: str                    # Logseq UUID
    entity_type: str                  # "page" or "block"
    last_synced: datetime
    content_hash: str                 # SHA-256 of content
    synapse_document_id: Optional[UUID]
    logseq_page_id: Optional[int]
    metadata: Dict[str, Any]
```

### Change Detection Algorithm

```python
1. Calculate content hash of current page/block
2. Compare with stored hash from last sync
3. If different → sync required
4. If same → skip (optimization)
```

### Conflict Detection

```python
@dataclass
class SyncConflict:
    entity_id: str
    entity_type: str
    synapse_hash: str        # Hash from Synapse
    logseq_hash: str         # Hash from Logseq
    synapse_modified: datetime
    logseq_modified: datetime
    resolution: Optional[str]  # Strategy to use
```

**Conflict Resolution Strategies**:
- `use_synapse` - Synapse version wins
- `use_logseq` - Logseq version wins
- `merge` - Intelligent merge (future)

## Quality Scoring

### Block Quality Assessment

```python
def _calculate_block_quality(block: LogseqBlock) -> float:
    score = 0.5  # Base score

    # Length bonus
    if len(block.content) > 200: score += 0.2
    elif len(block.content) > 100: score += 0.1

    # Properties bonus
    if block.properties: score += 0.1

    # Rich content bonus (code, links)
    if '```' in block.content or '[[' in block.content:
        score += 0.2

    return min(1.0, score)
```

## Usage Examples

### Basic Sync to Synapse

```python
from src.integrations.logseq import LogseqSyncEngine

# Initialize engine
engine = LogseqSyncEngine(
    logseq_db_path="/path/to/logseq/logseq.db"
)

# Sync all pages
result = await engine.sync_to_synapse()

print(f"Synced {result.pages_synced} pages")
print(f"Created {result.chunks_created} chunks")
print(f"Conflicts: {len(result.conflicts)}")
```

### Selective Page Sync

```python
# Sync specific pages only
page_ids = [123, 456, 789]
result = await engine.sync_to_synapse(page_ids=page_ids)
```

### Full Bidirectional Sync

```python
# Sync both directions
result = await engine.full_sync()

if result.is_successful:
    print("✅ Sync completed successfully")
else:
    print(f"⚠️ Sync had issues: {result.errors}")
    for conflict in result.conflicts:
        print(f"  Conflict: {conflict.entity_id}")
```

### Check Sync Status

```python
status = await engine.get_sync_status()
print(f"Total synced pages: {status['total_synced_pages']}")
print(f"Last sync: {status['last_sync']}")
```

### Database Operations

```python
from src.integrations.logseq import LogseqDatabase

async with LogseqDatabase("/path/to/logseq.db") as db:
    # Get recent pages
    recent = await db.get_recent_pages(days=7, limit=50)

    # Search pages
    results = await db.search_pages("machine learning", limit=20)

    # Get specific page with blocks
    page = await db.get_page_with_blocks(page_id=123)
    print(f"Page: {page.name}")
    print(f"Blocks: {len(page.blocks)}")

    # Get page links for Neo4j
    links = await db.get_page_links(page_id=123)
    for link in links:
        print(f"  → {link['target_page_name']}")
```

## Integration Points

### BaseIngester Pattern

The sync engine follows the BaseIngester interface pattern:

1. **validate_source()**: Validates LogseqPage data
2. **ingest()**: Transforms to ContentChunk hierarchy
3. **Quality scoring**: Per-block quality assessment

### Metadata Schema

Follows `src/cortex/core/ingestion_sources.py` configuration:

```python
SourceConfig(
    source_type=IngestionSource.LOGSEQ,
    quality_threshold=0.7,
    enable_hierarchy=True,
    hierarchy_config=HierarchyConfig(
        separator="/",
        max_depth=8,
        include_source=True,
        include_category=True
    ),
    metadata_schema=SourceMetadata(
        required_fields=["page_name", "namespace"],
        optional_fields=["tags", "references", "created_at", "updated_at"],
        custom_fields={
            "graph_name": "string",
            "journal_entry": "boolean"
        }
    )
)
```

## Performance Considerations

### Optimizations

1. **Change Detection**: Skip unchanged pages via content hashing
2. **Batch Operations**: Process multiple pages concurrently
3. **Async I/O**: Non-blocking SQLite operations with aiosqlite
4. **Connection Pooling**: Reuse database connections
5. **Lazy Loading**: Load blocks only when needed

### Memory Management

```python
# For large Logseq databases
result = await engine.sync_to_synapse(
    page_ids=recent_page_ids  # Process subset
)

# Process in batches
for batch in chunks(all_page_ids, batch_size=100):
    await engine.sync_to_synapse(page_ids=batch)
```

## Error Handling

### Result Status Codes

```python
class SyncStatus(Enum):
    SUCCESS = "success"      # All operations succeeded
    PARTIAL = "partial"      # Some operations failed
    FAILED = "failed"        # Sync failed entirely
    CONFLICT = "conflict"    # Unresolved conflicts
```

### Error Tracking

```python
result = await engine.sync_to_synapse()

if not result.is_successful:
    # Check errors
    for error in result.errors:
        logger.error(f"Sync error: {error}")

    # Check conflicts
    for conflict in result.conflicts:
        logger.warning(
            f"Conflict on {conflict.entity_type} "
            f"{conflict.entity_id}"
        )
```

## Future Enhancements

### Phase 2 (Not Yet Implemented)

1. **Sync from Synapse**: Reverse synchronization
2. **Conflict Resolution**: Intelligent merge algorithms
3. **Incremental Sync**: Delta-based synchronization
4. **State Persistence**: Database-backed sync state
5. **Webhook Support**: Real-time sync triggers
6. **Batch API**: Bulk operations endpoint

### Phase 3 (Advanced Features)

1. **Multi-graph Support**: Multiple Logseq graphs
2. **Selective Sync Rules**: Fine-grained control
3. **Transformation Pipelines**: Custom sync logic
4. **Versioning**: Historical sync tracking
5. **Offline Support**: Queue-based sync

## Testing Strategy

### Unit Tests

```python
# Test database operations
async def test_get_pages():
    async with LogseqDatabase("test.db") as db:
        pages = await db.get_pages(limit=10)
        assert len(pages) <= 10

# Test sync logic
async def test_sync_to_synapse():
    engine = LogseqSyncEngine("test.db")
    result = await engine.sync_to_synapse(page_ids=[1])
    assert result.pages_synced == 1
```

### Integration Tests

```python
# Test full sync pipeline
async def test_full_sync_pipeline():
    # 1. Create test Logseq page
    # 2. Sync to Synapse
    # 3. Verify document created in Qdrant
    # 4. Verify chunks created
    # 5. Verify Neo4j relationships
```

## Dependencies

### Required

```python
aiosqlite>=0.19.0    # Async SQLite operations
```

### Optional

```python
neo4j>=5.0.0         # For relationship syncing
qdrant-client>=1.0.0 # For document storage
```

## API Endpoints (Future)

### POST /api/v1/logseq/sync

Trigger synchronization:

```json
{
  "direction": "to_synapse",  // or "from_synapse", "bidirectional"
  "page_ids": [123, 456],     // Optional: specific pages
  "options": {
    "skip_conflicts": false,
    "quality_threshold": 0.7
  }
}
```

Response:

```json
{
  "status": "success",
  "pages_synced": 2,
  "blocks_synced": 45,
  "chunks_created": 47,
  "relationships_created": 12,
  "conflicts": [],
  "sync_time": 3.45
}
```

### GET /api/v1/logseq/status

Get sync status:

```json
{
  "total_synced_pages": 1250,
  "total_synced_blocks": 8934,
  "last_sync": "2025-10-03T20:45:00Z",
  "active_mappings": 1250
}
```

## Notes

- **Read-only Logseq access**: Database operations are read-only to prevent corruption
- **UUID preservation**: Maintains Logseq UUIDs for round-trip integrity
- **Namespace support**: Properly handles Logseq page namespaces
- **Journal detection**: Identifies and processes journal entries
- **Property extraction**: Preserves Logseq block properties
- **Link extraction**: Parses `[[Page References]]` for Neo4j

## References

- Karakeep Integration: `/src/integrations/karakeep.py` (dataclass pattern)
- Unified Ingester: `/src/ingestion/unified_ingester.py` (processor pattern)
- Ingestion Sources: `/src/cortex/core/ingestion_sources.py` (configuration)
- Task 23: Logseq bidirectional sync implementation
