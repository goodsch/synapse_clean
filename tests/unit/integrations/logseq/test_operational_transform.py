"""
Tests for Operational Transformation algorithms.

Validates convergence properties, edge cases, and correctness of OT implementation.
"""

import pytest
from src.integrations.logseq.conflict.operational_transform import (
    InsertOp, DeleteOp, RetainOp,
    transform, compose, apply_operation, apply_operations,
    test_convergence as verify_convergence
)


class TestOperations:
    """Test basic operation classes."""

    def test_insert_operation(self):
        """Test insert operation application."""
        op = InsertOp(5, "hello")
        text, pos = op.apply("Hello world", 0)
        assert text == "Hellohello world"
        assert pos == 0

        text, pos = op.apply("Hello world", 7)
        assert text == "Hellohello world"
        assert pos == 12  # Position shifted by insert length

    def test_delete_operation(self):
        """Test delete operation application."""
        op = DeleteOp(6, 5)  # Delete "world"
        text, pos = op.apply("Hello world", 0)
        assert text == "Hello "
        assert pos == 0

        text, pos = op.apply("Hello world", 8)
        assert text == "Hello "
        assert pos == 6  # Position adjusted to delete point

    def test_retain_operation(self):
        """Test retain operation (no-op)."""
        op = RetainOp(5)
        text, pos = op.apply("Hello world", 3)
        assert text == "Hello world"
        assert pos == 8  # Position advanced

    def test_operation_immutability(self):
        """Operations should be immutable."""
        op = InsertOp(5, "test")
        with pytest.raises(AttributeError):
            op.pos = 10  # type: ignore


class TestTransformInsertInsert:
    """Test transformation of concurrent insert operations."""

    def test_insert_before_insert(self):
        """Insert before another insert should not change."""
        op1 = InsertOp(3, "A")
        op2 = InsertOp(5, "B")
        transformed = transform(op1, op2)
        assert transformed == op1

    def test_insert_after_insert(self):
        """Insert after another insert should shift position."""
        op1 = InsertOp(5, "A")
        op2 = InsertOp(3, "B")
        transformed = transform(op1, op2)
        assert isinstance(transformed, InsertOp)
        assert transformed.pos == 6  # 5 + len("B")
        assert transformed.text == "A"

    def test_insert_at_same_position(self):
        """Concurrent inserts at same position - tie-break consistently."""
        op1 = InsertOp(5, "A")
        op2 = InsertOp(5, "B")
        transformed = transform(op1, op2)
        assert isinstance(transformed, InsertOp)
        assert transformed.pos == 6  # After op2
        assert transformed.text == "A"

    def test_convergence_insert_insert(self):
        """Test convergence property for concurrent inserts."""
        doc = "Hello world"
        op_a = InsertOp(5, " beautiful")
        op_b = InsertOp(11, "!")

        assert verify_convergence(doc, op_a, op_b)


class TestTransformInsertDelete:
    """Test transformation of insert vs delete operations."""

    def test_insert_before_delete(self):
        """Insert before delete should not change."""
        op1 = InsertOp(3, "A")
        op2 = DeleteOp(5, 3)
        transformed = transform(op1, op2)
        assert transformed == op1

    def test_insert_after_delete(self):
        """Insert after delete should shift back."""
        op1 = InsertOp(10, "A")
        op2 = DeleteOp(5, 3)
        transformed = transform(op1, op2)
        assert isinstance(transformed, InsertOp)
        assert transformed.pos == 7  # 10 - 3
        assert transformed.text == "A"

    def test_insert_within_delete(self):
        """Insert within deleted range should move to delete point."""
        op1 = InsertOp(6, "A")
        op2 = DeleteOp(5, 3)
        transformed = transform(op1, op2)
        assert isinstance(transformed, InsertOp)
        assert transformed.pos == 5
        assert transformed.text == "A"

    def test_delete_before_insert(self):
        """Delete before insert should not change."""
        op1 = DeleteOp(3, 2)
        op2 = InsertOp(10, "A")
        transformed = transform(op1, op2)
        assert transformed == op1

    def test_delete_at_insert(self):
        """Delete at insert position should shift forward."""
        op1 = DeleteOp(5, 3)
        op2 = InsertOp(5, "ABC")
        transformed = transform(op1, op2)
        assert isinstance(transformed, DeleteOp)
        assert transformed.pos == 8  # 5 + len("ABC")
        assert transformed.length == 3

    def test_convergence_insert_delete(self):
        """Test convergence for insert vs delete."""
        doc = "Hello world"
        op_a = InsertOp(5, " beautiful")
        op_b = DeleteOp(6, 5)  # Delete "world"

        assert verify_convergence(doc, op_a, op_b)


class TestTransformDeleteDelete:
    """Test transformation of concurrent delete operations."""

    def test_delete_before_delete(self):
        """Delete before another delete should not change."""
        op1 = DeleteOp(2, 3)
        op2 = DeleteOp(8, 2)
        transformed = transform(op1, op2)
        assert transformed == op1

    def test_delete_after_delete(self):
        """Delete after another delete should shift back."""
        op1 = DeleteOp(8, 2)
        op2 = DeleteOp(2, 3)
        transformed = transform(op1, op2)
        assert isinstance(transformed, DeleteOp)
        assert transformed.pos == 5  # 8 - 3
        assert transformed.length == 2

    def test_delete_contained_in_delete(self):
        """Delete completely contained in another delete becomes no-op."""
        op1 = DeleteOp(5, 2)
        op2 = DeleteOp(3, 6)
        transformed = transform(op1, op2)
        assert isinstance(transformed, RetainOp)
        assert transformed.length == 0

    def test_delete_contains_delete(self):
        """Delete containing another delete should reduce length."""
        op1 = DeleteOp(3, 6)
        op2 = DeleteOp(5, 2)
        transformed = transform(op1, op2)
        assert isinstance(transformed, DeleteOp)
        assert transformed.pos == 3
        assert transformed.length == 4  # 6 - 2

    def test_delete_overlap_start(self):
        """Delete overlapping at start."""
        op1 = DeleteOp(3, 4)  # Delete 3-7
        op2 = DeleteOp(5, 3)  # Delete 5-8
        transformed = transform(op1, op2)
        assert isinstance(transformed, DeleteOp)
        assert transformed.pos == 3
        assert transformed.length == 2  # Only delete 3-5

    def test_delete_overlap_end(self):
        """Delete overlapping at end."""
        op1 = DeleteOp(5, 3)  # Delete 5-8
        op2 = DeleteOp(3, 4)  # Delete 3-7
        transformed = transform(op1, op2)
        assert isinstance(transformed, DeleteOp)
        assert transformed.pos == 3
        assert transformed.length == 1  # Only delete 7-8

    def test_convergence_delete_delete(self):
        """Test convergence for concurrent deletes."""
        doc = "Hello beautiful world"
        op_a = DeleteOp(5, 10)  # Delete " beautiful"
        op_b = DeleteOp(15, 6)  # Delete " world"

        assert verify_convergence(doc, op_a, op_b)


class TestCompose:
    """Test operation composition."""

    def test_compose_insert_insert(self):
        """Compose consecutive inserts at same position."""
        op1 = InsertOp(5, "Hello")
        op2 = InsertOp(10, " world")
        result = compose(op1, op2)
        assert len(result) == 1
        assert isinstance(result[0], InsertOp)
        assert result[0].text == "Hello world"

    def test_compose_delete_delete(self):
        """Compose consecutive deletes at same position."""
        op1 = DeleteOp(5, 3)
        op2 = DeleteOp(5, 2)
        result = compose(op1, op2)
        assert len(result) == 1
        assert isinstance(result[0], DeleteOp)
        assert result[0].length == 5

    def test_compose_insert_delete_cancel(self):
        """Insert then delete part of it should optimize."""
        op1 = InsertOp(5, "Hello")
        op2 = DeleteOp(5, 3)  # Delete "Hel"
        result = compose(op1, op2)
        assert len(result) == 1
        assert isinstance(result[0], InsertOp)
        assert result[0].text == "lo"


class TestApplyOperations:
    """Test applying operations to documents."""

    def test_apply_single_insert(self):
        """Apply single insert operation."""
        text = "Hello world"
        op = InsertOp(5, " beautiful")
        result = apply_operation(text, op)
        assert result == "Hello beautiful world"

    def test_apply_single_delete(self):
        """Apply single delete operation."""
        text = "Hello beautiful world"
        op = DeleteOp(5, 10)
        result = apply_operation(text, op)
        assert result == "Hello world"

    def test_apply_multiple_operations(self):
        """Apply sequence of operations."""
        text = "Hello world"
        ops = [
            InsertOp(5, " beautiful"),
            DeleteOp(21, 0),  # No-op
            InsertOp(21, "!")
        ]
        result = apply_operations(text, ops)
        assert result == "Hello beautiful world!"


class TestConvergenceProperty:
    """Test fundamental OT convergence property."""

    def test_convergence_complex_scenario(self):
        """Test convergence in complex editing scenario."""
        doc = "The quick brown fox jumps over the lazy dog"

        # User A: Insert "very " before "quick"
        op_a = InsertOp(4, "very ")

        # User B: Delete "brown " (position 10)
        op_b = DeleteOp(10, 6)

        # Test convergence
        assert verify_convergence(doc, op_a, op_b)

        # Verify both paths produce same result
        path1 = apply_operation(apply_operation(doc, op_a), transform(op_b, op_a))
        path2 = apply_operation(apply_operation(doc, op_b), transform(op_a, op_b))

        assert path1 == path2
        assert path1 == "The very quick fox jumps over the lazy dog"

    def test_convergence_three_way(self):
        """Test convergence with three concurrent operations."""
        doc = "ABC"

        # Three concurrent inserts
        op_a = InsertOp(1, "1")  # A1BC
        op_b = InsertOp(2, "2")  # AB2C
        op_c = InsertOp(3, "3")  # ABC3

        # Transform and apply in different orders
        # Order: A -> B -> C
        result1 = apply_operation(doc, op_a)
        b_prime = transform(op_b, op_a)
        result1 = apply_operation(result1, b_prime)
        c_prime = transform(op_c, op_a)
        c_double_prime = transform(c_prime, b_prime)
        result1 = apply_operation(result1, c_double_prime)

        # Order: B -> A -> C
        result2 = apply_operation(doc, op_b)
        a_prime = transform(op_a, op_b)
        result2 = apply_operation(result2, a_prime)
        c_prime2 = transform(op_c, op_b)
        c_double_prime2 = transform(c_prime2, a_prime)
        result2 = apply_operation(result2, c_double_prime2)

        # Results should converge
        assert result1 == result2


class TestEdgeCases:
    """Test edge cases and error conditions."""

    def test_empty_document(self):
        """Test operations on empty document."""
        doc = ""
        op = InsertOp(0, "Hello")
        result = apply_operation(doc, op)
        assert result == "Hello"

    def test_insert_at_end(self):
        """Test insert at document end."""
        doc = "Hello"
        op = InsertOp(5, " world")
        result = apply_operation(doc, op)
        assert result == "Hello world"

    def test_delete_entire_document(self):
        """Test deleting entire document."""
        doc = "Hello"
        op = DeleteOp(0, 5)
        result = apply_operation(doc, op)
        assert result == ""

    def test_zero_length_operations(self):
        """Test zero-length operations."""
        doc = "Hello"
        op = DeleteOp(2, 0)
        result = apply_operation(doc, op)
        assert result == "Hello"

        op2 = RetainOp(0)
        result2 = apply_operation(doc, op2)
        assert result2 == "Hello"


class TestRealWorldScenarios:
    """Test real-world collaborative editing scenarios."""

    def test_collaborative_paragraph_edit(self):
        """Simulate two users editing same paragraph."""
        doc = "Machine learning is a subset of artificial intelligence."

        # User A: Capitalize "Machine Learning"
        op_a = DeleteOp(0, 17)  # Delete "Machine learning "
        # Would then insert "Machine Learning " but for simplicity test delete

        # User B: Add "that focuses on data" at end
        op_b = InsertOp(56, " that focuses on data")

        # Transform and verify convergence
        assert verify_convergence(doc, op_a, op_b)

    def test_concurrent_typo_fixes(self):
        """Two users fixing different typos simultaneously."""
        doc = "Thsi is a tset message."

        # User A: Fix "Thsi" -> "This"
        op_a = DeleteOp(0, 4)
        # Would insert "This"

        # User B: Fix "tset" -> "test"
        op_b = DeleteOp(10, 4)
        # Would insert "test"

        # Should not interfere with each other
        assert verify_convergence(doc, op_a, op_b)

    def test_code_collaboration(self):
        """Simulate collaborative code editing."""
        doc = "def hello():\n    print('world')"

        # User A: Add parameter
        op_a = InsertOp(10, "name")\

        # User B: Change string
        op_b = DeleteOp(24, 5)  # Delete 'world'
        # Would insert 'hello'

        assert verify_convergence(doc, op_a, op_b)
