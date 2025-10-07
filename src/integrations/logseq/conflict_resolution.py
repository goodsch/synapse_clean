"""
Concurrency Control and Conflict Resolution for Logseq Sync

Provides distributed locking, conflict detection, and resolution strategies
for safe concurrent Logseq synchronization operations.
"""

import asyncio
import hashlib
import json
import logging
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from enum import Enum
from typing import Optional, Dict, Any, List, AsyncGenerator

from redis.asyncio import Redis
from sqlalchemy import Column, String, Integer, DateTime, JSON, Boolean, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import declarative_base

from src.cortex.core.database import get_redis_client, get_db_session
from .conflict import three_way_merge, MergeResult, MergeMetadata
from .conflict.vector_clock import (
    VectorClock,
    VectorClockConflictDetector,
    VectorClockResolutionStrategy
)

logger = logging.getLogger(__name__)

Base = declarative_base()


# ==================== Enums ====================

class ConflictType(str, Enum):
    """Types of synchronization conflicts"""
    UPDATE_UPDATE = "update_update"  # Both sides modified same resource
    UPDATE_DELETE = "update_delete"  # One side updated, other deleted
    CREATE_CREATE = "create_create"  # Both sides created same resource
    DELETE_DELETE = "delete_delete"  # Both sides deleted (not really a conflict)
    PROPERTY_CONFLICT = "property_conflict"  # Conflicting property changes
    CONTENT_CONFLICT = "content_conflict"  # Conflicting content changes


class ResolutionStrategy(str, Enum):
    """Strategies for resolving conflicts"""
    LAST_WRITE_WINS = "last_write_wins"  # Use most recent modification
    MERGE = "merge"  # Combine non-conflicting changes
    THREE_WAY_MERGE = "three_way_merge"  # Git-style diff3 merge with ancestor
    VECTOR_CLOCK = "vector_clock"  # Causality-aware vector clock resolution
    MANUAL = "manual"  # Flag for user resolution
    LOGSEQ_WINS = "logseq_wins"  # Always prefer Logseq version
    SYNAPSE_WINS = "synapse_wins"  # Always prefer Synapse version


class ConflictStatus(str, Enum):
    """Status of conflict resolution"""
    PENDING = "pending"  # Awaiting resolution
    RESOLVED = "resolved"  # Successfully resolved
    MANUAL_REVIEW = "manual_review"  # Needs user intervention
    FAILED = "failed"  # Resolution failed


# ==================== Data Models ====================

@dataclass
class ResourceVersion:
    """Version information for a resource"""
    resource_id: str
    resource_type: str  # "page", "block", "graph"
    modified_at: datetime
    content_hash: str
    metadata: Dict[str, Any]
    source: str  # "logseq" or "synapse"
    content: Optional[str] = None  # Actual content for three-way merge

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization"""
        data = asdict(self)
        data['modified_at'] = self.modified_at.isoformat()
        return data


@dataclass
class ConflictInfo:
    """Information about a detected conflict"""
    conflict_id: str
    conflict_type: ConflictType
    resource_id: str
    resource_type: str
    logseq_version: Optional[ResourceVersion]
    synapse_version: Optional[ResourceVersion]
    detected_at: datetime
    resolution_strategy: ResolutionStrategy
    resolution_status: ConflictStatus
    resolution_data: Optional[Dict[str, Any]] = None
    resolved_at: Optional[datetime] = None
    error_message: Optional[str] = None


class SyncConflict(Base):
    """Database model for tracking sync conflicts"""
    __tablename__ = "sync_conflicts"

    conflict_id = Column(String(64), primary_key=True)
    conflict_type = Column(String(50), nullable=False)
    resource_id = Column(String(255), nullable=False, index=True)
    resource_type = Column(String(50), nullable=False)

    # Version information
    logseq_version = Column(JSONB)
    synapse_version = Column(JSONB)

    # Resolution tracking
    resolution_strategy = Column(String(50), nullable=False)
    resolution_status = Column(String(50), nullable=False, default="pending", index=True)
    resolution_data = Column(JSONB)

    # Timestamps
    detected_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    resolved_at = Column(DateTime)

    # Additional info
    error_message = Column(Text)
    conflict_metadata = Column(JSONB)  # Renamed from 'metadata' to avoid SQLAlchemy reserved name


# ==================== Distributed Lock Manager ====================

class DistributedLock:
    """Redis-based distributed lock for sync operations"""

    LOCK_PREFIX = "logseq:sync:lock:"
    DEFAULT_TIMEOUT = 30  # seconds
    DEFAULT_RETRY_DELAY = 0.1  # seconds
    MAX_RETRIES = 50

    def __init__(
        self,
        redis: Redis,
        resource_id: str,
        timeout: int = DEFAULT_TIMEOUT,
        retry_delay: float = DEFAULT_RETRY_DELAY,
        max_retries: int = MAX_RETRIES
    ):
        self.redis = redis
        self.resource_id = resource_id
        self.timeout = timeout
        self.retry_delay = retry_delay
        self.max_retries = max_retries
        self.lock_key = f"{self.LOCK_PREFIX}{resource_id}"
        self.lock_value = f"{id(self)}:{time.time()}"
        self._acquired = False

    async def acquire(self) -> bool:
        """
        Acquire distributed lock with retry logic.

        Returns:
            True if lock acquired, False otherwise
        """
        for attempt in range(self.max_retries):
            # Try to set lock with NX (only if not exists) and EX (expiration)
            acquired = await self.redis.set(
                self.lock_key,
                self.lock_value,
                nx=True,
                ex=self.timeout
            )

            if acquired:
                self._acquired = True
                logger.debug(f"Lock acquired for {self.resource_id}")
                return True

            # Lock not acquired, wait and retry
            await asyncio.sleep(self.retry_delay)

        logger.warning(f"Failed to acquire lock for {self.resource_id} after {self.max_retries} retries")
        return False

    async def release(self) -> bool:
        """
        Release distributed lock (only if we own it).

        Returns:
            True if lock released, False otherwise
        """
        if not self._acquired:
            return False

        # Use Lua script to ensure we only delete our own lock
        lua_script = """
        if redis.call("get", KEYS[1]) == ARGV[1] then
            return redis.call("del", KEYS[1])
        else
            return 0
        end
        """

        result = await self.redis.eval(lua_script, 1, self.lock_key, self.lock_value)
        released = bool(result)

        if released:
            self._acquired = False
            logger.debug(f"Lock released for {self.resource_id}")

        return released

    async def extend(self, additional_time: int = None) -> bool:
        """
        Extend lock expiration time.

        Args:
            additional_time: Additional seconds to add (defaults to original timeout)

        Returns:
            True if extended, False otherwise
        """
        if not self._acquired:
            return False

        extension = additional_time or self.timeout

        # Use Lua script to ensure we only extend our own lock
        lua_script = """
        if redis.call("get", KEYS[1]) == ARGV[1] then
            return redis.call("expire", KEYS[1], ARGV[2])
        else
            return 0
        end
        """

        result = await self.redis.eval(
            lua_script,
            1,
            self.lock_key,
            self.lock_value,
            extension
        )

        extended = bool(result)
        if extended:
            logger.debug(f"Lock extended for {self.resource_id} by {extension}s")

        return extended

    async def __aenter__(self):
        """Context manager entry"""
        if not await self.acquire():
            raise RuntimeError(f"Failed to acquire lock for {self.resource_id}")
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Context manager exit"""
        await self.release()


@asynccontextmanager
async def sync_lock(
    resource_id: str,
    timeout: int = DistributedLock.DEFAULT_TIMEOUT
) -> AsyncGenerator[DistributedLock, None]:
    """
    Context manager for acquiring sync locks.

    Usage:
        async with sync_lock("page_123") as lock:
            # Perform synchronized operations
            await sync_page(...)
    """
    redis = await get_redis_client()
    lock = DistributedLock(redis, resource_id, timeout=timeout)

    try:
        await lock.acquire()
        yield lock
    finally:
        await lock.release()
        await redis.close()


# ==================== Conflict Detection ====================

class ConflictDetector:
    """Detects conflicts between Logseq and Synapse versions"""

    @staticmethod
    def compute_content_hash(content: Any) -> str:
        """
        Compute SHA-256 hash of content for change detection.

        Args:
            content: Content to hash (will be JSON serialized)

        Returns:
            Hexadecimal hash string
        """
        if isinstance(content, dict):
            # Normalize dict for consistent hashing
            content_str = json.dumps(content, sort_keys=True)
        else:
            content_str = str(content)

        return hashlib.sha256(content_str.encode()).hexdigest()

    @staticmethod
    def detect_conflict_type(
        logseq_version: Optional[ResourceVersion],
        synapse_version: Optional[ResourceVersion]
    ) -> Optional[ConflictType]:
        """
        Detect type of conflict between two versions.

        Returns:
            ConflictType if conflict detected, None otherwise
        """
        # Both exist
        if logseq_version and synapse_version:
            # Same content hash = no conflict
            if logseq_version.content_hash == synapse_version.content_hash:
                return None

            # Different content = update-update conflict
            return ConflictType.UPDATE_UPDATE

        # One deleted, one updated
        elif logseq_version and not synapse_version:
            return ConflictType.UPDATE_DELETE
        elif synapse_version and not logseq_version:
            return ConflictType.UPDATE_DELETE

        # Both deleted (not really a conflict)
        elif not logseq_version and not synapse_version:
            return ConflictType.DELETE_DELETE

        # Should not reach here
        return None

    @staticmethod
    def detect_property_conflicts(
        logseq_props: Dict[str, Any],
        synapse_props: Dict[str, Any]
    ) -> List[str]:
        """
        Detect which properties have conflicting values.

        Returns:
            List of property names with conflicts
        """
        conflicts = []
        all_keys = set(logseq_props.keys()) | set(synapse_props.keys())

        for key in all_keys:
            logseq_val = logseq_props.get(key)
            synapse_val = synapse_props.get(key)

            if logseq_val != synapse_val:
                conflicts.append(key)

        return conflicts


# ==================== Conflict Resolution ====================

class ConflictResolver:
    """Resolves conflicts using configured strategies"""

    def __init__(self, db_session: AsyncSession):
        self.db_session = db_session
        self.detector = ConflictDetector()

    async def resolve_conflict(
        self,
        conflict: ConflictInfo,
        strategy_override: Optional[ResolutionStrategy] = None
    ) -> ConflictInfo:
        """
        Resolve conflict using specified strategy.

        Args:
            conflict: Conflict information
            strategy_override: Override default strategy

        Returns:
            Updated conflict info with resolution
        """
        strategy = strategy_override or conflict.resolution_strategy

        try:
            if strategy == ResolutionStrategy.LAST_WRITE_WINS:
                resolved = await self._resolve_last_write_wins(conflict)
            elif strategy == ResolutionStrategy.MERGE:
                resolved = await self._resolve_merge(conflict)
            elif strategy == ResolutionStrategy.THREE_WAY_MERGE:
                resolved = await self._resolve_three_way_merge(conflict)
            elif strategy == ResolutionStrategy.VECTOR_CLOCK:
                resolved = await self._resolve_vector_clock(conflict)
            elif strategy == ResolutionStrategy.LOGSEQ_WINS:
                resolved = await self._resolve_logseq_wins(conflict)
            elif strategy == ResolutionStrategy.SYNAPSE_WINS:
                resolved = await self._resolve_synapse_wins(conflict)
            elif strategy == ResolutionStrategy.MANUAL:
                resolved = await self._resolve_manual(conflict)
            else:
                raise ValueError(f"Unknown resolution strategy: {strategy}")

            # Update status
            resolved.resolution_status = ConflictStatus.RESOLVED
            resolved.resolved_at = datetime.utcnow()

            # Persist to database
            await self._persist_conflict(resolved)

            logger.info(f"Conflict {conflict.conflict_id} resolved using {strategy}")
            return resolved

        except Exception as e:
            logger.error(f"Failed to resolve conflict {conflict.conflict_id}: {e}")
            conflict.resolution_status = ConflictStatus.FAILED
            conflict.error_message = str(e)
            await self._persist_conflict(conflict)
            raise

    async def _resolve_last_write_wins(self, conflict: ConflictInfo) -> ConflictInfo:
        """Resolve by using most recent modification"""
        logseq_time = conflict.logseq_version.modified_at if conflict.logseq_version else datetime.min
        synapse_time = conflict.synapse_version.modified_at if conflict.synapse_version else datetime.min

        if logseq_time > synapse_time:
            winner = "logseq"
            winning_version = conflict.logseq_version
        else:
            winner = "synapse"
            winning_version = conflict.synapse_version

        conflict.resolution_data = {
            "strategy": "last_write_wins",
            "winner": winner,
            "winning_version": winning_version.to_dict() if winning_version else None,
            "logseq_time": logseq_time.isoformat(),
            "synapse_time": synapse_time.isoformat()
        }

        return conflict

    async def _resolve_merge(self, conflict: ConflictInfo) -> ConflictInfo:
        """Resolve by merging non-conflicting changes"""
        if not conflict.logseq_version or not conflict.synapse_version:
            # Can't merge if one version missing
            return await self._resolve_last_write_wins(conflict)

        # Merge metadata/properties
        logseq_meta = conflict.logseq_version.metadata
        synapse_meta = conflict.synapse_version.metadata

        merged_meta = {}

        # Start with Synapse version
        merged_meta.update(synapse_meta)

        # Add non-conflicting Logseq changes
        for key, logseq_val in logseq_meta.items():
            synapse_val = synapse_meta.get(key)

            if synapse_val is None:
                # New property from Logseq
                merged_meta[key] = logseq_val
            elif logseq_val != synapse_val:
                # Conflict - use newer timestamp
                if conflict.logseq_version.modified_at > conflict.synapse_version.modified_at:
                    merged_meta[key] = logseq_val

        conflict.resolution_data = {
            "strategy": "merge",
            "merged_metadata": merged_meta,
            "conflicts_detected": self.detector.detect_property_conflicts(
                logseq_meta,
                synapse_meta
            )
        }

        return conflict

    async def _resolve_vector_clock(self, conflict: ConflictInfo) -> ConflictInfo:
        """
        Resolve conflict using vector clock causality analysis.

        Uses Lamport vector clocks to determine causality and make intelligent
        resolution decisions based on happens-before relationships.

        Args:
            conflict: Conflict information with metadata containing vector clocks

        Returns:
            Resolved conflict with causality-based decision
        """
        # Extract vector clocks from metadata
        logseq_clock_data = conflict.logseq_version.metadata.get('vector_clock') if conflict.logseq_version else None
        synapse_clock_data = conflict.synapse_version.metadata.get('vector_clock') if conflict.synapse_version else None

        if not logseq_clock_data or not synapse_clock_data:
            logger.warning(
                f"Vector clock data missing for conflict {conflict.conflict_id}, "
                "falling back to last_write_wins"
            )
            return await self._resolve_last_write_wins(conflict)

        # Deserialize vector clocks
        logseq_clock = VectorClock.from_dict(logseq_clock_data)
        synapse_clock = VectorClock.from_dict(synapse_clock_data)

        # Use vector clock resolution strategy
        resolved = await VectorClockResolutionStrategy.resolve_with_vector_clock(
            conflict, logseq_clock, synapse_clock
        )

        logger.info(
            f"Vector clock resolution: {resolved.resolution_data.get('causality')} → "
            f"{resolved.resolution_data.get('recommended_resolution')}"
        )

        return resolved

    async def _resolve_logseq_wins(self, conflict: ConflictInfo) -> ConflictInfo:
        """Resolve by always preferring Logseq version"""
        conflict.resolution_data = {
            "strategy": "logseq_wins",
            "winning_version": conflict.logseq_version.to_dict() if conflict.logseq_version else None
        }
        return conflict

    async def _resolve_synapse_wins(self, conflict: ConflictInfo) -> ConflictInfo:
        """Resolve by always preferring Synapse version"""
        conflict.resolution_data = {
            "strategy": "synapse_wins",
            "winning_version": conflict.synapse_version.to_dict() if conflict.synapse_version else None
        }
        return conflict

    async def _resolve_manual(self, conflict: ConflictInfo) -> ConflictInfo:
        """Mark for manual resolution"""
        conflict.resolution_status = ConflictStatus.MANUAL_REVIEW
        conflict.resolution_data = {
            "strategy": "manual",
            "requires_user_action": True,
            "logseq_version": conflict.logseq_version.to_dict() if conflict.logseq_version else None,
            "synapse_version": conflict.synapse_version.to_dict() if conflict.synapse_version else None
        }
        return conflict

    async def _persist_conflict(self, conflict: ConflictInfo) -> None:
        """Persist conflict to database"""
        conflict_record = SyncConflict(
            conflict_id=conflict.conflict_id,
            conflict_type=conflict.conflict_type.value,
            resource_id=conflict.resource_id,
            resource_type=conflict.resource_type,
            logseq_version=conflict.logseq_version.to_dict() if conflict.logseq_version else None,
            synapse_version=conflict.synapse_version.to_dict() if conflict.synapse_version else None,
            resolution_strategy=conflict.resolution_strategy.value,
            resolution_status=conflict.resolution_status.value,
            resolution_data=conflict.resolution_data,
            detected_at=conflict.detected_at,
            resolved_at=conflict.resolved_at,
            error_message=conflict.error_message
        )

        self.db_session.merge(conflict_record)
        await self.db_session.commit()

    async def get_pending_conflicts(
        self,
        resource_id: Optional[str] = None,
        limit: int = 100
    ) -> List[ConflictInfo]:
        """
        Get pending conflicts requiring resolution.

        Args:
            resource_id: Optional filter by resource
            limit: Maximum conflicts to return

        Returns:
            List of pending conflicts
        """
        query = select(SyncConflict).where(
            SyncConflict.resolution_status == ConflictStatus.PENDING.value
        )

        if resource_id:
            query = query.where(SyncConflict.resource_id == resource_id)

        query = query.limit(limit)
        result = await self.db_session.execute(query)
        records = result.scalars().all()

        conflicts = []
        for record in records:
            conflict = ConflictInfo(
                conflict_id=record.conflict_id,
                conflict_type=ConflictType(record.conflict_type),
                resource_id=record.resource_id,
                resource_type=record.resource_type,
                logseq_version=self._deserialize_version(record.logseq_version),
                synapse_version=self._deserialize_version(record.synapse_version),
                detected_at=record.detected_at,
                resolution_strategy=ResolutionStrategy(record.resolution_strategy),
                resolution_status=ConflictStatus(record.resolution_status),
                resolution_data=record.resolution_data,
                resolved_at=record.resolved_at,
                error_message=record.error_message
            )
            conflicts.append(conflict)

        return conflicts

    @staticmethod
    def _deserialize_version(data: Optional[Dict]) -> Optional[ResourceVersion]:
        """Deserialize ResourceVersion from JSON"""
        if not data:
            return None

        return ResourceVersion(
            resource_id=data['resource_id'],
            resource_type=data['resource_type'],
            modified_at=datetime.fromisoformat(data['modified_at']),
            content_hash=data['content_hash'],
            metadata=data['metadata'],
            source=data['source']
        )


# ==================== Public API ====================

async def create_conflict(
    resource_id: str,
    resource_type: str,
    logseq_version: Optional[ResourceVersion],
    synapse_version: Optional[ResourceVersion],
    default_strategy: ResolutionStrategy = ResolutionStrategy.LAST_WRITE_WINS
) -> ConflictInfo:
    """
    Create and track a new conflict.

    Args:
        resource_id: Unique identifier for resource
        resource_type: Type of resource (page, block, etc.)
        logseq_version: Logseq version information
        synapse_version: Synapse version information
        default_strategy: Default resolution strategy

    Returns:
        ConflictInfo object
    """
    detector = ConflictDetector()
    conflict_type = detector.detect_conflict_type(logseq_version, synapse_version)

    if not conflict_type:
        raise ValueError("No conflict detected")

    conflict_id = hashlib.sha256(
        f"{resource_id}:{datetime.utcnow().isoformat()}".encode()
    ).hexdigest()[:32]

    conflict = ConflictInfo(
        conflict_id=conflict_id,
        conflict_type=conflict_type,
        resource_id=resource_id,
        resource_type=resource_type,
        logseq_version=logseq_version,
        synapse_version=synapse_version,
        detected_at=datetime.utcnow(),
        resolution_strategy=default_strategy,
        resolution_status=ConflictStatus.PENDING
    )

    async with get_db_session() as session:
        resolver = ConflictResolver(session)
        await resolver._persist_conflict(conflict)

    logger.warning(
        f"Conflict detected: {conflict_type.value} for {resource_type} {resource_id}"
    )

    return conflict


async def resolve_conflict(
    conflict_id: str,
    strategy: Optional[ResolutionStrategy] = None
) -> ConflictInfo:
    """
    Resolve a specific conflict.

    Args:
        conflict_id: Conflict identifier
        strategy: Optional strategy override

    Returns:
        Resolved conflict info
    """
    async with get_db_session() as session:
        resolver = ConflictResolver(session)

        # Get conflict from database
        result = await session.execute(
            select(SyncConflict).where(SyncConflict.conflict_id == conflict_id)
        )
        record = result.scalar_one_or_none()

        if not record:
            raise ValueError(f"Conflict {conflict_id} not found")

        # Convert to ConflictInfo
        conflict = ConflictInfo(
            conflict_id=record.conflict_id,
            conflict_type=ConflictType(record.conflict_type),
            resource_id=record.resource_id,
            resource_type=record.resource_type,
            logseq_version=resolver._deserialize_version(record.logseq_version),
            synapse_version=resolver._deserialize_version(record.synapse_version),
            detected_at=record.detected_at,
            resolution_strategy=ResolutionStrategy(record.resolution_strategy),
            resolution_status=ConflictStatus(record.resolution_status),
            resolution_data=record.resolution_data,
            resolved_at=record.resolved_at,
            error_message=record.error_message
        )

        # Resolve
        return await resolver.resolve_conflict(conflict, strategy)


async def get_conflicts(
    resource_id: Optional[str] = None,
    status: Optional[ConflictStatus] = None,
    limit: int = 100
) -> List[ConflictInfo]:
    """
    Get conflicts with optional filtering.

    Args:
        resource_id: Optional filter by resource
        status: Optional filter by status
        limit: Maximum conflicts to return

    Returns:
        List of conflicts
    """
    async with get_db_session() as session:
        resolver = ConflictResolver(session)

        query = select(SyncConflict)

        if resource_id:
            query = query.where(SyncConflict.resource_id == resource_id)

        if status:
            query = query.where(SyncConflict.resolution_status == status.value)

        query = query.limit(limit).order_by(SyncConflict.detected_at.desc())

        result = await session.execute(query)
        records = result.scalars().all()

        conflicts = []
        for record in records:
            conflict = ConflictInfo(
                conflict_id=record.conflict_id,
                conflict_type=ConflictType(record.conflict_type),
                resource_id=record.resource_id,
                resource_type=record.resource_type,
                logseq_version=resolver._deserialize_version(record.logseq_version),
                synapse_version=resolver._deserialize_version(record.synapse_version),
                detected_at=record.detected_at,
                resolution_strategy=ResolutionStrategy(record.resolution_strategy),
                resolution_status=ConflictStatus(record.resolution_status),
                resolution_data=record.resolution_data,
                resolved_at=record.resolved_at,
                error_message=record.error_message
            )
            conflicts.append(conflict)

        return conflicts

    async def _resolve_three_way_merge(self, conflict: ConflictInfo) -> ConflictInfo:
        """
        Resolve using Git-style three-way merge with common ancestor.

        Requires ancestor version to be stored in sync history.
        """
        if not conflict.logseq_version or not conflict.synapse_version:
            # Fall back to last-write-wins if versions missing
            return await self._resolve_last_write_wins(conflict)

        # Get ancestor version from sync history
        ancestor_content = await self._get_ancestor_version(
            conflict.resource_id,
            conflict.resource_type
        )

        if not ancestor_content:
            logger.warning(
                f"No ancestor found for {conflict.resource_id}, "
                "falling back to simple merge"
            )
            return await self._resolve_merge(conflict)

        # Extract content from versions
        logseq_content = conflict.logseq_version.content or ""
        synapse_content = conflict.synapse_version.content or ""

        # Perform three-way merge
        merged_content, merge_metadata = three_way_merge(
            ancestor_content=ancestor_content,
            logseq_content=logseq_content,
            synapse_content=synapse_content,
            resource_id=conflict.resource_id,
            resource_type=conflict.resource_type,
            block_level=True  # Use block-level merge for better semantics
        )

        # Store merge results
        conflict.resolution_data = {
            "strategy": "three_way_merge",
            "merge_result": merge_metadata.merge_result.value,
            "conflict_count": merge_metadata.conflict_count,
            "auto_merged_regions": merge_metadata.auto_merged_regions,
            "merged_content": merged_content,
            "merge_metadata": merge_metadata.to_dict(),
            "has_conflicts": merge_metadata.merge_result == MergeResult.HAS_CONFLICTS,
            "ancestor_version": merge_metadata.ancestor_version,
            "logseq_version": merge_metadata.logseq_version,
            "synapse_version": merge_metadata.synapse_version
        }

        # If merge has conflicts, mark for manual review
        if merge_metadata.merge_result == MergeResult.HAS_CONFLICTS:
            conflict.resolution_status = ConflictStatus.MANUAL_REVIEW
            logger.warning(
                f"Three-way merge has {merge_metadata.conflict_count} conflicts "
                f"for {conflict.resource_id}, needs manual resolution"
            )

        return conflict

    async def _get_ancestor_version(
        self,
        resource_id: str,
        resource_type: str
    ) -> Optional[str]:
        """
        Get common ancestor version from sync history.

        Looks for last successful sync version before current conflict.
        """
        # Query sync_conflicts table for ancestor
        query = select(SyncConflict).where(
            SyncConflict.resource_id == resource_id,
            SyncConflict.resource_type == resource_type,
            SyncConflict.resolution_status == ConflictStatus.RESOLVED.value
        ).order_by(SyncConflict.resolved_at.desc()).limit(1)

        result = await self.db_session.execute(query)
        record = result.scalar_one_or_none()

        if record and record.resolution_data:
            # Try to get merged content from previous resolution
            return record.resolution_data.get('merged_content')

        return None

    async def _resolve_vector_clock(self, conflict: ConflictInfo) -> ConflictInfo:
        """
        Resolve conflict using vector clock causality analysis.

        Uses Lamport vector clocks to determine causality and make intelligent
        resolution decisions based on happens-before relationships.

        Args:
            conflict: Conflict information with metadata containing vector clocks

        Returns:
            Resolved conflict with causality-based decision
        """
        # Extract vector clocks from metadata
        logseq_clock_data = conflict.logseq_version.metadata.get('vector_clock') if conflict.logseq_version else None
        synapse_clock_data = conflict.synapse_version.metadata.get('vector_clock') if conflict.synapse_version else None

        if not logseq_clock_data or not synapse_clock_data:
            logger.warning(
                f"Vector clock data missing for conflict {conflict.conflict_id}, "
                "falling back to last_write_wins"
            )
            return await self._resolve_last_write_wins(conflict)

        # Deserialize vector clocks
        logseq_clock = VectorClock.from_dict(logseq_clock_data)
        synapse_clock = VectorClock.from_dict(synapse_clock_data)

        # Use vector clock resolution strategy
        resolved = await VectorClockResolutionStrategy.resolve_with_vector_clock(
            conflict, logseq_clock, synapse_clock
        )

        logger.info(
            f"Vector clock resolution: {resolved.resolution_data.get('causality')} → "
            f"{resolved.resolution_data.get('recommended_resolution')}"
        )

        return resolved
