"""
Operational Transformation (OT) for concurrent text editing.

Implements the OT algorithm for handling concurrent edits to LogSeq blocks
with convergence guarantees. Based on the proven OT theory where:
transform(A, B) + transform(B, A) = same result regardless of operation order.

References:
- "Operational Transformation in Real-Time Group Editors" (Ellis & Gibbs, 1989)
- "Proving Correctness of Transformation Functions" (Ressel et al., 1996)
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import List, Tuple, Union
from abc import ABC, abstractmethod


@dataclass(frozen=True)
class Operation(ABC):
    """Base class for OT operations (immutable)."""

    @abstractmethod
    def length(self) -> int:
        """Return the length this operation affects."""
        pass

    @abstractmethod
    def apply(self, text: str, position: int) -> Tuple[str, int]:
        """
        Apply this operation to text at position.
        Returns (modified_text, new_position).
        """
        pass


@dataclass(frozen=True)
class InsertOp(Operation):
    """Insert text at a position."""
    pos: int
    text: str

    def length(self) -> int:
        return len(self.text)

    def apply(self, text: str, position: int) -> Tuple[str, int]:
        """Insert text at position."""
        result = text[:self.pos] + self.text + text[self.pos:]
        # Adjust cursor position if it's after the insert
        new_pos = position + len(self.text) if position >= self.pos else position
        return result, new_pos

    def __repr__(self) -> str:
        return f"Insert({self.pos}, '{self.text}')"


@dataclass(frozen=True)
class DeleteOp(Operation):
    """Delete text from a position."""
    pos: int
    length: int

    def length(self) -> int:
        return self.length

    def apply(self, text: str, position: int) -> Tuple[str, int]:
        """Delete length characters from position."""
        result = text[:self.pos] + text[self.pos + self.length:]
        # Adjust cursor position if it's in or after the deleted region
        if position > self.pos:
            new_pos = max(self.pos, position - self.length)
        else:
            new_pos = position
        return result, new_pos

    def __repr__(self) -> str:
        return f"Delete({self.pos}, {self.length})"


@dataclass(frozen=True)
class RetainOp(Operation):
    """Keep text unchanged (used for operation composition)."""
    length: int

    def length(self) -> int:
        return self.length

    def apply(self, text: str, position: int) -> Tuple[str, int]:
        """No change to text, just advance position."""
        return text, position + self.length

    def __repr__(self) -> str:
        return f"Retain({self.length})"


def transform(op1: Operation, op2: Operation) -> Operation:
    """
    Transform op1 against concurrent op2.

    This is the core OT transformation function that ensures convergence:
    apply(apply(doc, op1), transform(op2, op1)) ==
    apply(apply(doc, op2), transform(op1, op2))

    Args:
        op1: First operation (to be transformed)
        op2: Concurrent operation (against which to transform)

    Returns:
        Transformed version of op1 that can be applied after op2
    """
    # Insert vs Insert
    if isinstance(op1, InsertOp) and isinstance(op2, InsertOp):
        if op1.pos < op2.pos:
            # op1 is before op2, no change needed
            return op1
        elif op1.pos > op2.pos:
            # op1 is after op2, shift position
            return InsertOp(op1.pos + len(op2.text), op1.text)
        else:
            # Same position: tie-break by preserving order (insert op1 after op2)
            return InsertOp(op1.pos + len(op2.text), op1.text)

    # Insert vs Delete
    elif isinstance(op1, InsertOp) and isinstance(op2, DeleteOp):
        if op1.pos <= op2.pos:
            # Insert is before or at delete start, no change
            return op1
        elif op1.pos > op2.pos + op2.length:
            # Insert is after delete, shift back
            return InsertOp(op1.pos - op2.length, op1.text)
        else:
            # Insert is within deleted range, position at delete point
            return InsertOp(op2.pos, op1.text)

    # Delete vs Insert
    elif isinstance(op1, DeleteOp) and isinstance(op2, InsertOp):
        if op1.pos < op2.pos:
            # Delete is before insert, no change
            return op1
        elif op1.pos >= op2.pos:
            # Delete is at or after insert, shift forward
            return DeleteOp(op1.pos + len(op2.text), op1.length)

    # Delete vs Delete
    elif isinstance(op1, DeleteOp) and isinstance(op2, DeleteOp):
        if op1.pos + op1.length <= op2.pos:
            # op1 is completely before op2, no change
            return op1
        elif op1.pos >= op2.pos + op2.length:
            # op1 is completely after op2, shift back
            return DeleteOp(op1.pos - op2.length, op1.length)
        elif op1.pos >= op2.pos and op1.pos + op1.length <= op2.pos + op2.length:
            # op1 is completely contained in op2, becomes no-op
            return RetainOp(0)
        elif op1.pos < op2.pos and op1.pos + op1.length > op2.pos + op2.length:
            # op1 contains op2, reduce length
            return DeleteOp(op1.pos, op1.length - op2.length)
        elif op1.pos < op2.pos:
            # op1 starts before op2 and overlaps
            overlap = (op1.pos + op1.length) - op2.pos
            return DeleteOp(op1.pos, op1.length - overlap)
        else:
            # op1 starts within op2
            new_pos = op2.pos
            new_length = (op1.pos + op1.length) - (op2.pos + op2.length)
            return DeleteOp(new_pos, new_length) if new_length > 0 else RetainOp(0)

    # Retain operations (used in composition)
    elif isinstance(op1, RetainOp):
        return op1
    elif isinstance(op2, RetainOp):
        return op1

    # Should not reach here
    raise ValueError(f"Unsupported operation combination: {type(op1)}, {type(op2)}")


def compose(op1: Operation, op2: Operation) -> List[Operation]:
    """
    Compose two sequential operations into a single operation list.

    Args:
        op1: First operation to apply
        op2: Second operation to apply (after op1)

    Returns:
        List of operations equivalent to applying op1 then op2
    """
    result: List[Operation] = []

    # Insert + Insert at same position = combined insert
    if isinstance(op1, InsertOp) and isinstance(op2, InsertOp):
        if op1.pos == op2.pos:
            result.append(InsertOp(op1.pos, op1.text + op2.text))
        elif op2.pos == op1.pos + len(op1.text):
            result.append(InsertOp(op1.pos, op1.text + op2.text))
        else:
            result.extend([op1, op2])

    # Insert + Delete (possibly canceling)
    elif isinstance(op1, InsertOp) and isinstance(op2, DeleteOp):
        if op2.pos >= op1.pos and op2.pos + op2.length <= op1.pos + len(op1.text):
            # Delete removes part of what was just inserted
            before = op1.text[:op2.pos - op1.pos]
            after = op1.text[op2.pos - op1.pos + op2.length:]
            if before or after:
                result.append(InsertOp(op1.pos, before + after))
        else:
            result.extend([op1, op2])

    # Delete + Delete = combined delete
    elif isinstance(op1, DeleteOp) and isinstance(op2, DeleteOp):
        if op1.pos == op2.pos:
            result.append(DeleteOp(op1.pos, op1.length + op2.length))
        else:
            result.extend([op1, op2])

    # Other combinations
    else:
        result.extend([op1, op2])

    # Filter out no-op retains
    return [op for op in result if not isinstance(op, RetainOp) or op.length > 0]


def apply_operation(text: str, op: Operation) -> str:
    """
    Apply an operation to a text document.

    Args:
        text: Original text
        op: Operation to apply

    Returns:
        Modified text after applying operation
    """
    if isinstance(op, InsertOp):
        return text[:op.pos] + op.text + text[op.pos:]
    elif isinstance(op, DeleteOp):
        return text[:op.pos] + text[op.pos + op.length:]
    elif isinstance(op, RetainOp):
        return text
    else:
        raise ValueError(f"Unknown operation type: {type(op)}")


def apply_operations(text: str, ops: List[Operation]) -> str:
    """
    Apply a sequence of operations to text.

    Args:
        text: Original text
        ops: List of operations to apply in order

    Returns:
        Final text after all operations
    """
    result = text
    for op in ops:
        result = apply_operation(result, op)
    return result


def test_convergence(doc: str, op_a: Operation, op_b: Operation) -> bool:
    """
    Test convergence property of OT algorithm.

    Verifies that:
    apply(apply(doc, op_a), transform(op_b, op_a)) ==
    apply(apply(doc, op_b), transform(op_a, op_b))

    Args:
        doc: Original document
        op_a: First concurrent operation
        op_b: Second concurrent operation

    Returns:
        True if convergence property holds
    """
    # Path 1: Apply A, then transformed B
    after_a = apply_operation(doc, op_a)
    b_prime = transform(op_b, op_a)
    path1 = apply_operation(after_a, b_prime)

    # Path 2: Apply B, then transformed A
    after_b = apply_operation(doc, op_b)
    a_prime = transform(op_a, op_b)
    path2 = apply_operation(after_b, a_prime)

    return path1 == path2
