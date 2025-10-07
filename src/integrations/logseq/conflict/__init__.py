"""
Conflict resolution module for LogSeq integration.

Provides multiple conflict resolution strategies:
- Operational Transformation (OT) for concurrent text edits
- Three-way merge (diff3) for complex conflicts with common ancestor
- Vector clocks for causal ordering
"""

from .operational_transform import (
    Operation,
    InsertOp,
    DeleteOp,
    RetainOp,
    transform,
    compose,
    apply_operation,
)
from .conflict_resolver import ConflictResolver
from .three_way_merge import (
    ThreeWayMerge,
    BlockLevelMerge,
    ConflictAnalyzer,
    ConflictMarker,
    MergeResult,
    MergeMetadata,
    three_way_merge,
    extract_conflicts
)

__all__ = [
    # Operational Transform
    'Operation',
    'InsertOp',
    'DeleteOp',
    'RetainOp',
    'transform',
    'compose',
    'apply_operation',

    # Conflict Resolution
    'ConflictResolver',

    # Three-Way Merge
    'ThreeWayMerge',
    'BlockLevelMerge',
    'ConflictAnalyzer',
    'ConflictMarker',
    'MergeResult',
    'MergeMetadata',
    'three_way_merge',
    'extract_conflicts'
]
