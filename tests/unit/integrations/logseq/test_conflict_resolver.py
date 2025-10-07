"""
Tests for ConflictResolver with Operational Transformation integration.

Tests:
- Concurrent edit resolution
- Version management
- Real-time collaboration scenarios
- Offline-first sync with eventual consistency
"""

import pytest
from datetime import datetime, timedelta
from src.integrations.logseq.conflict.conflict_resolver import (
    ConflictResolver, Edit, ConflictResolution
)
from src.integrations.logseq.conflict.operational_transform import (
    InsertOp, DeleteOp
)


class TestConflictResolver:
    """Test basic conflict resolver functionality."""

    @pytest.fixture
    def resolver(self):
        """Create a fresh resolver for each test."""
        return ConflictResolver()

    def test_register_single_edit(self, resolver):
        """Test registering a single edit."""
        op = InsertOp(5, "hello")
        version = resolver.register_edit("block-1", op, "user-1")

        assert version == 1
        assert resolver.get_version("block-1") == 1
        edits = resolver.get_pending_edits("block-1")
        assert len(edits) == 1
        assert edits[0].operation == op
        assert edits[0].user_id == "user-1"

    def test_register_multiple_edits(self, resolver):
        """Test registering multiple edits increments version."""
        op1 = InsertOp(5, "hello")
        op2 = DeleteOp(0, 3)

        v1 = resolver.register_edit("block-1", op1, "user-1")
        v2 = resolver.register_edit("block-1", op2, "user-2")

        assert v1 == 1
        assert v2 == 2
        assert len(resolver.get_pending_edits("block-1")) == 2

    def test_clear_edits(self, resolver):
        """Test clearing edits for a block."""
        resolver.register_edit("block-1", InsertOp(0, "test"), "user-1")
        assert len(resolver.get_pending_edits("block-1")) == 1

        resolver.clear_edits("block-1")
        assert len(resolver.get_pending_edits("block-1")) == 0
        assert resolver.get_version("block-1") == 0


class TestConcurrentEditResolution:
    """Test resolution of concurrent edits."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_no_concurrent_edits(self, resolver):
        """Test resolution when there are no concurrent edits."""
        result = resolver.resolve_concurrent_edits(
            "block-1",
            "Hello world",
            base_version=0
        )

        assert result.resolved_text == "Hello world"
        assert result.conflicts_detected == 0
        assert result.resolution_strategy == "no_edits"

    def test_single_edit_resolution(self, resolver):
        """Test resolution of a single edit."""
        base_text = "Hello world"
        op = InsertOp(5, " beautiful")

        resolver.register_edit("block-1", op, "user-1")

        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        assert result.resolved_text == "Hello beautiful world"
        assert result.conflicts_detected == 0
        assert len(result.operations_applied) == 1

    def test_two_concurrent_edits(self, resolver):
        """Test resolution of two concurrent edits."""
        base_text = "Hello world"
        base_time = datetime.now()

        # User 1: Insert at position 5
        op1 = InsertOp(5, " beautiful")
        resolver.register_edit(
            "block-1", op1, "user-1",
            timestamp=base_time
        )

        # User 2: Insert at position 11 (concurrent)
        op2 = InsertOp(11, "!")
        resolver.register_edit(
            "block-1", op2, "user-2",
            timestamp=base_time + timedelta(milliseconds=10)
        )

        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        # Should produce "Hello beautiful world!"
        assert result.resolved_text == "Hello beautiful world!"
        assert result.conflicts_detected == 1  # 2 edits = 1 conflict
        assert result.resolution_strategy == "operational_transformation"

    def test_concurrent_insert_delete(self, resolver):
        """Test concurrent insert and delete operations."""
        base_text = "The quick brown fox"
        base_time = datetime.now()

        # User 1: Delete "brown " (position 10, length 6)
        op1 = DeleteOp(10, 6)
        resolver.register_edit(
            "block-1", op1, "user-1",
            timestamp=base_time
        )

        # User 2: Insert "very " before "quick" (position 4)
        op2 = InsertOp(4, "very ")
        resolver.register_edit(
            "block-1", op2, "user-2",
            timestamp=base_time + timedelta(milliseconds=5)
        )

        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        # Should produce "The very quick fox"
        assert result.resolved_text == "The very quick fox"
        assert result.conflicts_detected == 1

    def test_three_concurrent_edits(self, resolver):
        """Test resolution of three concurrent edits."""
        base_text = "ABC"
        base_time = datetime.now()

        # Three concurrent inserts
        resolver.register_edit(
            "block-1", InsertOp(1, "1"), "user-1",
            timestamp=base_time
        )
        resolver.register_edit(
            "block-1", InsertOp(2, "2"), "user-2",
            timestamp=base_time + timedelta(milliseconds=5)
        )
        resolver.register_edit(
            "block-1", InsertOp(3, "3"), "user-3",
            timestamp=base_time + timedelta(milliseconds=10)
        )

        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        # Operations applied in timestamp order with OT
        assert result.conflicts_detected == 2  # 3 edits = 2 conflicts
        assert len(result.operations_applied) == 3


class TestTwoWayConflictResolution:
    """Test two-way conflict resolution (local vs remote)."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_no_changes(self, resolver):
        """Test when neither side changed."""
        result = resolver.resolve_two_way_conflict(
            local_text="Hello world",
            remote_text="Hello world",
            base_text="Hello world"
        )

        assert result.resolved_text == "Hello world"
        assert result.conflicts_detected == 0
        assert result.resolution_strategy == "no_changes"

    def test_local_only_change(self, resolver):
        """Test when only local changed."""
        result = resolver.resolve_two_way_conflict(
            local_text="Hello beautiful world",
            remote_text="Hello world",
            base_text="Hello world"
        )

        assert result.resolved_text == "Hello beautiful world"
        assert result.conflicts_detected == 0
        assert result.resolution_strategy == "local_only"

    def test_remote_only_change(self, resolver):
        """Test when only remote changed."""
        result = resolver.resolve_two_way_conflict(
            local_text="Hello world",
            remote_text="Hello beautiful world",
            base_text="Hello world"
        )

        assert result.resolved_text == "Hello beautiful world"
        assert result.conflicts_detected == 0
        assert result.resolution_strategy == "remote_only"

    def test_both_changed_non_conflicting(self, resolver):
        """Test when both changed different parts."""
        result = resolver.resolve_two_way_conflict(
            local_text="Hello beautiful world",  # Added "beautiful" at 6
            remote_text="Hello world!",          # Added "!" at 11
            base_text="Hello world"
        )

        # OT should merge both changes
        assert "beautiful" in result.resolved_text
        assert "!" in result.resolved_text
        assert result.conflicts_detected == 1
        assert result.resolution_strategy == "operational_transformation"

    def test_both_changed_same_region(self, resolver):
        """Test when both changed same region."""
        result = resolver.resolve_two_way_conflict(
            local_text="Hi world",        # Changed "Hello" to "Hi"
            remote_text="Hey world",       # Changed "Hello" to "Hey"
            base_text="Hello world"
        )

        # OT will apply remote then transformed local
        assert result.conflicts_detected == 1
        assert result.resolution_strategy == "operational_transformation"


class TestVersionManagement:
    """Test version management in conflict resolution."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_edits_filtered_by_version(self, resolver):
        """Test that only edits after base version are resolved."""
        base_text = "ABC"

        # Edit at version 0
        resolver.register_edit("block-1", InsertOp(1, "1"), "user-1")

        # Edit at version 1
        resolver.register_edit("block-1", InsertOp(2, "2"), "user-2")

        # Edit at version 2
        resolver.register_edit("block-1", InsertOp(3, "3"), "user-3")

        # Resolve from version 1 (should only apply versions 1 and 2)
        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=1
        )

        # Should include edits from version 1 onwards
        assert len(result.operations_applied) == 2

    def test_old_edits_preserved(self, resolver):
        """Test that old edits are preserved after resolution."""
        resolver.register_edit("block-1", InsertOp(0, "A"), "user-1")
        resolver.register_edit("block-1", InsertOp(1, "B"), "user-2")
        resolver.register_edit("block-1", InsertOp(2, "C"), "user-3")

        # Resolve from version 1
        resolver.resolve_concurrent_edits("block-1", "text", base_version=1)

        # Edits before version 1 should remain
        remaining = resolver.get_pending_edits("block-1")
        assert len(remaining) == 1
        assert remaining[0].version == 0


class TestRealTimeCollaboration:
    """Test real-time collaborative editing scenarios."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_collaborative_document_editing(self, resolver):
        """Simulate real-time collaborative editing of a document."""
        doc = "Machine learning is powerful."
        base_time = datetime.now()

        # User 1: Add "very " before "powerful"
        resolver.register_edit(
            "block-1",
            InsertOp(22, "very "),
            "user-1",
            timestamp=base_time
        )

        # User 2: Capitalize "Machine Learning"
        resolver.register_edit(
            "block-1",
            DeleteOp(8, 1),  # Delete lowercase "l"
            "user-2",
            timestamp=base_time + timedelta(milliseconds=50)
        )

        result = resolver.resolve_concurrent_edits(
            "block-1",
            doc,
            base_version=0
        )

        # Both changes should be present (though exact result depends on transform)
        assert result.conflicts_detected == 1
        assert len(result.operations_applied) == 2

    def test_offline_sync_scenario(self, resolver):
        """Test offline-first sync with eventual consistency."""
        base_text = "Original text"
        base_time = datetime.now()

        # User goes offline and makes multiple edits
        offline_edits = [
            InsertOp(0, "Modified: "),
            InsertOp(23, " - updated"),
            DeleteOp(18, 4)
        ]

        for i, op in enumerate(offline_edits):
            resolver.register_edit(
                "block-1",
                op,
                "offline-user",
                timestamp=base_time + timedelta(seconds=i)
            )

        # Meanwhile, online user made a change
        resolver.register_edit(
            "block-1",
            InsertOp(8, "new "),
            "online-user",
            timestamp=base_time + timedelta(seconds=1)
        )

        # When offline user syncs, resolve all conflicts
        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        # Should converge to consistent state
        assert result.conflicts_detected > 0
        assert result.resolution_strategy == "operational_transformation"


class TestEdgeCases:
    """Test edge cases and error conditions."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_empty_document_edits(self, resolver):
        """Test edits on empty document."""
        resolver.register_edit("block-1", InsertOp(0, "First"), "user-1")

        result = resolver.resolve_concurrent_edits(
            "block-1",
            "",
            base_version=0
        )

        assert result.resolved_text == "First"

    def test_diff_detection_identical_texts(self, resolver):
        """Test diff detection on identical texts."""
        op = resolver._diff_to_operation("Hello", "Hello")
        assert op is None

    def test_diff_detection_pure_insert(self, resolver):
        """Test diff detection for pure insert."""
        op = resolver._diff_to_operation("Hello", "Hello world")
        assert isinstance(op, InsertOp)
        assert op.pos == 5
        assert op.text == " world"

    def test_diff_detection_pure_delete(self, resolver):
        """Test diff detection for pure delete."""
        op = resolver._diff_to_operation("Hello world", "Hello")
        assert isinstance(op, DeleteOp)
        assert op.pos == 5
        assert op.length == 6

    def test_multiple_blocks_independent(self, resolver):
        """Test that different blocks are resolved independently."""
        resolver.register_edit("block-1", InsertOp(0, "A"), "user-1")
        resolver.register_edit("block-2", InsertOp(0, "B"), "user-2")

        result1 = resolver.resolve_concurrent_edits("block-1", "", 0)
        result2 = resolver.resolve_concurrent_edits("block-2", "", 0)

        assert result1.resolved_text == "A"
        assert result2.resolved_text == "B"


class TestPerformance:
    """Test performance characteristics of conflict resolution."""

    @pytest.fixture
    def resolver(self):
        return ConflictResolver()

    def test_many_concurrent_edits(self, resolver):
        """Test resolution with many concurrent edits."""
        base_text = "A" * 100
        base_time = datetime.now()

        # Create 50 concurrent inserts at different positions
        for i in range(50):
            resolver.register_edit(
                "block-1",
                InsertOp(i * 2, str(i)),
                f"user-{i}",
                timestamp=base_time + timedelta(milliseconds=i)
            )

        # Should resolve without errors
        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        assert result.conflicts_detected == 49  # n-1 conflicts
        assert len(result.operations_applied) == 50

    def test_large_document_edit(self, resolver):
        """Test editing large document."""
        base_text = "Lorem ipsum " * 1000  # ~12KB document

        resolver.register_edit(
            "block-1",
            InsertOp(100, "inserted text"),
            "user-1"
        )

        result = resolver.resolve_concurrent_edits(
            "block-1",
            base_text,
            base_version=0
        )

        assert "inserted text" in result.resolved_text
