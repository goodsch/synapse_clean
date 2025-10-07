# Operational Transformation for LogSeq Integration

## Overview

The Operational Transformation (OT) system provides real-time collaborative editing capabilities for LogSeq blocks with guaranteed convergence, even in the presence of concurrent edits.

## Features

- **Convergence Guarantee**: All clients converge to the same document state
- **Concurrent Editing**: Handle simultaneous edits from multiple users
- **Offline Support**: Sync changes made while offline with eventual consistency
- **Real-time Collaboration**: Enable live collaborative editing
- **Version Management**: Track document versions and resolve conflicts

## Architecture

### Core Components

1. **Operation Types** (`operational_transform.py`):
   - `InsertOp(pos, text)` - Insert text at position
   - `DeleteOp(pos, length)` - Delete text from position
   - `RetainOp(length)` - Keep text unchanged (for composition)

2. **OT Algorithm**:
   - `transform(op1, op2)` - Transform op1 against concurrent op2
   - `compose(op1, op2)` - Compose sequential operations
   - `apply_operation(text, op)` - Apply operation to document

3. **Conflict Resolver** (`conflict_resolver.py`):
   - Track pending edits with version numbers
   - Resolve concurrent edits using OT
   - Support two-way and three-way merge

## Usage Examples

### Basic Operation

```python
from src.integrations.logseq.conflict import (
    InsertOp, DeleteOp, transform, apply_operation
)

# Original document
doc = "Hello world"

# User A: Insert " beautiful" at position 5
op_a = InsertOp(5, " beautiful")

# User B: Insert "!" at position 11 (concurrent)
op_b = InsertOp(11, "!")

# Transform operations for convergence
a_prime = transform(op_a, op_b)  # Transform A against B
b_prime = transform(op_b, op_a)  # Transform B against A

# Both paths converge to same result
result1 = apply_operation(apply_operation(doc, op_a), b_prime)
result2 = apply_operation(apply_operation(doc, op_b), a_prime)

assert result1 == result2  # "Hello beautiful world!"
```

### Real-Time Collaboration

```python
from src.integrations.logseq.conflict import ConflictResolver
from datetime import datetime

# Initialize resolver
resolver = ConflictResolver()

# User 1 makes an edit
version1 = resolver.register_edit(
    block_id="block-123",
    operation=InsertOp(5, " beautiful"),
    user_id="user-1",
    timestamp=datetime.now()
)

# User 2 makes concurrent edit
version2 = resolver.register_edit(
    block_id="block-123",
    operation=InsertOp(11, "!"),
    user_id="user-2",
    timestamp=datetime.now()
)

# Resolve all concurrent edits
result = resolver.resolve_concurrent_edits(
    block_id="block-123",
    base_text="Hello world",
    base_version=0
)

print(result.resolved_text)  # "Hello beautiful world!"
print(f"Conflicts detected: {result.conflicts_detected}")
print(f"Resolution strategy: {result.resolution_strategy}")
```

### Offline Sync

```python
# User goes offline and makes multiple edits
offline_edits = [
    InsertOp(0, "Modified: "),
    InsertOp(23, " - updated"),
    DeleteOp(18, 4)
]

for i, op in enumerate(offline_edits):
    resolver.register_edit(
        block_id="block-456",
        operation=op,
        user_id="offline-user",
        timestamp=offline_start_time + timedelta(seconds=i)
    )

# Meanwhile, online user made a change
resolver.register_edit(
    block_id="block-456",
    operation=InsertOp(8, "new "),
    user_id="online-user",
    timestamp=offline_start_time + timedelta(seconds=1)
)

# When offline user syncs, resolve all conflicts
result = resolver.resolve_concurrent_edits(
    block_id="block-456",
    base_text="Original text",
    base_version=0
)

# All changes merged with OT algorithm
print(result.resolved_text)
```

### Two-Way Conflict Resolution

```python
# Resolve conflict between local and remote versions
result = resolver.resolve_two_way_conflict(
    local_text="Hello beautiful world",   # Local changes
    remote_text="Hello world!",           # Remote changes
    base_text="Hello world"               # Common ancestor
)

if result.conflicts_detected > 0:
    print(f"Merged with {result.resolution_strategy}")
    print(f"Result: {result.resolved_text}")
else:
    print("No conflicts - clean merge")
```

## Convergence Properties

The OT algorithm guarantees convergence through the transformation function:

```python
# Convergence property (C1):
# apply(apply(doc, A), transform(B, A)) == apply(apply(doc, B), transform(A, B))

doc = "ABC"
op_a = InsertOp(1, "X")  # AXBC
op_b = InsertOp(2, "Y")  # ABYC

# Path 1: Apply A, then transformed B
path1 = apply_operation(doc, op_a)              # AXBC
b_prime = transform(op_b, op_a)                 # Transform B against A
path1 = apply_operation(path1, b_prime)         # AXYBC

# Path 2: Apply B, then transformed A
path2 = apply_operation(doc, op_b)              # ABYC
a_prime = transform(op_a, op_b)                 # Transform A against B
path2 = apply_operation(path2, a_prime)         # AXYBC

assert path1 == path2  # Convergence guaranteed
```

## Integration with LogSeq Sync

### WebSocket Integration

```python
from src.integrations.logseq.realtime import WebSocketServer
from src.integrations.logseq.conflict import ConflictResolver

class LogSeqCollaborativeEditor:
    def __init__(self):
        self.resolver = ConflictResolver()
        self.ws_server = WebSocketServer()

    async def handle_edit(self, block_id: str, operation: Operation, user_id: str):
        # Register edit with version tracking
        version = self.resolver.register_edit(
            block_id=block_id,
            operation=operation,
            user_id=user_id
        )

        # Broadcast to other clients
        await self.ws_server.broadcast_operation(
            block_id=block_id,
            operation=operation,
            version=version
        )

    async def sync_block(self, block_id: str, base_text: str, base_version: int):
        # Resolve all pending edits
        result = self.resolver.resolve_concurrent_edits(
            block_id=block_id,
            base_text=base_text,
            base_version=base_version
        )

        # Update block in database
        await self.update_block(block_id, result.resolved_text)

        # Clear resolved edits
        self.resolver.clear_edits(block_id)

        return result
```

### Bidirectional Sync

```python
async def sync_logseq_block(
    block_id: str,
    logseq_content: str,
    synapse_content: str,
    last_sync_content: str
):
    """Sync LogSeq block with Synapse using OT."""

    resolver = ConflictResolver()

    # Resolve three-way conflict
    result = resolver.resolve_two_way_conflict(
        local_text=logseq_content,
        remote_text=synapse_content,
        base_text=last_sync_content
    )

    if result.conflicts_detected > 0:
        logger.warning(
            f"Resolved {result.conflicts_detected} conflicts "
            f"for block {block_id}"
        )

    # Update both sides with merged result
    await update_logseq_block(block_id, result.resolved_text)
    await update_synapse_block(block_id, result.resolved_text)

    # Store as new sync point
    await store_sync_point(block_id, result.resolved_text)

    return result
```

## Performance Characteristics

### Time Complexity

- **Transform**: O(1) for single operation pairs
- **Resolve n concurrent edits**: O(n²) due to pairwise transformations
- **Apply operation**: O(n) where n is document length

### Space Complexity

- **Operation storage**: O(k) where k is number of pending edits
- **Version tracking**: O(b) where b is number of blocks

### Optimization Tips

1. **Batch operations**: Compose sequential operations before applying
2. **Periodic cleanup**: Clear old pending edits after successful sync
3. **Version pruning**: Remove edits older than base version
4. **Throttle updates**: Rate-limit progress notifications in long edit sessions

## Testing

### Unit Tests

```bash
# Run OT algorithm tests
pytest tests/unit/integrations/logseq/test_operational_transform.py -v

# Run conflict resolver tests
pytest tests/unit/integrations/logseq/test_conflict_resolver.py -v
```

### Test Coverage

- ✅ All operation types (Insert, Delete, Retain)
- ✅ Transform combinations (Insert/Insert, Insert/Delete, Delete/Delete)
- ✅ Convergence property validation
- ✅ Edge cases (empty documents, overlapping operations)
- ✅ Real-world scenarios (collaborative editing, offline sync)
- ✅ Performance with many concurrent edits

## References

- **Operational Transformation Theory**:
  - Ellis, C.A., & Gibbs, S.J. (1989). "Operational Transformation in Real-Time Group Editors"
  - Ressel, M., et al. (1996). "Proving Correctness of Transformation Functions"

- **Implementation**:
  - Based on proven OT algorithms with convergence guarantees
  - Immutable operation design for functional correctness
  - Version-based conflict resolution for distributed systems

## Troubleshooting

### Common Issues

1. **Non-convergent results**:
   - Check that transform function handles all operation combinations
   - Verify operations are immutable (dataclass frozen=True)
   - Use test_convergence() to validate specific scenarios

2. **Version conflicts**:
   - Ensure version numbers are monotonically increasing
   - Clear old edits after successful sync
   - Track base version correctly when resolving

3. **Performance degradation**:
   - Limit concurrent edits per block (use batching)
   - Implement periodic cleanup of resolved edits
   - Consider operation composition to reduce transform count

### Debug Mode

```python
import logging

# Enable OT debug logging
logging.getLogger('src.integrations.logseq.conflict').setLevel(logging.DEBUG)

# This will log:
# - All registered edits with versions
# - Transform operations applied
# - Conflict resolution strategies
```

## Future Enhancements

- [ ] Undo/redo support with operation inversion
- [ ] Rich text operations (formatting, links)
- [ ] Optimistic UI with rollback on conflict
- [ ] Distributed vector clocks for causal ordering
- [ ] CRDT integration for additional conflict-free guarantees
