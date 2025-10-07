"""
LogSeq File System Change Detection
Real-time monitoring of LogSeq database changes for sync triggering.
"""

import asyncio
import hashlib
import logging
import time
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set, Callable, Any
from enum import Enum

import aiosqlite

# Try to import watchfiles (inotify wrapper), fall back to polling
try:
    from watchfiles import awatch, Change
    WATCHFILES_AVAILABLE = True
except ImportError:
    WATCHFILES_AVAILABLE = False
    logging.warning("watchfiles not available, using polling fallback")


class ChangeType(Enum):
    """Type of database change"""
    PAGE_CREATED = "page_created"
    PAGE_UPDATED = "page_updated"
    PAGE_DELETED = "page_deleted"
    BLOCK_CREATED = "block_created"
    BLOCK_UPDATED = "block_updated"
    BLOCK_DELETED = "block_deleted"


@dataclass
class DatabaseChange:
    """Represents a detected database change"""
    change_type: ChangeType
    entity_id: str
    entity_type: str  # "page" or "block"
    page_id: Optional[int] = None
    page_name: Optional[str] = None
    block_uuid: Optional[str] = None
    content_hash: Optional[str] = None
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for serialization"""
        return {
            'change_type': self.change_type.value,
            'entity_id': self.entity_id,
            'entity_type': self.entity_type,
            'page_id': self.page_id,
            'page_name': self.page_name,
            'block_uuid': self.block_uuid,
            'content_hash': self.content_hash,
            'timestamp': self.timestamp.isoformat(),
            'metadata': self.metadata
        }


@dataclass
class ChangeDetectorStats:
    """Statistics for change detector"""
    total_changes: int = 0
    changes_per_type: Dict[str, int] = field(default_factory=lambda: defaultdict(int))
    last_check_time: Optional[datetime] = None
    avg_check_duration_ms: float = 0
    throttled_events: int = 0
    deduplicated_changes: int = 0


class ChangeDetector:
    """
    File system change detector for LogSeq database.

    Features:
    - inotify-based monitoring via watchfiles (Linux)
    - Polling fallback for cross-platform support
    - Change batching (500ms window)
    - Content hash deduplication (SHA-256)
    - Throttling (max 10 events/second)
    - Low CPU usage (<1% baseline)
    - <500ms latency for notifications
    """

    def __init__(
        self,
        db_path: str,
        batch_window_ms: int = 500,
        max_events_per_second: int = 10,
        poll_interval_ms: int = 1000,
        use_polling: bool = False
    ):
        """
        Initialize change detector.

        Args:
            db_path: Path to LogSeq SQLite database (logseq.db)
            batch_window_ms: Window for collecting changes before processing (default: 500ms)
            max_events_per_second: Maximum events to emit per second (default: 10)
            poll_interval_ms: Polling interval if watchfiles unavailable (default: 1000ms)
            use_polling: Force polling mode even if watchfiles available
        """
        self.db_path = Path(db_path)
        self.wal_path = self.db_path.parent / f"{self.db_path.name}-wal"
        self.batch_window_ms = batch_window_ms
        self.max_events_per_second = max_events_per_second
        self.poll_interval_ms = poll_interval_ms
        self.use_polling = use_polling or not WATCHFILES_AVAILABLE

        self.logger = logging.getLogger(__name__)

        # State tracking
        self._running = False
        self._last_check_timestamp: Optional[datetime] = None
        self._content_hashes: Dict[str, str] = {}  # entity_id -> hash
        self._pending_changes: List[DatabaseChange] = []
        self._batch_task: Optional[asyncio.Task] = None

        # Throttling
        self._event_times: List[float] = []  # Sliding window of event timestamps

        # Event handlers
        self._change_handlers: List[Callable[[DatabaseChange], None]] = []

        # Statistics
        self.stats = ChangeDetectorStats()

        # Validate database exists
        if not self.db_path.exists():
            raise FileNotFoundError(f"LogSeq database not found: {db_path}")

    async def start(self):
        """Start monitoring for changes"""
        if self._running:
            self.logger.warning("Change detector already running")
            return

        self._running = True
        self._last_check_timestamp = datetime.now(timezone.utc)

        self.logger.info(
            f"Starting change detector (mode: {'inotify' if not self.use_polling else 'polling'})"
        )

        if self.use_polling:
            # Use polling fallback
            asyncio.create_task(self._poll_for_changes())
        else:
            # Use inotify via watchfiles
            asyncio.create_task(self._watch_for_changes())

    async def stop(self):
        """Stop monitoring"""
        self._running = False

        # Cancel batch task if running
        if self._batch_task and not self._batch_task.done():
            self._batch_task.cancel()
            try:
                await self._batch_task
            except asyncio.CancelledError:
                pass

        # Process any pending changes
        if self._pending_changes:
            await self._process_batched_changes()

        self.logger.info("Change detector stopped")

    def register_handler(self, handler: Callable[[DatabaseChange], None]):
        """
        Register a change event handler.

        Args:
            handler: Async function to call with DatabaseChange objects
        """
        self._change_handlers.append(handler)

    def unregister_handler(self, handler: Callable[[DatabaseChange], None]):
        """Unregister a change event handler"""
        if handler in self._change_handlers:
            self._change_handlers.remove(handler)

    async def _watch_for_changes(self):
        """Watch for file system changes using inotify (via watchfiles)"""
        try:
            # Watch both main DB file and WAL file
            watch_paths = [self.db_path]
            if self.wal_path.exists():
                watch_paths.append(self.wal_path)

            async for changes in awatch(*watch_paths):
                if not self._running:
                    break

                # Check if any changes are to WAL file (most common for writes)
                wal_modified = any(
                    change_type == Change.modified and Path(path) == self.wal_path
                    for change_type, path in changes
                )

                if wal_modified:
                    await self._detect_database_changes()

        except Exception as e:
            self.logger.error(f"Error in inotify watcher: {e}")
            # Fall back to polling
            self.use_polling = True
            await self._poll_for_changes()

    async def _poll_for_changes(self):
        """Poll for database changes (fallback mechanism)"""
        last_mtime = None

        while self._running:
            try:
                # Check WAL file modification time
                if self.wal_path.exists():
                    current_mtime = self.wal_path.stat().st_mtime

                    if last_mtime is not None and current_mtime > last_mtime:
                        await self._detect_database_changes()

                    last_mtime = current_mtime

                await asyncio.sleep(self.poll_interval_ms / 1000)

            except Exception as e:
                self.logger.error(f"Error in polling: {e}")
                await asyncio.sleep(1)  # Back off on error

    async def _detect_database_changes(self):
        """Query database for changes since last check"""
        start_time = time.time()

        try:
            async with aiosqlite.connect(self.db_path) as db:
                db.row_factory = aiosqlite.Row

                # Get current timestamp for next check
                current_check = datetime.now(timezone.utc)
                last_check_ts = int(self._last_check_timestamp.timestamp() * 1000) if self._last_check_timestamp else 0

                # Query changed pages
                page_changes = await self._get_changed_pages(db, last_check_ts)

                # Query changed blocks
                block_changes = await self._get_changed_blocks(db, last_check_ts)

                # Process changes
                all_changes = page_changes + block_changes

                # Deduplicate based on content hash
                deduplicated = await self._deduplicate_changes(all_changes)

                # Add to pending batch
                self._pending_changes.extend(deduplicated)

                # Schedule batch processing if not already scheduled
                if not self._batch_task or self._batch_task.done():
                    self._batch_task = asyncio.create_task(
                        self._schedule_batch_processing()
                    )

                # Update last check timestamp
                self._last_check_timestamp = current_check

                # Update stats
                check_duration = (time.time() - start_time) * 1000
                self.stats.last_check_time = current_check
                self.stats.avg_check_duration_ms = (
                    (self.stats.avg_check_duration_ms + check_duration) / 2
                    if self.stats.avg_check_duration_ms > 0
                    else check_duration
                )

        except Exception as e:
            self.logger.error(f"Error detecting database changes: {e}")

    async def _get_changed_pages(
        self,
        db: aiosqlite.Connection,
        since_timestamp: int
    ) -> List[DatabaseChange]:
        """Get pages that changed since timestamp"""
        changes = []

        # Query pages updated after timestamp
        # Note: LogSeq stores timestamps in milliseconds
        query = """
            SELECT id, uuid, original_name, updated_at, content
            FROM pages
            WHERE updated_at > ?
            ORDER BY updated_at ASC
        """

        async with db.execute(query, (since_timestamp,)) as cursor:
            async for row in cursor:
                page_id = row['id']
                page_uuid = row['uuid']
                page_name = row['original_name']
                content = row['content'] or ''

                # Calculate content hash
                content_hash = hashlib.sha256(content.encode('utf-8')).hexdigest()

                # Determine change type (created vs updated)
                entity_key = f"page:{page_uuid}"
                is_new = entity_key not in self._content_hashes

                change = DatabaseChange(
                    change_type=ChangeType.PAGE_CREATED if is_new else ChangeType.PAGE_UPDATED,
                    entity_id=page_uuid,
                    entity_type='page',
                    page_id=page_id,
                    page_name=page_name,
                    content_hash=content_hash,
                    metadata={'updated_at': row['updated_at']}
                )

                changes.append(change)

        return changes

    async def _get_changed_blocks(
        self,
        db: aiosqlite.Connection,
        since_timestamp: int
    ) -> List[DatabaseChange]:
        """Get blocks that changed since timestamp"""
        changes = []

        query = """
            SELECT b.uuid, b.page_id, b.content, b.updated_at, p.original_name as page_name
            FROM blocks b
            LEFT JOIN pages p ON b.page_id = p.id
            WHERE b.updated_at > ?
            ORDER BY b.updated_at ASC
        """

        async with db.execute(query, (since_timestamp,)) as cursor:
            async for row in cursor:
                block_uuid = row['uuid']
                content = row['content'] or ''

                # Calculate content hash
                content_hash = hashlib.sha256(content.encode('utf-8')).hexdigest()

                # Determine change type
                entity_key = f"block:{block_uuid}"
                is_new = entity_key not in self._content_hashes

                change = DatabaseChange(
                    change_type=ChangeType.BLOCK_CREATED if is_new else ChangeType.BLOCK_UPDATED,
                    entity_id=block_uuid,
                    entity_type='block',
                    page_id=row['page_id'],
                    page_name=row['page_name'],
                    block_uuid=block_uuid,
                    content_hash=content_hash,
                    metadata={'updated_at': row['updated_at']}
                )

                changes.append(change)

        return changes

    async def _deduplicate_changes(
        self,
        changes: List[DatabaseChange]
    ) -> List[DatabaseChange]:
        """
        Deduplicate changes based on content hash.

        Args:
            changes: List of database changes

        Returns:
            Deduplicated list of changes
        """
        deduplicated = []

        for change in changes:
            entity_key = f"{change.entity_type}:{change.entity_id}"
            previous_hash = self._content_hashes.get(entity_key)

            # Only include if content actually changed
            if previous_hash != change.content_hash:
                deduplicated.append(change)
                # Update hash cache
                self._content_hashes[entity_key] = change.content_hash
            else:
                self.stats.deduplicated_changes += 1

        return deduplicated

    async def _schedule_batch_processing(self):
        """Schedule batch processing after batch window"""
        try:
            # Wait for batch window
            await asyncio.sleep(self.batch_window_ms / 1000)

            # Process accumulated changes
            await self._process_batched_changes()

        except asyncio.CancelledError:
            pass  # Task was cancelled
        except Exception as e:
            self.logger.error(f"Error in batch processing: {e}")

    async def _process_batched_changes(self):
        """Process and emit batched changes"""
        if not self._pending_changes:
            return

        # Get changes to process
        changes_to_process = self._pending_changes.copy()
        self._pending_changes.clear()

        self.logger.debug(f"Processing batch of {len(changes_to_process)} changes")

        # Emit changes with throttling
        for change in changes_to_process:
            # Check throttle limit
            if await self._is_throttled():
                self.stats.throttled_events += 1
                self.logger.warning(f"Throttling change event (limit: {self.max_events_per_second}/s)")
                continue

            # Emit to all handlers
            await self._emit_change(change)

            # Update stats
            self.stats.total_changes += 1
            self.stats.changes_per_type[change.change_type.value] += 1

    async def _is_throttled(self) -> bool:
        """Check if we should throttle events based on rate limit"""
        current_time = time.time()

        # Remove events older than 1 second
        self._event_times = [
            t for t in self._event_times
            if current_time - t < 1.0
        ]

        # Check if we're at the limit
        if len(self._event_times) >= self.max_events_per_second:
            return True

        # Record this event
        self._event_times.append(current_time)
        return False

    async def _emit_change(self, change: DatabaseChange):
        """Emit change to all registered handlers"""
        for handler in self._change_handlers:
            try:
                # Call handler (support both sync and async)
                if asyncio.iscoroutinefunction(handler):
                    await handler(change)
                else:
                    handler(change)
            except Exception as e:
                self.logger.error(f"Error in change handler: {e}")

    def get_stats(self) -> Dict[str, Any]:
        """Get detector statistics"""
        return {
            'total_changes': self.stats.total_changes,
            'changes_per_type': dict(self.stats.changes_per_type),
            'last_check_time': self.stats.last_check_time.isoformat() if self.stats.last_check_time else None,
            'avg_check_duration_ms': round(self.stats.avg_check_duration_ms, 2),
            'throttled_events': self.stats.throttled_events,
            'deduplicated_changes': self.stats.deduplicated_changes,
            'mode': 'inotify' if not self.use_polling else 'polling',
            'batch_window_ms': self.batch_window_ms,
            'max_events_per_second': self.max_events_per_second
        }


class WebSocketChangeEmitter:
    """
    Emits database changes to WebSocket connections.
    Integrates ChangeDetector with WebSocket manager.
    """

    def __init__(
        self,
        detector: ChangeDetector,
        websocket_manager: Any  # Type hint for WebSocketManager
    ):
        """
        Initialize WebSocket emitter.

        Args:
            detector: ChangeDetector instance
            websocket_manager: WebSocket manager instance (from websocket_server.py)
        """
        self.detector = detector
        self.ws_manager = websocket_manager
        self.logger = logging.getLogger(__name__)

        # Register as change handler
        self.detector.register_handler(self._handle_change)

    async def _handle_change(self, change: DatabaseChange):
        """Handle database change by emitting to WebSocket"""
        try:
            # Import here to avoid circular dependency
            from .websocket_server import WebSocketEvent, EventType

            # Map change type to WebSocket event type
            event_type_map = {
                ChangeType.PAGE_CREATED: EventType.PAGE_UPDATED,
                ChangeType.PAGE_UPDATED: EventType.PAGE_UPDATED,
                ChangeType.BLOCK_CREATED: EventType.BLOCK_CHANGED,
                ChangeType.BLOCK_UPDATED: EventType.BLOCK_CHANGED,
            }

            event_type = event_type_map.get(
                change.change_type,
                EventType.PAGE_UPDATED  # Default fallback
            )

            # Create WebSocket event
            ws_event = WebSocketEvent(
                event_type=event_type,
                data=change.to_dict(),
                page_id=str(change.page_id) if change.page_id else None
            )

            # Broadcast to all connected clients
            await self.ws_manager.broadcast_event(ws_event)

            self.logger.debug(
                f"Emitted {change.change_type.value} for "
                f"{change.entity_type} {change.entity_id}"
            )

        except Exception as e:
            self.logger.error(f"Error emitting change to WebSocket: {e}")
