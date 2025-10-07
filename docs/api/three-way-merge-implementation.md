# Three-Way Merge Implementation

**Status**: ✅ Complete
**Test Coverage**: 17/17 tests passing
**Implementation Date**: 2025-10-04

## Overview

Implemented Git-style three-way merge (diff3 algorithm) for complex conflict resolution in Logseq synchronization. This provides superior conflict handling compared to simple two-way merge by using a common ancestor version.

## Key Components

### 1. Core Algorithm (`three_way_merge.py`)

**ThreeWayMerge Class**
- Line-by-line diff3 merge algorithm
- Automatic conflict detection
- Conflict marker generation (`<<<<<<< LOGSEQ`, `=======`, `>>>>>>> SYNAPSE`)
- Common ancestor support with `||||||| ANCESTOR` marker

**BlockLevelMerge Class**
- Semantic block-level merging (paragraphs/sections)
- Better handling of documentation and structured text
- Reduced conflict noise by merging at logical boundaries

**ConflictAnalyzer Class**
- Similarity scoring (0-1 scale)
- Resolution hints based on conflict complexity
- Conflict type detection (addition, deletion, modification)
- Auto-resolution recommendations

### 2. Integration with ConflictResolver

**New Resolution Strategy**: `THREE_WAY_MERGE`
- Added to `ResolutionStrategy` enum
- Integrated into `ConflictResolver.resolve_conflict()`
- Falls back to simple merge if ancestor unavailable

**Ancestor Version Tracking**
- Stored in `sync_conflicts.resolution_data.merged_content`
- Retrieved from last successful resolution
- Used as common base for three-way merge

### 3. Conflict Marker Format

```text
<<<<<<< LOGSEQ
Logseq version content
||||||| ANCESTOR
Common ancestor content (optional)
=======
Synapse version content
>>>>>>> SYNAPSE
```

## API Usage

### Direct Three-Way Merge

```python
from src.integrations.logseq.conflict import three_way_merge, MergeResult

merged_content, metadata = three_way_merge(
    ancestor_content="Base version",
    logseq_content="Logseq changes",
    synapse_content="Synapse changes",
    resource_id="page_123",
    resource_type="page",
    block_level=True  # Use block-level merge
)

if metadata.merge_result == MergeResult.HAS_CONFLICTS:
    # Handle conflicts
    for conflict in metadata.conflicts:
        print(conflict.to_marker_text())
```

### Via ConflictResolver

```python
from src.integrations.logseq.conflict_resolution import (
    ConflictResolver,
    ResolutionStrategy
)

resolver = ConflictResolver(db_session)

conflict_info = await resolver.resolve_conflict(
    conflict,
    strategy_override=ResolutionStrategy.THREE_WAY_MERGE
)

if conflict_info.resolution_status == ConflictStatus.MANUAL_REVIEW:
    # Conflicts need manual resolution
    merged_content = conflict_info.resolution_data['merged_content']
    conflicts = conflict_info.resolution_data['merge_metadata']['conflicts']
```

### Extract Conflicts from Merged Content

```python
from src.integrations.logseq.conflict import extract_conflicts

merged_with_markers = """Line 1
<<<<<<< LOGSEQ
Logseq version
=======
Synapse version
>>>>>>> SYNAPSE
Line 3"""

conflicts = extract_conflicts(merged_with_markers)
# Returns list of conflict regions with content
```

## Merge Strategies

### Line-Level Merge (Default for Code)
- Merges at individual line boundaries
- Best for code and structured data
- Detects precise conflict locations

### Block-Level Merge (Default for Documents)
- Merges at paragraph/section boundaries
- Best for documentation and prose
- Reduces conflict granularity

## Conflict Resolution Logic

### Auto-Merged Cases
1. **Both unchanged**: Return ancestor version
2. **Only Logseq changed**: Use Logseq version
3. **Only Synapse changed**: Use Synapse version
4. **Both changed identically**: Use common change

### Conflict Cases (Manual Resolution Required)
1. **Different modifications**: Both changed same region differently
2. **Dual additions**: Both added content in same location
3. **Edit conflicts**: Overlapping edits with different intent

## Test Coverage

**17 Tests - All Passing**

### Basic Merge Tests
- ✅ No conflicts (both unchanged)
- ✅ Logseq only changed
- ✅ Synapse only changed
- ✅ Both changed same way
- ✅ Conflicting changes
- ✅ Non-conflicting additions

### Block-Level Tests
- ✅ Unchanged blocks preserved
- ✅ Non-conflicting block changes merged
- ✅ Conflicting blocks marked

### Conflict Analysis Tests
- ✅ High similarity conflict detection
- ✅ Low similarity conflict detection
- ✅ Addition conflict detection

### Conflict Extraction Tests
- ✅ Single conflict extraction
- ✅ Conflict with ancestor extraction
- ✅ Multiple conflicts extraction

### Real-World Scenarios
- ✅ Documentation edit conflicts
- ✅ Code block conflicts

## Performance Characteristics

**Time Complexity**: O(n) where n = content length
**Space Complexity**: O(n) for diff storage

**Optimizations**:
- Block-level merge reduces line-by-line processing
- Early termination for identical content
- Efficient conflict region detection

## Integration Points

### 1. Sync Engine Integration
```python
# In sync_engine.py
from src.integrations.logseq.conflict_resolution import ResolutionStrategy

# Use three-way merge for complex conflicts
result = await resolver.resolve_conflict(
    conflict,
    strategy_override=ResolutionStrategy.THREE_WAY_MERGE
)
```

### 2. API Endpoint Integration
```python
# In routes/logseq.py
@router.post("/conflicts/{conflict_id}/resolve")
async def resolve_conflict(
    conflict_id: str,
    resolution: str = "three_way_merge"  # New option
):
    # Resolves using diff3 algorithm
    pass
```

### 3. Database Schema
```sql
-- sync_conflicts table stores:
-- resolution_data JSONB contains:
{
    "strategy": "three_way_merge",
    "merge_result": "has_conflicts",
    "conflict_count": 3,
    "auto_merged_regions": 5,
    "merged_content": "content with conflict markers",
    "merge_metadata": {
        "merge_id": "abc123",
        "ancestor_version": "hash1",
        "logseq_version": "hash2",
        "synapse_version": "hash3"
    }
}
```

## Future Enhancements

1. **Intelligent Conflict Resolution**
   - ML-based auto-resolution for high similarity conflicts
   - User preference learning

2. **Visual Diff Interface**
   - Side-by-side comparison UI
   - Interactive conflict resolution

3. **Merge Templates**
   - Pre-defined resolution strategies by file type
   - Custom merge rules

4. **Performance Optimizations**
   - Parallel block-level merging
   - Incremental diff caching

## Files Changed

### Core Implementation
- `src/integrations/logseq/conflict/three_way_merge.py` - Main algorithm (new)
- `src/integrations/logseq/conflict/__init__.py` - Updated exports
- `src/integrations/logseq/conflict/conflict_resolver.py` - Integration

### Parent Module
- `src/integrations/logseq/conflict_resolution.py` - Added THREE_WAY_MERGE strategy

### Tests
- `tests/integration/test_three_way_merge.py` - Comprehensive test suite (new)

## References

- [GNU diff3 Algorithm](https://www.gnu.org/software/diffutils/manual/html_node/diff3-Merging.html)
- [Git Merge Internals](https://git-scm.com/book/en/v2/Git-Tools-Advanced-Merging)
- [Operational Transformation vs Three-Way Merge](https://en.wikipedia.org/wiki/Operational_transformation)

---

**Implementation complete with full test coverage and production-ready conflict resolution.**
