"""
Vector Clock-Based Conflict Detection for Logseq Sync

Implements Lamport vector clocks for causality-aware distributed conflict resolution,
replacing simple last-write-wins with sophisticated happens-before analysis.

Key Concepts:
- Lamport Vector Clocks: Track causality in distributed systems
- Happens-Before Relation: Determine if events are causally ordered
- Concurrent Events: Detect true conflicts requiring resolution
- Per-Client Tracking: Maintain separate clock counters for each sync client

Reference: Lamport, Leslie (1978). "Time, Clocks, and the Ordering of Events in a Distributed System"
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field, asdict
from datetime import datetime
from enum import Enum
from typing import Dict, Optional, Any, Tuple

logger = logging.getLogger(__name__)


class CausalityRelation(str, Enum):
    """Causality relationships between vector clocks"""
    HAPPENS_BEFORE = "happens_before"  # A causally precedes B (A → B)
    HAPPENS_AFTER = "happens_after"    # B causally precedes A (B → A)
    CONCURRENT = "concurrent"          # A and B are causally independent (A || B)
    EQUAL = "equal"                    # A and B are identical


@dataclass
class VectorClock:
    """
    Lamport Vector Clock for distributed causality tracking.

    A vector clock is a data structure used to determine the partial ordering
    of events in a distributed system and detect causality violations.

    Structure:
        {client_id: counter, ...}

    Example:
        Client A: {A: 3, B: 1, C: 0}  # A has 3 events, seen 1 from B, 0 from C
        Client B: {A: 2, B: 4, C: 1}  # B has 4 events, seen 2 from A, 1 from C

    Attributes:
        clocks: Mapping of client_id to event counter
        client_id: ID of the client that owns this clock
        metadata: Optional metadata for debugging/auditing
    """

    clocks: Dict[str, int] = field(default_factory=dict)
    client_id: Optional[str] = None
    metadata: Dict[str, Any] = field(default_factory=dict)

    def __post_init__(self):
        """Initialize clock for own client if provided"""
        if self.client_id and self.client_id not in self.clocks:
            self.clocks[self.client_id] = 0

    def increment(self, client_id: Optional[str] = None) -> VectorClock:
        """
        Increment local clock counter (Lamport rule 1: before local event).

        Args:
            client_id: Client ID to increment (defaults to self.client_id)

        Returns:
            Self for method chaining

        Example:
            clock = VectorClock(client_id='A')
            clock.increment()  # {A: 1}
            clock.increment()  # {A: 2}
        """
        cid = client_id or self.client_id
        if not cid:
            raise ValueError("client_id required for increment")

        if cid not in self.clocks:
            self.clocks[cid] = 0

        self.clocks[cid] += 1

        logger.debug(f"Incremented clock for {cid}: {self.clocks[cid]}")
        return self

    def merge(self, other: VectorClock) -> VectorClock:
        """
        Merge with remote clock (Lamport rule 2: on message receive).

        Takes element-wise maximum of both clocks, then increments own counter.
        This ensures causality is preserved when receiving remote updates.

        Args:
            other: Remote vector clock to merge

        Returns:
            Self for method chaining

        Example:
            local = VectorClock({'A': 3, 'B': 1}, client_id='A')
            remote = VectorClock({'A': 2, 'B': 4, 'C': 1})

            local.merge(remote)
            # Result: {'A': 4, 'B': 4, 'C': 1}  (max + local increment)
        """
        # Element-wise max
        all_clients = set(self.clocks.keys()) | set(other.clocks.keys())

        for client in all_clients:
            self_val = self.clocks.get(client, 0)
            other_val = other.clocks.get(client, 0)
            self.clocks[client] = max(self_val, other_val)

        # Increment own counter after merge
        if self.client_id:
            self.clocks[self.client_id] = self.clocks.get(self.client_id, 0) + 1

        logger.debug(f"Merged clocks: {self.clocks}")
        return self

    def compare(self, other: VectorClock) -> CausalityRelation:
        """
        Compare with another vector clock to determine causality.

        Causality Rules:
        - A → B (happens-before): A[i] <= B[i] for all i, and exists j: A[j] < B[j]
        - B → A (happens-after): B[i] <= A[i] for all i, and exists j: B[j] < A[j]
        - A || B (concurrent): Neither happens-before nor happens-after
        - A == B (equal): A[i] == B[i] for all i

        Args:
            other: Vector clock to compare with

        Returns:
            CausalityRelation indicating relationship

        Example:
            a = VectorClock({'A': 3, 'B': 1})
            b = VectorClock({'A': 4, 'B': 1})
            a.compare(b)  # HAPPENS_BEFORE (a → b)

            c = VectorClock({'A': 3, 'B': 2})
            d = VectorClock({'A': 4, 'B': 1})
            c.compare(d)  # CONCURRENT (c || d)
        """
        all_clients = set(self.clocks.keys()) | set(other.clocks.keys())

        self_less = False
        self_greater = False

        for client in all_clients:
            self_val = self.clocks.get(client, 0)
            other_val = other.clocks.get(client, 0)

            if self_val < other_val:
                self_less = True
            elif self_val > other_val:
                self_greater = True

        # Determine relation
        if not self_less and not self_greater:
            return CausalityRelation.EQUAL
        elif self_less and not self_greater:
            return CausalityRelation.HAPPENS_BEFORE
        elif self_greater and not self_less:
            return CausalityRelation.HAPPENS_AFTER
        else:
            return CausalityRelation.CONCURRENT

    def happens_before(self, other: VectorClock) -> bool:
        """
        Check if this clock happens-before other (A → B).

        Args:
            other: Vector clock to compare with

        Returns:
            True if self → other (causally precedes)
        """
        return self.compare(other) == CausalityRelation.HAPPENS_BEFORE

    def happens_after(self, other: VectorClock) -> bool:
        """
        Check if this clock happens-after other (B → A).

        Args:
            other: Vector clock to compare with

        Returns:
            True if other → self (causally follows)
        """
        return self.compare(other) == CausalityRelation.HAPPENS_AFTER

    def concurrent(self, other: VectorClock) -> bool:
        """
        Check if this clock is concurrent with other (A || B).

        Concurrent clocks indicate a true conflict - both operations
        happened independently without knowledge of each other.

        Args:
            other: Vector clock to compare with

        Returns:
            True if concurrent (conflict detected)
        """
        return self.compare(other) == CausalityRelation.CONCURRENT

    def to_dict(self) -> Dict[str, Any]:
        """
        Serialize vector clock to dictionary for JSON storage.

        Returns:
            Dictionary representation suitable for PostgreSQL JSONB
        """
        return {
            'clocks': self.clocks,
            'client_id': self.client_id,
            'metadata': self.metadata
        }

    def to_json(self) -> str:
        """
        Serialize vector clock to JSON string.

        Returns:
            JSON string representation
        """
        return json.dumps(self.to_dict(), sort_keys=True)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> VectorClock:
        """
        Deserialize vector clock from dictionary.

        Args:
            data: Dictionary from PostgreSQL JSONB

        Returns:
            VectorClock instance
        """
        return cls(
            clocks=data.get('clocks', {}),
            client_id=data.get('client_id'),
            metadata=data.get('metadata', {})
        )

    @classmethod
    def from_json(cls, json_str: str) -> VectorClock:
        """
        Deserialize vector clock from JSON string.

        Args:
            json_str: JSON string representation

        Returns:
            VectorClock instance
        """
        data = json.loads(json_str)
        return cls.from_dict(data)

    def copy(self) -> VectorClock:
        """
        Create a deep copy of this vector clock.

        Returns:
            New VectorClock instance with copied data
        """
        return VectorClock(
            clocks=self.clocks.copy(),
            client_id=self.client_id,
            metadata=self.metadata.copy()
        )

    def __repr__(self) -> str:
        """String representation for debugging"""
        return f"VectorClock(clocks={self.clocks}, client_id='{self.client_id}')"

    def __eq__(self, other: object) -> bool:
        """Equality comparison"""
        if not isinstance(other, VectorClock):
            return NotImplemented
        return self.compare(other) == CausalityRelation.EQUAL


@dataclass
class ConflictMetadata:
    """
    Metadata for vector clock-based conflict detection.

    Stored in PostgreSQL sync_mappings.conflict_metadata JSONB field.

    Attributes:
        logseq_clock: Vector clock from Logseq side
        synapse_clock: Vector clock from Synapse side
        causality: Detected causality relation
        detected_at: Timestamp of detection
        resolution_strategy: Strategy to use for resolution
    """

    logseq_clock: VectorClock
    synapse_clock: VectorClock
    causality: CausalityRelation
    detected_at: datetime
    resolution_strategy: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSONB storage"""
        return {
            'logseq_clock': self.logseq_clock.to_dict(),
            'synapse_clock': self.synapse_clock.to_dict(),
            'causality': self.causality.value,
            'detected_at': self.detected_at.isoformat(),
            'resolution_strategy': self.resolution_strategy
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> ConflictMetadata:
        """Deserialize from JSONB dictionary"""
        return cls(
            logseq_clock=VectorClock.from_dict(data['logseq_clock']),
            synapse_clock=VectorClock.from_dict(data['synapse_clock']),
            causality=CausalityRelation(data['causality']),
            detected_at=datetime.fromisoformat(data['detected_at']),
            resolution_strategy=data.get('resolution_strategy')
        )


class VectorClockConflictDetector:
    """
    Vector clock-based conflict detector for distributed sync.

    Detects true concurrent conflicts using happens-before analysis,
    enabling causality-aware resolution strategies.
    """

    @staticmethod
    def detect_conflict(
        logseq_clock: VectorClock,
        synapse_clock: VectorClock
    ) -> Tuple[bool, CausalityRelation]:
        """
        Detect if two clocks represent a conflict.

        Args:
            logseq_clock: Vector clock from Logseq
            synapse_clock: Vector clock from Synapse

        Returns:
            (is_conflict, causality_relation)

        Examples:
            # No conflict - Logseq causally precedes Synapse
            logseq = VectorClock({'A': 1, 'B': 0})
            synapse = VectorClock({'A': 2, 'B': 0})
            detect_conflict(logseq, synapse)  # (False, HAPPENS_BEFORE)

            # Conflict - Concurrent updates
            logseq = VectorClock({'A': 2, 'B': 0})
            synapse = VectorClock({'A': 1, 'B': 1})
            detect_conflict(logseq, synapse)  # (True, CONCURRENT)
        """
        causality = logseq_clock.compare(synapse_clock)

        # True conflict only if concurrent
        is_conflict = causality == CausalityRelation.CONCURRENT

        if is_conflict:
            logger.warning(
                f"Concurrent conflict detected: "
                f"Logseq={logseq_clock.clocks}, Synapse={synapse_clock.clocks}"
            )
        else:
            logger.debug(f"No conflict: {causality.value}")

        return is_conflict, causality

    @staticmethod
    def create_metadata(
        logseq_clock: VectorClock,
        synapse_clock: VectorClock,
        resolution_strategy: Optional[str] = None
    ) -> ConflictMetadata:
        """
        Create conflict metadata for storage.

        Args:
            logseq_clock: Logseq vector clock
            synapse_clock: Synapse vector clock
            resolution_strategy: Optional resolution strategy

        Returns:
            ConflictMetadata for JSONB storage
        """
        _, causality = VectorClockConflictDetector.detect_conflict(
            logseq_clock, synapse_clock
        )

        return ConflictMetadata(
            logseq_clock=logseq_clock,
            synapse_clock=synapse_clock,
            causality=causality,
            detected_at=datetime.utcnow(),
            resolution_strategy=resolution_strategy
        )

    @staticmethod
    def recommend_resolution(
        causality: CausalityRelation
    ) -> str:
        """
        Recommend resolution strategy based on causality.

        Args:
            causality: Detected causality relation

        Returns:
            Recommended resolution strategy name
        """
        if causality == CausalityRelation.HAPPENS_BEFORE:
            return "synapse_wins"  # Synapse is newer, use it
        elif causality == CausalityRelation.HAPPENS_AFTER:
            return "logseq_wins"  # Logseq is newer, use it
        elif causality == CausalityRelation.CONCURRENT:
            return "merge"  # True conflict, try merging
        else:  # EQUAL
            return "no_action"  # Already synced


# ==================== Integration with ConflictResolver ====================

class VectorClockResolutionStrategy:
    """
    Vector clock-based resolution strategy for ConflictResolver.

    Integrates with existing ConflictResolver from conflict_resolution.py
    to provide causality-aware conflict resolution.
    """

    @staticmethod
    async def resolve_with_vector_clock(
        conflict,  # ConflictInfo from conflict_resolution.py
        logseq_clock: VectorClock,
        synapse_clock: VectorClock
    ):
        """
        Resolve conflict using vector clock causality analysis.

        Args:
            conflict: ConflictInfo object from conflict_resolution.py
            logseq_clock: Logseq vector clock
            synapse_clock: Synapse vector clock

        Returns:
            Updated conflict with resolution data
        """
        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            logseq_clock, synapse_clock
        )

        # Get recommended strategy
        strategy = VectorClockConflictDetector.recommend_resolution(causality)

        # Create metadata
        metadata = VectorClockConflictDetector.create_metadata(
            logseq_clock, synapse_clock, strategy
        )

        # Update conflict resolution data
        conflict.resolution_data = {
            "strategy": "vector_clock",
            "causality": causality.value,
            "is_true_conflict": is_conflict,
            "recommended_resolution": strategy,
            "logseq_clock": logseq_clock.to_dict(),
            "synapse_clock": synapse_clock.to_dict(),
            "conflict_metadata": metadata.to_dict()
        }

        logger.info(
            f"Vector clock resolution: {causality.value} → {strategy} "
            f"(conflict={is_conflict})"
        )

        return conflict


# ==================== Public API ====================

def create_vector_clock(client_id: str, initial_clocks: Optional[Dict[str, int]] = None) -> VectorClock:
    """
    Create a new vector clock for a client.

    Args:
        client_id: Unique identifier for the client
        initial_clocks: Optional initial clock values

    Returns:
        Initialized VectorClock
    """
    clock = VectorClock(client_id=client_id)
    if initial_clocks:
        clock.clocks = initial_clocks.copy()
    return clock


def sync_operation(clock: VectorClock, operation_type: str = "local") -> VectorClock:
    """
    Perform a sync operation with vector clock update.

    Args:
        clock: Current vector clock
        operation_type: "local" for local changes, "remote" for received changes

    Returns:
        Updated vector clock
    """
    if operation_type == "local":
        return clock.increment()
    else:
        # For remote operations, merge would happen with remote clock
        logger.debug(f"Remote operation on {clock.client_id}")
        return clock
