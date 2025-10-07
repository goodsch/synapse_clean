# Vector Clock-Based Conflict Resolution

## Overview

Vector clock-based conflict resolution provides causality-aware distributed synchronization for Logseq-Synapse sync operations. Unlike simple timestamp-based last-write-wins, vector clocks enable detection of true concurrent conflicts and intelligent resolution strategies.

## Architecture

### Core Components

1. **VectorClock**: Lamport vector clock implementation for causality tracking
2. **VectorClockConflictDetector**: Detects true concurrent conflicts
3. **VectorClockResolutionStrategy**: Causality-aware resolution strategy
4. **ConflictMetadata**: JSONB-stored metadata for PostgreSQL

### Integration Points

- **ConflictResolver**: Integrated as `ResolutionStrategy.VECTOR_CLOCK`
- **ResourceVersion**: Stores vector clocks in `metadata['vector_clock']`
- **PostgreSQL**: Conflict metadata stored in JSONB `conflict_metadata` field

## Usage

### Basic Setup

```python
from src.integrations.logseq.conflict.vector_clock import (
    VectorClock,
    create_vector_clock,
    sync_operation
)

# Create vector clock for client
logseq_clock = create_vector_clock('logseq-client')
synapse_clock = create_vector_clock('synapse-server')
```

### Synchronization Flow

```python
# 1. Local modification (increment)
logseq_clock.increment()  # {logseq-client: 1}

# 2. Sync to remote (merge)
synapse_clock.merge(logseq_clock)  # {logseq-client: 1, synapse-server: 1}

# 3. Remote modification
synapse_clock.increment()  # {logseq-client: 1, synapse-server: 2}

# 4. Conflict detection
from src.integrations.logseq.conflict.vector_clock import VectorClockConflictDetector

is_conflict, causality = VectorClockConflictDetector.detect_conflict(
    logseq_clock, synapse_clock
)
# Result: (False, CausalityRelation.HAPPENS_BEFORE)
```

### Conflict Resolution

```python
from src.integrations.logseq.conflict_resolution import (
    ResourceVersion,
    create_conflict,
    resolve_conflict,
    ResolutionStrategy
)
from datetime import datetime

# Create versions with vector clocks
logseq_version = ResourceVersion(
    resource_id='page-123',
    resource_type='page',
    modified_at=datetime.utcnow(),
    content_hash='abc123',
    metadata={'vector_clock': logseq_clock.to_dict()},
    source='logseq'
)

synapse_version = ResourceVersion(
    resource_id='page-123',
    resource_type='page',
    modified_at=datetime.utcnow(),
    content_hash='def456',
    metadata={'vector_clock': synapse_clock.to_dict()},
    source='synapse'
)

# Create conflict
conflict = await create_conflict(
    resource_id='page-123',
    resource_type='page',
    logseq_version=logseq_version,
    synapse_version=synapse_version,
    default_strategy=ResolutionStrategy.VECTOR_CLOCK
)

# Resolve using vector clocks
resolved = await resolve_conflict(
    conflict.conflict_id,
    strategy=ResolutionStrategy.VECTOR_CLOCK
)

print(f"Causality: {resolved.resolution_data['causality']}")
print(f"Recommended: {resolved.resolution_data['recommended_resolution']}")
```

## Causality Relations

### Happens-Before (A → B)

**Condition**: `A[i] ≤ B[i]` for all i, and exists j: `A[j] < B[j]`

**Example**:
```python
a = VectorClock({'logseq': 1, 'synapse': 0})
b = VectorClock({'logseq': 2, 'synapse': 0})
# a → b (a causally precedes b)
```

**Resolution**: Use newer version (B)

### Happens-After (B → A)

**Condition**: `B[i] ≤ A[i]` for all i, and exists j: `B[j] < A[j]`

**Example**:
```python
a = VectorClock({'logseq': 2, 'synapse': 1})
b = VectorClock({'logseq': 1, 'synapse': 0})
# b → a (b causally precedes a)
```

**Resolution**: Use newer version (A)

### Concurrent (A || B)

**Condition**: Neither happens-before nor happens-after

**Example**:
```python
a = VectorClock({'logseq': 2, 'synapse': 0})  # Logseq offline edit
b = VectorClock({'logseq': 1, 'synapse': 1})  # Synapse concurrent edit
# a || b (true conflict!)
```

**Resolution**: Requires merge strategy

### Equal (A == B)

**Condition**: `A[i] == B[i]` for all i

**Example**:
```python
a = VectorClock({'logseq': 2, 'synapse': 1})
b = VectorClock({'logseq': 2, 'synapse': 1})
# a == b (already synced)
```

**Resolution**: No action needed

## Resolution Strategies

### Automatic Resolution

Based on causality analysis:

| Causality | Strategy | Rationale |
|-----------|----------|-----------|
| `happens_before` | `synapse_wins` | Synapse version is causally newer |
| `happens_after` | `logseq_wins` | Logseq version is causally newer |
| `concurrent` | `merge` | True conflict requires merging |
| `equal` | `no_action` | Versions already synchronized |

### Custom Strategy

```python
from src.integrations.logseq.conflict.vector_clock import VectorClockResolutionStrategy

# Custom resolution logic
async def custom_resolve(conflict, logseq_clock, synapse_clock):
    is_conflict, causality = VectorClockConflictDetector.detect_conflict(
        logseq_clock, synapse_clock
    )

    if causality == CausalityRelation.CONCURRENT:
        # Custom concurrent handling
        # ... merge logic ...
        pass

    return await VectorClockResolutionStrategy.resolve_with_vector_clock(
        conflict, logseq_clock, synapse_clock
    )
```

## PostgreSQL Integration

### Schema

```sql
-- Add vector_clock column to sync_mappings
ALTER TABLE sync_mappings
ADD COLUMN vector_clock JSONB;

-- Index for efficient queries
CREATE INDEX idx_sync_mappings_vector_clock
ON sync_mappings USING GIN (vector_clock);
```

### Storage Format

```json
{
  "clocks": {
    "logseq-client": 5,
    "synapse-server": 3
  },
  "client_id": "logseq-client",
  "metadata": {
    "last_sync": "2025-01-03T10:30:00Z"
  }
}
```

### Conflict Metadata

Stored in `sync_conflicts.resolution_data` JSONB:

```json
{
  "strategy": "vector_clock",
  "causality": "concurrent",
  "is_true_conflict": true,
  "recommended_resolution": "merge",
  "logseq_clock": {...},
  "synapse_clock": {...},
  "conflict_metadata": {
    "logseq_clock": {...},
    "synapse_clock": {...},
    "causality": "concurrent",
    "detected_at": "2025-01-03T10:30:00Z",
    "resolution_strategy": "merge"
  }
}
```

## Real-World Scenarios

### Scenario 1: Offline Edit (No Conflict)

```python
# 1. Both synced
initial = VectorClock({'logseq': 5, 'synapse': 5})

# 2. Logseq goes offline, makes edit
logseq_clock = initial.copy()
logseq_clock.increment()  # {logseq: 6, synapse: 5}

# 3. Logseq comes online, syncs
synapse_clock = initial.copy()
synapse_clock.merge(logseq_clock)  # {logseq: 6, synapse: 6}

# Result: No conflict (happens-before)
```

### Scenario 2: Concurrent Edits (Conflict!)

```python
# 1. Both synced
initial = VectorClock({'logseq': 5, 'synapse': 5})

# 2. Logseq offline edit
logseq_clock = initial.copy()
logseq_clock.increment()  # {logseq: 6, synapse: 5}

# 3. Synapse concurrent edit
synapse_clock = initial.copy()
synapse_clock.increment()  # {logseq: 5, synapse: 6}

# 4. Sync - CONFLICT DETECTED
is_conflict, causality = VectorClockConflictDetector.detect_conflict(
    logseq_clock, synapse_clock
)
# Result: (True, CausalityRelation.CONCURRENT)
```

### Scenario 3: Three-Client Sync

```python
# Desktop, Mobile, Web clients
desktop = VectorClock({'desktop': 10, 'mobile': 5, 'web': 3})
mobile = VectorClock({'desktop': 8, 'mobile': 12, 'web': 4})
web = VectorClock({'desktop': 9, 'mobile': 6, 'web': 15})

# Detect relationships
desktop.concurrent(mobile)  # True (both made independent progress)
mobile.concurrent(web)      # True (both made independent progress)
desktop.concurrent(web)     # True (both made independent progress)
```

## API Reference

### VectorClock

```python
class VectorClock:
    def __init__(
        self,
        clocks: Dict[str, int] = None,
        client_id: Optional[str] = None,
        metadata: Dict[str, Any] = None
    )

    def increment(self, client_id: Optional[str] = None) -> VectorClock
    def merge(self, other: VectorClock) -> VectorClock
    def compare(self, other: VectorClock) -> CausalityRelation
    def happens_before(self, other: VectorClock) -> bool
    def happens_after(self, other: VectorClock) -> bool
    def concurrent(self, other: VectorClock) -> bool

    def to_dict(self) -> Dict[str, Any]
    def to_json(self) -> str

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> VectorClock

    @classmethod
    def from_json(cls, json_str: str) -> VectorClock
```

### VectorClockConflictDetector

```python
class VectorClockConflictDetector:
    @staticmethod
    def detect_conflict(
        logseq_clock: VectorClock,
        synapse_clock: VectorClock
    ) -> Tuple[bool, CausalityRelation]

    @staticmethod
    def create_metadata(
        logseq_clock: VectorClock,
        synapse_clock: VectorClock,
        resolution_strategy: Optional[str] = None
    ) -> ConflictMetadata

    @staticmethod
    def recommend_resolution(
        causality: CausalityRelation
    ) -> str
```

### Helper Functions

```python
def create_vector_clock(
    client_id: str,
    initial_clocks: Optional[Dict[str, int]] = None
) -> VectorClock

def sync_operation(
    clock: VectorClock,
    operation_type: str = "local"
) -> VectorClock
```

## Testing

Run comprehensive test suite:

```bash
pytest tests/unit/integrations/test_vector_clock.py -v
```

Test coverage includes:
- Basic operations (increment, merge)
- Causality detection (happens-before, concurrent, equal)
- Conflict detection and metadata
- Serialization/deserialization
- Real-world sync scenarios
- Edge cases and error handling

## Performance Considerations

1. **Clock Size**: O(n) space where n = number of clients
2. **Comparison**: O(n) time complexity
3. **Merge**: O(n) time complexity
4. **Storage**: JSONB indexing in PostgreSQL for efficient queries

## Best Practices

1. **Always increment on local changes**: Ensures causality tracking
2. **Merge on remote sync**: Preserves happens-before relationships
3. **Store clocks in metadata**: Keep separate from business logic
4. **Handle missing clocks gracefully**: Fall back to timestamp-based resolution
5. **Index JSONB fields**: Optimize PostgreSQL queries on vector clocks

## Migration Guide

### From Last-Write-Wins

```python
# Old (timestamp-based)
if logseq_version.modified_at > synapse_version.modified_at:
    winner = logseq_version
else:
    winner = synapse_version

# New (causality-based)
logseq_clock = VectorClock.from_dict(logseq_version.metadata['vector_clock'])
synapse_clock = VectorClock.from_dict(synapse_version.metadata['vector_clock'])

if logseq_clock.happens_after(synapse_clock):
    winner = logseq_version
elif synapse_clock.happens_after(logseq_clock):
    winner = synapse_version
else:
    # True conflict - requires merge
    winner = merge_strategy(logseq_version, synapse_version)
```

### Database Migration

```sql
-- Add vector_clock column
ALTER TABLE sync_mappings ADD COLUMN vector_clock JSONB;

-- Initialize for existing rows
UPDATE sync_mappings
SET vector_clock = jsonb_build_object(
    'clocks', jsonb_build_object('client_id', 0),
    'client_id', 'migration',
    'metadata', jsonb_build_object()
);

-- Create index
CREATE INDEX idx_sync_mappings_vector_clock
ON sync_mappings USING GIN (vector_clock);
```

## References

- Lamport, Leslie (1978). "Time, Clocks, and the Ordering of Events in a Distributed System"
- Fidge, Colin (1988). "Timestamps in Message-Passing Systems That Preserve the Partial Ordering"
- Implementation: `/src/integrations/logseq/conflict/vector_clock.py`
- Tests: `/tests/unit/integrations/test_vector_clock.py`
