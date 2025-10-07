"""
Unit tests for Vector Clock conflict detection and resolution.

Tests cover:
- Basic vector clock operations (increment, merge, compare)
- Causality detection (happens-before, concurrent, equal)
- Conflict detection and metadata generation
- Serialization/deserialization (JSON, dict)
- Integration with ConflictResolver
"""

import pytest
from datetime import datetime
from src.integrations.logseq.conflict.vector_clock import (
    VectorClock,
    CausalityRelation,
    ConflictMetadata,
    VectorClockConflictDetector,
    VectorClockResolutionStrategy,
    create_vector_clock,
    sync_operation
)


class TestVectorClockBasicOperations:
    """Test basic vector clock operations"""

    def test_create_clock(self):
        """Test clock creation and initialization"""
        clock = VectorClock(client_id='A')
        assert clock.client_id == 'A'
        assert clock.clocks == {'A': 0}
        assert clock.metadata == {}

    def test_create_with_initial_clocks(self):
        """Test clock creation with initial values"""
        clock = VectorClock(clocks={'A': 3, 'B': 1}, client_id='A')
        assert clock.clocks == {'A': 3, 'B': 1}

    def test_increment_local(self):
        """Test local clock increment"""
        clock = VectorClock(client_id='A')
        clock.increment()
        assert clock.clocks['A'] == 1

        clock.increment()
        assert clock.clocks['A'] == 2

    def test_increment_specific_client(self):
        """Test incrementing specific client counter"""
        clock = VectorClock(client_id='A')
        clock.increment('B')
        assert clock.clocks['B'] == 1
        assert clock.clocks['A'] == 0

    def test_increment_without_client_id(self):
        """Test that increment fails without client_id"""
        clock = VectorClock()
        with pytest.raises(ValueError):
            clock.increment()


class TestVectorClockMerge:
    """Test vector clock merge operations"""

    def test_merge_basic(self):
        """Test basic clock merge (element-wise max)"""
        local = VectorClock({'A': 3, 'B': 1}, client_id='A')
        remote = VectorClock({'A': 2, 'B': 4, 'C': 1})

        local.merge(remote)

        # Element-wise max + local increment
        assert local.clocks['A'] == 4  # max(3,2) + 1
        assert local.clocks['B'] == 4  # max(1,4)
        assert local.clocks['C'] == 1  # max(0,1)

    def test_merge_new_clients(self):
        """Test merge with previously unseen clients"""
        local = VectorClock({'A': 2}, client_id='A')
        remote = VectorClock({'B': 3, 'C': 1})

        local.merge(remote)

        assert 'B' in local.clocks
        assert 'C' in local.clocks
        assert local.clocks['A'] == 3  # incremented after merge

    def test_merge_increments_local(self):
        """Test that merge increments local counter"""
        local = VectorClock({'A': 5}, client_id='A')
        remote = VectorClock({'A': 3})

        local.merge(remote)
        assert local.clocks['A'] == 6  # max(5,3) + 1


class TestCausalityDetection:
    """Test causality relationship detection"""

    def test_happens_before(self):
        """Test happens-before detection (A → B)"""
        a = VectorClock({'A': 1, 'B': 0})
        b = VectorClock({'A': 2, 'B': 0})

        assert a.compare(b) == CausalityRelation.HAPPENS_BEFORE
        assert a.happens_before(b) is True
        assert a.happens_after(b) is False
        assert a.concurrent(b) is False

    def test_happens_after(self):
        """Test happens-after detection (B → A)"""
        a = VectorClock({'A': 2, 'B': 1})
        b = VectorClock({'A': 1, 'B': 0})

        assert a.compare(b) == CausalityRelation.HAPPENS_AFTER
        assert a.happens_before(b) is False
        assert a.happens_after(b) is True
        assert a.concurrent(b) is False

    def test_concurrent(self):
        """Test concurrent detection (A || B)"""
        a = VectorClock({'A': 2, 'B': 0})
        b = VectorClock({'A': 1, 'B': 1})

        assert a.compare(b) == CausalityRelation.CONCURRENT
        assert a.happens_before(b) is False
        assert a.happens_after(b) is False
        assert a.concurrent(b) is True

    def test_equal(self):
        """Test equality detection"""
        a = VectorClock({'A': 2, 'B': 1})
        b = VectorClock({'A': 2, 'B': 1})

        assert a.compare(b) == CausalityRelation.EQUAL
        assert a == b

    def test_complex_happens_before(self):
        """Test complex happens-before scenario"""
        # A has progressed from B's state
        a = VectorClock({'A': 3, 'B': 2, 'C': 1})
        b = VectorClock({'A': 5, 'B': 2, 'C': 1})

        assert a.compare(b) == CausalityRelation.HAPPENS_BEFORE

    def test_complex_concurrent(self):
        """Test complex concurrent scenario"""
        # Both have made independent progress
        a = VectorClock({'A': 3, 'B': 1, 'C': 0})
        b = VectorClock({'A': 2, 'B': 2, 'C': 1})

        assert a.compare(b) == CausalityRelation.CONCURRENT


class TestConflictDetection:
    """Test conflict detection using vector clocks"""

    def test_no_conflict_happens_before(self):
        """Test no conflict when happens-before relation exists"""
        logseq = VectorClock({'A': 1, 'B': 0})
        synapse = VectorClock({'A': 2, 'B': 0})

        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            logseq, synapse
        )

        assert is_conflict is False
        assert causality == CausalityRelation.HAPPENS_BEFORE

    def test_true_conflict_concurrent(self):
        """Test true conflict detection for concurrent updates"""
        logseq = VectorClock({'A': 2, 'B': 0})
        synapse = VectorClock({'A': 1, 'B': 1})

        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            logseq, synapse
        )

        assert is_conflict is True
        assert causality == CausalityRelation.CONCURRENT

    def test_no_conflict_equal(self):
        """Test no conflict when clocks are equal"""
        logseq = VectorClock({'A': 2, 'B': 1})
        synapse = VectorClock({'A': 2, 'B': 1})

        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            logseq, synapse
        )

        assert is_conflict is False
        assert causality == CausalityRelation.EQUAL


class TestResolutionRecommendations:
    """Test resolution strategy recommendations"""

    def test_recommend_synapse_wins(self):
        """Test synapse_wins recommendation for happens-before"""
        strategy = VectorClockConflictDetector.recommend_resolution(
            CausalityRelation.HAPPENS_BEFORE
        )
        assert strategy == "synapse_wins"

    def test_recommend_logseq_wins(self):
        """Test logseq_wins recommendation for happens-after"""
        strategy = VectorClockConflictDetector.recommend_resolution(
            CausalityRelation.HAPPENS_AFTER
        )
        assert strategy == "logseq_wins"

    def test_recommend_merge(self):
        """Test merge recommendation for concurrent"""
        strategy = VectorClockConflictDetector.recommend_resolution(
            CausalityRelation.CONCURRENT
        )
        assert strategy == "merge"

    def test_recommend_no_action(self):
        """Test no_action recommendation for equal"""
        strategy = VectorClockConflictDetector.recommend_resolution(
            CausalityRelation.EQUAL
        )
        assert strategy == "no_action"


class TestSerialization:
    """Test vector clock serialization/deserialization"""

    def test_to_dict(self):
        """Test conversion to dictionary"""
        clock = VectorClock({'A': 3, 'B': 1}, client_id='A')
        clock.metadata = {'last_sync': '2025-01-03'}

        data = clock.to_dict()

        assert data['clocks'] == {'A': 3, 'B': 1}
        assert data['client_id'] == 'A'
        assert data['metadata'] == {'last_sync': '2025-01-03'}

    def test_from_dict(self):
        """Test creation from dictionary"""
        data = {
            'clocks': {'A': 3, 'B': 1},
            'client_id': 'A',
            'metadata': {'last_sync': '2025-01-03'}
        }

        clock = VectorClock.from_dict(data)

        assert clock.clocks == {'A': 3, 'B': 1}
        assert clock.client_id == 'A'
        assert clock.metadata == {'last_sync': '2025-01-03'}

    def test_to_json(self):
        """Test JSON serialization"""
        clock = VectorClock({'A': 2, 'B': 1}, client_id='A')
        json_str = clock.to_json()

        assert '"clocks"' in json_str
        assert '"A": 2' in json_str

    def test_from_json(self):
        """Test JSON deserialization"""
        json_str = '{"clocks": {"A": 2, "B": 1}, "client_id": "A", "metadata": {}}'
        clock = VectorClock.from_json(json_str)

        assert clock.clocks == {'A': 2, 'B': 1}
        assert clock.client_id == 'A'

    def test_round_trip(self):
        """Test serialization round-trip preserves data"""
        original = VectorClock({'A': 5, 'B': 3, 'C': 1}, client_id='B')
        original.metadata = {'test': 'data'}

        # Dict round-trip
        data = original.to_dict()
        restored = VectorClock.from_dict(data)
        assert restored == original

        # JSON round-trip
        json_str = original.to_json()
        restored_json = VectorClock.from_json(json_str)
        assert restored_json == original


class TestConflictMetadata:
    """Test conflict metadata creation and storage"""

    def test_create_metadata(self):
        """Test conflict metadata creation"""
        logseq = VectorClock({'A': 2, 'B': 0}, client_id='A')
        synapse = VectorClock({'A': 1, 'B': 1}, client_id='B')

        metadata = VectorClockConflictDetector.create_metadata(
            logseq, synapse, "merge"
        )

        assert metadata.logseq_clock == logseq
        assert metadata.synapse_clock == synapse
        assert metadata.causality == CausalityRelation.CONCURRENT
        assert metadata.resolution_strategy == "merge"
        assert isinstance(metadata.detected_at, datetime)

    def test_metadata_serialization(self):
        """Test metadata serialization for JSONB storage"""
        logseq = VectorClock({'A': 1}, client_id='A')
        synapse = VectorClock({'B': 1}, client_id='B')

        metadata = VectorClockConflictDetector.create_metadata(
            logseq, synapse
        )

        data = metadata.to_dict()

        assert 'logseq_clock' in data
        assert 'synapse_clock' in data
        assert 'causality' in data
        assert 'detected_at' in data

    def test_metadata_deserialization(self):
        """Test metadata deserialization from JSONB"""
        data = {
            'logseq_clock': {'clocks': {'A': 1}, 'client_id': 'A', 'metadata': {}},
            'synapse_clock': {'clocks': {'B': 1}, 'client_id': 'B', 'metadata': {}},
            'causality': 'concurrent',
            'detected_at': '2025-01-03T10:00:00',
            'resolution_strategy': 'merge'
        }

        metadata = ConflictMetadata.from_dict(data)

        assert metadata.logseq_clock.clocks == {'A': 1}
        assert metadata.synapse_clock.clocks == {'B': 1}
        assert metadata.causality == CausalityRelation.CONCURRENT
        assert metadata.resolution_strategy == 'merge'


class TestVectorClockCopy:
    """Test vector clock copy functionality"""

    def test_copy_independence(self):
        """Test that copy creates independent instance"""
        original = VectorClock({'A': 2, 'B': 1}, client_id='A')
        copy = original.copy()

        # Modify copy
        copy.increment()

        # Original unchanged
        assert original.clocks['A'] == 2
        assert copy.clocks['A'] == 3

    def test_copy_equality(self):
        """Test that copy is initially equal"""
        original = VectorClock({'A': 2, 'B': 1}, client_id='A')
        copy = original.copy()

        assert copy == original


class TestPublicAPI:
    """Test public API helper functions"""

    def test_create_vector_clock(self):
        """Test create_vector_clock helper"""
        clock = create_vector_clock('client-123')

        assert clock.client_id == 'client-123'
        assert clock.clocks == {'client-123': 0}

    def test_create_with_initial(self):
        """Test create_vector_clock with initial values"""
        clock = create_vector_clock('A', {'A': 5, 'B': 2})

        assert clock.clocks == {'A': 5, 'B': 2}

    def test_sync_operation_local(self):
        """Test sync_operation for local changes"""
        clock = create_vector_clock('A')
        updated = sync_operation(clock, 'local')

        assert updated.clocks['A'] == 1

    def test_sync_operation_remote(self):
        """Test sync_operation for remote changes"""
        clock = create_vector_clock('A')
        updated = sync_operation(clock, 'remote')

        # Remote operation doesn't auto-increment
        assert updated.clocks['A'] == 0


class TestRealWorldScenarios:
    """Test real-world synchronization scenarios"""

    def test_logseq_synapse_concurrent_edit(self):
        """Test concurrent edit detection in Logseq-Synapse sync"""
        # Initial state: both synced
        initial = VectorClock({'logseq': 5, 'synapse': 5})

        # Logseq makes offline edit
        logseq_clock = initial.copy()
        logseq_clock.increment('logseq')  # {logseq: 6, synapse: 5}

        # Synapse makes concurrent edit
        synapse_clock = initial.copy()
        synapse_clock.increment('synapse')  # {logseq: 5, synapse: 6}

        # Detect conflict
        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            logseq_clock, synapse_clock
        )

        assert is_conflict is True
        assert causality == CausalityRelation.CONCURRENT

    def test_logseq_pull_synapse_push(self):
        """Test Logseq pull followed by Synapse push (no conflict)"""
        # Synapse makes change
        synapse_clock = VectorClock({'logseq': 3, 'synapse': 4}, client_id='synapse')
        synapse_clock.increment()  # {logseq: 3, synapse: 5}

        # Logseq pulls and merges
        logseq_clock = VectorClock({'logseq': 3, 'synapse': 4}, client_id='logseq')
        logseq_clock.merge(synapse_clock)  # {logseq: 4, synapse: 5}

        # No conflict - Logseq has seen Synapse's changes
        is_conflict, causality = VectorClockConflictDetector.detect_conflict(
            synapse_clock, logseq_clock
        )

        assert is_conflict is False
        assert causality == CausalityRelation.HAPPENS_BEFORE

    def test_three_client_sync(self):
        """Test three-client synchronization scenario"""
        # Three clients: Desktop, Mobile, Web
        desktop = VectorClock({'desktop': 10, 'mobile': 5, 'web': 3}, client_id='desktop')
        mobile = VectorClock({'desktop': 8, 'mobile': 12, 'web': 4}, client_id='mobile')
        web = VectorClock({'desktop': 9, 'mobile': 6, 'web': 15}, client_id='web')

        # Desktop and Mobile are concurrent
        assert desktop.concurrent(mobile)

        # Mobile and Web are also concurrent (both have made independent progress)
        assert mobile.concurrent(web)

    def test_merge_cascade(self):
        """Test cascade of merges across multiple clients"""
        # Initial: Client A makes changes
        a = VectorClock({'A': 3, 'B': 0, 'C': 0}, client_id='A')

        # B merges A's changes and adds own
        b = VectorClock({'A': 0, 'B': 2, 'C': 0}, client_id='B')
        b.merge(a)  # {A: 3, B: 3, C: 0}

        # C merges B's changes (which include A's changes)
        c = VectorClock({'A': 0, 'B': 0, 'C': 1}, client_id='C')
        c.merge(b)  # {A: 3, B: 3, C: 2}

        # C now has transitively seen A's changes
        assert c.clocks['A'] == 3
        assert c.clocks['B'] == 3
        assert c.clocks['C'] == 2


class TestEdgeCases:
    """Test edge cases and error handling"""

    def test_empty_clocks(self):
        """Test comparison with empty clocks"""
        a = VectorClock({})
        b = VectorClock({})

        assert a.compare(b) == CausalityRelation.EQUAL

    def test_different_client_sets(self):
        """Test clocks with completely different client sets"""
        a = VectorClock({'A': 1, 'B': 1})
        b = VectorClock({'C': 1, 'D': 1})

        assert a.concurrent(b)

    def test_repr(self):
        """Test string representation"""
        clock = VectorClock({'A': 2}, client_id='A')
        repr_str = repr(clock)

        assert 'VectorClock' in repr_str
        assert "'A': 2" in repr_str

    def test_metadata_preservation(self):
        """Test that metadata is preserved through operations"""
        clock = VectorClock({'A': 1}, client_id='A')
        clock.metadata = {'source': 'logseq', 'page_id': 123}

        clock.increment()

        assert clock.metadata == {'source': 'logseq', 'page_id': 123}


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
