"""
Git-style Three-Way Merge for Complex Conflict Resolution

Implements the diff3 algorithm to merge changes from Logseq and Synapse
using a common ancestor version, similar to Git's merge strategy.
"""

import difflib
import hashlib
import logging
from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import List, Optional, Dict, Any, Tuple

logger = logging.getLogger(__name__)


# ==================== Data Models ====================

class MergeResult(str, Enum):
    """Result of merge operation"""
    AUTO_MERGED = "auto_merged"  # Successfully merged automatically
    HAS_CONFLICTS = "has_conflicts"  # Has conflicts needing manual resolution
    NO_CHANGES = "no_changes"  # No changes detected
    FAILED = "failed"  # Merge failed


@dataclass
class ConflictMarker:
    """Represents a conflict region in the merged content"""
    start_line: int
    end_line: int
    logseq_content: List[str]
    synapse_content: List[str]
    ancestor_content: Optional[List[str]] = None

    def to_marker_text(self) -> List[str]:
        """Convert conflict to Git-style conflict markers"""
        marker_lines = []

        # Start conflict marker
        marker_lines.append("<<<<<<< LOGSEQ")

        # Logseq version
        marker_lines.extend(self.logseq_content)

        # Separator with ancestor if available
        if self.ancestor_content:
            marker_lines.append("||||||| ANCESTOR")
            marker_lines.extend(self.ancestor_content)

        marker_lines.append("=======")

        # Synapse version
        marker_lines.extend(self.synapse_content)

        # End conflict marker
        marker_lines.append(">>>>>>> SYNAPSE")

        return marker_lines


@dataclass
class MergeMetadata:
    """Metadata about merge operation"""
    merge_id: str
    resource_id: str
    resource_type: str
    merge_result: MergeResult
    conflict_count: int
    auto_merged_regions: int
    ancestor_version: Optional[str]
    logseq_version: str
    synapse_version: str
    merged_at: datetime
    conflicts: List[ConflictMarker]

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for storage"""
        return {
            'merge_id': self.merge_id,
            'resource_id': self.resource_id,
            'resource_type': self.resource_type,
            'merge_result': self.merge_result.value,
            'conflict_count': self.conflict_count,
            'auto_merged_regions': self.auto_merged_regions,
            'ancestor_version': self.ancestor_version,
            'logseq_version': self.logseq_version,
            'synapse_version': self.synapse_version,
            'merged_at': self.merged_at.isoformat(),
            'conflicts': [
                {
                    'start_line': c.start_line,
                    'end_line': c.end_line,
                    'logseq_lines': len(c.logseq_content),
                    'synapse_lines': len(c.synapse_content)
                }
                for c in self.conflicts
            ]
        }


# ==================== Three-Way Merge Implementation ====================

class ThreeWayMerge:
    """
    Implements Git-style three-way merge using diff3 algorithm.

    Given:
    - Ancestor version (common base)
    - Logseq version (one branch)
    - Synapse version (other branch)

    Produces:
    - Merged content with automatic conflict resolution where possible
    - Conflict markers for regions requiring manual resolution
    """

    def __init__(self):
        self.differ = difflib.Differ()

    def merge(
        self,
        ancestor_content: str,
        logseq_content: str,
        synapse_content: str,
        resource_id: str,
        resource_type: str = "page"
    ) -> Tuple[str, MergeMetadata]:
        """
        Perform three-way merge.

        Args:
            ancestor_content: Common ancestor version (base)
            logseq_content: Logseq version
            synapse_content: Synapse version
            resource_id: Resource identifier
            resource_type: Type of resource being merged

        Returns:
            Tuple of (merged_content, merge_metadata)
        """
        # Split content into lines for line-level merge
        ancestor_lines = ancestor_content.splitlines() if ancestor_content else []
        logseq_lines = logseq_content.splitlines() if logseq_content else []
        synapse_lines = synapse_content.splitlines() if synapse_content else []

        # Compute diffs
        ancestor_to_logseq = self._compute_diff(ancestor_lines, logseq_lines)
        ancestor_to_synapse = self._compute_diff(ancestor_lines, synapse_lines)

        # Perform merge
        merged_lines, conflicts = self._merge_diffs(
            ancestor_lines,
            logseq_lines,
            synapse_lines,
            ancestor_to_logseq,
            synapse_lines,
            ancestor_to_synapse
        )

        # Generate metadata
        merge_id = self._generate_merge_id(resource_id)
        auto_merged_regions = len([r for r in merged_lines if not isinstance(r, ConflictMarker)])

        merge_result = MergeResult.AUTO_MERGED if not conflicts else MergeResult.HAS_CONFLICTS

        metadata = MergeMetadata(
            merge_id=merge_id,
            resource_id=resource_id,
            resource_type=resource_type,
            merge_result=merge_result,
            conflict_count=len(conflicts),
            auto_merged_regions=auto_merged_regions,
            ancestor_version=self._compute_version_hash(ancestor_content),
            logseq_version=self._compute_version_hash(logseq_content),
            synapse_version=self._compute_version_hash(synapse_content),
            merged_at=datetime.utcnow(),
            conflicts=conflicts
        )

        # Convert to text
        merged_content = self._lines_to_content(merged_lines)

        logger.info(
            f"Three-way merge completed: {merge_result.value}, "
            f"conflicts={len(conflicts)}, auto_merged={auto_merged_regions}"
        )

        return merged_content, metadata

    def _compute_diff(self, old_lines: List[str], new_lines: List[str]) -> List[str]:
        """
        Compute line-by-line diff using difflib.

        Returns:
            List of diff operations
        """
        return list(difflib.unified_diff(old_lines, new_lines, lineterm=''))

    def _merge_diffs(
        self,
        ancestor_lines: List[str],
        logseq_lines: List[str],
        synapse_lines: List[str],
        logseq_diff: List[str],
        synapse_raw: List[str],
        synapse_diff: List[str]
    ) -> Tuple[List[str], List[ConflictMarker]]:
        """
        Merge two sets of changes using diff3 algorithm.

        Strategy:
        1. If both sides made same change -> use the change
        2. If only one side changed -> use that change
        3. If both sides changed differently -> mark as conflict

        Returns:
            Tuple of (merged_lines, conflicts)
        """
        merged_lines = []
        conflicts = []

        i_ancestor = 0
        i_logseq = 0
        i_synapse = 0

        # Simple line-by-line merge
        while i_ancestor < len(ancestor_lines):
            ancestor_line = ancestor_lines[i_ancestor]
            logseq_line = logseq_lines[i_logseq] if i_logseq < len(logseq_lines) else None
            synapse_line = synapse_lines[i_synapse] if i_synapse < len(synapse_lines) else None

            # Case 1: Both unchanged from ancestor
            if logseq_line == ancestor_line and synapse_line == ancestor_line:
                merged_lines.append(ancestor_line)
                i_ancestor += 1
                i_logseq += 1
                i_synapse += 1

            # Case 2: Logseq changed, Synapse unchanged
            elif logseq_line != ancestor_line and synapse_line == ancestor_line:
                merged_lines.append(logseq_line)
                i_ancestor += 1
                i_logseq += 1
                i_synapse += 1

            # Case 3: Synapse changed, Logseq unchanged
            elif logseq_line == ancestor_line and synapse_line != ancestor_line:
                merged_lines.append(synapse_line)
                i_ancestor += 1
                i_logseq += 1
                i_synapse += 1

            # Case 4: Both changed to same value
            elif logseq_line == synapse_line:
                merged_lines.append(logseq_line)
                i_ancestor += 1
                i_logseq += 1
                i_synapse += 1

            # Case 5: Conflict - both changed differently
            else:
                # Find extent of conflict region
                conflict_start = len(merged_lines)
                conflict_logseq = []
                conflict_synapse = []
                conflict_ancestor = []

                # Collect conflicting lines
                while (i_logseq < len(logseq_lines) and
                       i_synapse < len(synapse_lines) and
                       logseq_lines[i_logseq] != synapse_lines[i_synapse]):

                    if i_ancestor < len(ancestor_lines):
                        conflict_ancestor.append(ancestor_lines[i_ancestor])
                        i_ancestor += 1

                    if i_logseq < len(logseq_lines):
                        conflict_logseq.append(logseq_lines[i_logseq])
                        i_logseq += 1

                    if i_synapse < len(synapse_lines):
                        conflict_synapse.append(synapse_lines[i_synapse])
                        i_synapse += 1

                    # Stop after reasonable conflict size
                    if len(conflict_logseq) > 50 or len(conflict_synapse) > 50:
                        break

                # Create conflict marker
                conflict = ConflictMarker(
                    start_line=conflict_start,
                    end_line=conflict_start + max(len(conflict_logseq), len(conflict_synapse)),
                    logseq_content=conflict_logseq,
                    synapse_content=conflict_synapse,
                    ancestor_content=conflict_ancestor if conflict_ancestor else None
                )

                conflicts.append(conflict)
                merged_lines.extend(conflict.to_marker_text())

        # Handle remaining lines from either version
        while i_logseq < len(logseq_lines):
            merged_lines.append(logseq_lines[i_logseq])
            i_logseq += 1

        while i_synapse < len(synapse_lines):
            merged_lines.append(synapse_lines[i_synapse])
            i_synapse += 1

        return merged_lines, conflicts

    def _lines_to_content(self, lines: List[str]) -> str:
        """Convert list of lines back to content string"""
        return '\n'.join(lines)

    def _compute_version_hash(self, content: str) -> str:
        """Compute SHA-256 hash of content for version tracking"""
        if not content:
            return "empty"
        return hashlib.sha256(content.encode()).hexdigest()[:16]

    def _generate_merge_id(self, resource_id: str) -> str:
        """Generate unique merge operation ID"""
        return hashlib.sha256(
            f"{resource_id}:{datetime.utcnow().isoformat()}".encode()
        ).hexdigest()[:32]


# ==================== Conflict Region Analysis ====================

class ConflictAnalyzer:
    """Analyzes conflict regions to provide resolution hints"""

    @staticmethod
    def analyze_conflict(conflict: ConflictMarker) -> Dict[str, Any]:
        """
        Analyze conflict to provide resolution hints.

        Returns:
            Dictionary with analysis results:
            - conflict_type: Type of conflict (addition, deletion, modification)
            - similarity_score: How similar the versions are (0-1)
            - resolution_hint: Suggested resolution strategy
            - can_auto_resolve: Whether auto-resolution is possible
        """
        logseq_text = ' '.join(conflict.logseq_content)
        synapse_text = ' '.join(conflict.synapse_content)

        # Compute similarity
        similarity = difflib.SequenceMatcher(None, logseq_text, synapse_text).ratio()

        # Determine conflict type
        if not conflict.logseq_content:
            conflict_type = "synapse_addition"
        elif not conflict.synapse_content:
            conflict_type = "logseq_addition"
        elif conflict.ancestor_content:
            if not conflict.ancestor_content:
                conflict_type = "dual_addition"
            else:
                conflict_type = "dual_modification"
        else:
            conflict_type = "modification"

        # Resolution hint
        if similarity > 0.8:
            resolution_hint = "Very similar changes, minor edits needed"
            can_auto_resolve = True
        elif similarity > 0.5:
            resolution_hint = "Moderate differences, review both versions"
            can_auto_resolve = False
        else:
            resolution_hint = "Significant differences, manual merge required"
            can_auto_resolve = False

        return {
            'conflict_type': conflict_type,
            'similarity_score': similarity,
            'resolution_hint': resolution_hint,
            'can_auto_resolve': can_auto_resolve,
            'logseq_lines': len(conflict.logseq_content),
            'synapse_lines': len(conflict.synapse_content),
            'has_ancestor': conflict.ancestor_content is not None
        }


# ==================== Block-Level Merge ====================

class BlockLevelMerge:
    """
    Performs block-level (paragraph/section) merge for better semantic handling.

    Instead of line-by-line, merges at block boundaries for cleaner conflicts.
    """

    def __init__(self, block_separator: str = "\n\n"):
        self.block_separator = block_separator
        self.merger = ThreeWayMerge()

    def merge(
        self,
        ancestor_content: str,
        logseq_content: str,
        synapse_content: str,
        resource_id: str,
        resource_type: str = "page"
    ) -> Tuple[str, MergeMetadata]:
        """
        Perform block-level three-way merge.

        Splits content by blocks (paragraphs), merges at block level,
        then performs line-level merge within conflicting blocks.
        """
        # Split into blocks
        ancestor_blocks = ancestor_content.split(self.block_separator) if ancestor_content else []
        logseq_blocks = logseq_content.split(self.block_separator) if logseq_content else []
        synapse_blocks = synapse_content.split(self.block_separator) if synapse_content else []

        merged_blocks = []
        all_conflicts = []
        auto_merged_count = 0

        # Merge blocks
        max_blocks = max(len(ancestor_blocks), len(logseq_blocks), len(synapse_blocks))

        for i in range(max_blocks):
            ancestor_block = ancestor_blocks[i] if i < len(ancestor_blocks) else ""
            logseq_block = logseq_blocks[i] if i < len(logseq_blocks) else ""
            synapse_block = synapse_blocks[i] if i < len(synapse_blocks) else ""

            # If blocks are identical, no merge needed
            if logseq_block == synapse_block:
                merged_blocks.append(logseq_block)
                auto_merged_count += 1
                continue

            # If one block unchanged from ancestor
            if logseq_block == ancestor_block:
                merged_blocks.append(synapse_block)
                auto_merged_count += 1
                continue

            if synapse_block == ancestor_block:
                merged_blocks.append(logseq_block)
                auto_merged_count += 1
                continue

            # Need line-level merge for this block
            merged_content, metadata = self.merger.merge(
                ancestor_block,
                logseq_block,
                synapse_block,
                f"{resource_id}_block_{i}",
                resource_type
            )

            merged_blocks.append(merged_content)
            all_conflicts.extend(metadata.conflicts)

            if metadata.merge_result == MergeResult.AUTO_MERGED:
                auto_merged_count += 1

        # Join blocks
        final_content = self.block_separator.join(merged_blocks)

        # Generate overall metadata
        merge_id = self.merger._generate_merge_id(resource_id)

        metadata = MergeMetadata(
            merge_id=merge_id,
            resource_id=resource_id,
            resource_type=resource_type,
            merge_result=MergeResult.AUTO_MERGED if not all_conflicts else MergeResult.HAS_CONFLICTS,
            conflict_count=len(all_conflicts),
            auto_merged_regions=auto_merged_count,
            ancestor_version=self.merger._compute_version_hash(ancestor_content),
            logseq_version=self.merger._compute_version_hash(logseq_content),
            synapse_version=self.merger._compute_version_hash(synapse_content),
            merged_at=datetime.utcnow(),
            conflicts=all_conflicts
        )

        logger.info(
            f"Block-level merge: {max_blocks} blocks, "
            f"{auto_merged_count} auto-merged, {len(all_conflicts)} conflicts"
        )

        return final_content, metadata


# ==================== Public API ====================

def three_way_merge(
    ancestor_content: str,
    logseq_content: str,
    synapse_content: str,
    resource_id: str,
    resource_type: str = "page",
    block_level: bool = True
) -> Tuple[str, MergeMetadata]:
    """
    Perform Git-style three-way merge.

    Args:
        ancestor_content: Common ancestor version
        logseq_content: Logseq version
        synapse_content: Synapse version
        resource_id: Resource identifier
        resource_type: Type of resource
        block_level: Use block-level merge (recommended for better semantics)

    Returns:
        Tuple of (merged_content, merge_metadata)

    Example:
        >>> merged, metadata = three_way_merge(
        ...     ancestor="Base text",
        ...     logseq="Base text with Logseq changes",
        ...     synapse="Base text with Synapse changes",
        ...     resource_id="page_123"
        ... )
        >>> if metadata.merge_result == MergeResult.HAS_CONFLICTS:
        ...     # Handle conflicts
        ...     for conflict in metadata.conflicts:
        ...         print(conflict.to_marker_text())
    """
    if block_level:
        merger = BlockLevelMerge()
    else:
        merger = ThreeWayMerge()

    return merger.merge(
        ancestor_content,
        logseq_content,
        synapse_content,
        resource_id,
        resource_type
    )


def extract_conflicts(merged_content: str) -> List[Dict[str, Any]]:
    """
    Extract conflict regions from merged content with conflict markers.

    Args:
        merged_content: Merged content containing conflict markers

    Returns:
        List of conflict regions with line ranges and content
    """
    lines = merged_content.splitlines()
    conflicts = []

    i = 0
    while i < len(lines):
        line = lines[i]

        if line.strip() == "<<<<<<< LOGSEQ":
            # Start of conflict
            conflict = {
                'start_line': i,
                'logseq_content': [],
                'ancestor_content': [],
                'synapse_content': []
            }

            i += 1

            # Collect Logseq content
            while i < len(lines) and lines[i].strip() not in ["|||||||", "=======", ">>>>>>>"]:
                if lines[i].strip() == "||||||| ANCESTOR":
                    break
                conflict['logseq_content'].append(lines[i])
                i += 1

            # Check for ancestor
            if i < len(lines) and lines[i].strip() == "||||||| ANCESTOR":
                i += 1
                while i < len(lines) and lines[i].strip() != "=======":
                    conflict['ancestor_content'].append(lines[i])
                    i += 1

            # Separator
            if i < len(lines) and lines[i].strip() == "=======":
                i += 1

            # Collect Synapse content
            while i < len(lines) and lines[i].strip() != ">>>>>>> SYNAPSE":
                conflict['synapse_content'].append(lines[i])
                i += 1

            # End marker
            if i < len(lines) and lines[i].strip() == ">>>>>>> SYNAPSE":
                conflict['end_line'] = i
                conflicts.append(conflict)
                i += 1
        else:
            i += 1

    return conflicts
