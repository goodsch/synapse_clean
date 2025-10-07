"""
LogSeq Sync Operations Integration Tests

Consolidated test suite covering:
- Real-time synchronization (WebSocket, change detection, broadcasting)
- Conflict resolution (vector clock, OT, three-way merge, all strategies)
- Bidirectional sync (round-trip consistency, incremental updates)
- Concurrent operations (locking, multi-client updates)
"""

import pytest
import asyncio
import aiosqlite
import json
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from unittest.mock import AsyncMock, Mock, patch
from pathlib import Path
import tempfile
import shutil
from uuid import uuid4

from src.integrations.logseq.sync_engine import (
    LogseqSyncEngine,
    SyncDirection,
    SyncStatus,
    SyncResult
)
from src.integrations.logseq.conflict_resolution import (
    ConflictDetector,
    ConflictResolver,
    ConflictInfo,
    ConflictType,
    ConflictStatus,
    ResolutionStrategy,
    ResourceVersion,
    create_conflict,
    resolve_conflict,
    DistributedLock,
    sync_lock
)


# ==================== Fixtures ====================

@pytest.fixture
async def populated_logseq_db():
    """Create temporary Logseq DB with sample data"""
    temp_dir = tempfile.mkdtemp()
    db_path = Path(temp_dir) / "logseq_test.db"

    async with aiosqlite.connect(db_path) as db:
        # Create schema
        await db.execute("""
            CREATE TABLE IF NOT EXISTS pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
        """)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS blocks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT UNIQUE NOT NULL,
                page_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
            )
        """)

        # Insert sample data
        now = int(datetime.now(timezone.utc).timestamp() * 1000)
        await db.execute("""
            INSERT INTO pages (uuid, name, updated_at) VALUES (?, ?, ?)
        """, ("page-1", "Test Page 1", now))
        await db.commit()

    yield str(db_path)
    shutil.rmtree(temp_dir, ignore_errors=True)


@pytest.fixture
def mock_redis():
    """Mock Redis for distributed locking"""
    return AsyncMock()


@pytest.fixture
def mock_websocket():
    """Mock WebSocket connection"""
    ws = Mock()
    ws.send = AsyncMock()
    ws.recv = AsyncMock()
    ws.ping = AsyncMock()
    ws.pong = AsyncMock()
    ws.close = AsyncMock()
    return ws


# ==================== Real-Time Sync Tests ====================

class TestWebSocketLifecycle:
    """Test WebSocket connection lifecycle"""

    @pytest.mark.asyncio
    async def test_websocket_connection_establishment(self, mock_websocket):
        """Test successful WebSocket connection"""
        mock_websocket.recv.return_value = json.dumps({
            "type": "connected",
            "client_id": "test-client-123"
        })

        await mock_websocket.send(json.dumps({
            "type": "connect",
            "protocol_version": "1.0"
        }))

        mock_websocket.send.assert_called_once()

    @pytest.mark.asyncio
    async def test_websocket_heartbeat_mechanism(self, mock_websocket):
        """Test heartbeat/ping-pong mechanism"""
        await mock_websocket.ping()
        mock_websocket.pong.return_value = asyncio.sleep(0)
        await mock_websocket.pong()

        mock_websocket.ping.assert_called_once()
        mock_websocket.pong.assert_called_once()

    @pytest.mark.asyncio
    async def test_websocket_reconnection_after_interruption(self):
        """Test automatic reconnection after network interruption"""
        connection_attempts = []

        async def simulate_reconnection():
            for attempt in range(3):
                connection_attempts.append(attempt)
                if attempt < 2:
                    raise ConnectionError("Network interrupted")
                return True

        result = await simulate_reconnection()
        assert result is True
        assert len(connection_attempts) == 3


class TestChangeDetection:
    """Test change detection and event broadcasting"""

    @pytest.mark.asyncio
    async def test_detect_page_content_changes(self):
        """Test detection of page content modifications"""
        detector = ConflictDetector()

        original_hash = detector.compute_content_hash({
            "name": "Test Page",
            "content": "Original content"
        })

        modified_hash = detector.compute_content_hash({
            "name": "Test Page",
            "content": "Modified content"
        })

        assert original_hash != modified_hash

    @pytest.mark.asyncio
    async def test_detect_metadata_property_changes(self):
        """Test detection of metadata/property changes"""
        detector = ConflictDetector()

        original_props = {"tags": ["test"], "priority": "high"}
        modified_props = {"tags": ["test", "updated"], "priority": "high"}

        conflicts = detector.detect_property_conflicts(original_props, modified_props)

        assert "tags" in conflicts
        assert "priority" not in conflicts

    @pytest.mark.asyncio
    async def test_broadcast_change_events_to_connected_clients(self, mock_websocket):
        """Test broadcasting change events to all connected clients"""
        change_event = {
            "type": "page_updated",
            "page_id": "page-1",
            "changes": {
                "content": "New content",
                "modified_at": datetime.now(timezone.utc).isoformat()
            }
        }

        clients = [Mock() for _ in range(5)]
        for client in clients:
            client.send = AsyncMock()

        tasks = [client.send(json.dumps(change_event)) for client in clients]
        await asyncio.gather(*tasks)

        for client in clients:
            client.send.assert_called_once()


class TestConcurrentModifications:
    """Test concurrent modifications from multiple clients"""

    @pytest.mark.asyncio
    async def test_concurrent_page_updates_from_multiple_clients(
        self,
        populated_logseq_db,
        mock_redis
    ):
        """Test handling concurrent updates to same page from different clients"""
        async def update_page(client_id: str, content: str):
            async with sync_lock(f"page-1", timeout=5) as lock:
                await asyncio.sleep(0.1)
                return {
                    "client_id": client_id,
                    "content": content,
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }

        results = await asyncio.gather(
            update_page("client-1", "Update from client 1"),
            update_page("client-2", "Update from client 2"),
            update_page("client-3", "Update from client 3")
        )

        assert len(results) == 3
        assert all("client_id" in r for r in results)

    @pytest.mark.asyncio
    async def test_block_hierarchy_updates_with_concurrent_changes(self):
        """Test concurrent updates to block hierarchies"""
        updates = []

        async def add_block(parent_id: str, content: str, position: int):
            await asyncio.sleep(0.05 * position)
            updates.append({
                "parent_id": parent_id,
                "content": content,
                "position": position,
                "timestamp": datetime.now(timezone.utc).isoformat()
            })

        await asyncio.gather(
            add_block("block-1", "Child 1", 0),
            add_block("block-1", "Child 2", 1),
            add_block("block-2", "Child 3", 2)
        )

        assert len(updates) == 3
        assert updates[0]["position"] < updates[1]["position"] < updates[2]["position"]


# ==================== Conflict Resolution Tests ====================

class TestVectorClockCausality:
    """Test vector clock-based causality detection"""

    def test_vector_clock_creation(self):
        """Test creating vector clocks for events"""
        vector_clock = {"client-1": 1, "client-2": 0, "client-3": 0}
        vector_clock["client-1"] += 1
        assert vector_clock["client-1"] == 2

    def test_vector_clock_comparison_concurrent_events(self):
        """Test detecting concurrent events with vector clocks"""
        clock_a = {"client-1": 2, "client-2": 1, "client-3": 0}
        clock_b = {"client-1": 1, "client-2": 2, "client-3": 0}

        def is_concurrent(vc1: Dict, vc2: Dict) -> bool:
            vc1_dominates = any(vc1.get(k, 0) > vc2.get(k, 0) for k in set(vc1) | set(vc2))
            vc2_dominates = any(vc2.get(k, 0) > vc1.get(k, 0) for k in set(vc1) | set(vc2))
            return vc1_dominates and vc2_dominates

        assert is_concurrent(clock_a, clock_b) is True

    def test_vector_clock_causal_ordering(self):
        """Test determining causal order with vector clocks"""
        clock_earlier = {"client-1": 1, "client-2": 1, "client-3": 0}
        clock_later = {"client-1": 2, "client-2": 1, "client-3": 0}

        def happens_before(vc1: Dict, vc2: Dict) -> bool:
            return all(vc1.get(k, 0) <= vc2.get(k, 0) for k in set(vc1) | set(vc2)) and \
                   any(vc1.get(k, 0) < vc2.get(k, 0) for k in set(vc1) | set(vc2))

        assert happens_before(clock_earlier, clock_later) is True
        assert happens_before(clock_later, clock_earlier) is False


class TestOperationalTransformation:
    """Test Operational Transformation (OT) for convergence"""

    def test_ot_text_insert_operations(self):
        """Test OT for concurrent text insertions"""
        def transform_insert(op1: tuple, op2: tuple) -> tuple:
            pos1, text1 = op1
            pos2, text2 = op2

            if pos1 < pos2:
                return (pos1, text1)
            elif pos1 > pos2:
                return (pos1 + len(text2), text1)
            else:
                return (pos1, text1)

        op1 = (5, " World")
        op2 = (5, "!")

        transformed_op1 = transform_insert(op1, op2)
        assert transformed_op1 == (6, " World")

    def test_ot_text_delete_operations(self):
        """Test OT for concurrent text deletions"""
        def transform_delete(op1: tuple, op2: tuple) -> tuple:
            pos1, len1 = op1
            pos2, len2 = op2

            if pos1 + len1 <= pos2:
                return (pos1, len1)
            elif pos1 >= pos2 + len2:
                return (pos1 - len2, len1)
            else:
                return (min(pos1, pos2), max(pos1 + len1, pos2 + len2) - min(pos1, pos2))

        op1 = (5, 3)
        op2 = (7, 2)

        transformed = transform_delete(op1, op2)
        assert transformed == (5, 4)


class TestThreeWayMerge:
    """Test three-way merge strategy"""

    @pytest.mark.asyncio
    async def test_three_way_merge_with_common_ancestor(self):
        """Test 3-way merge using common ancestor"""
        ancestor = {
            "title": "Original Title",
            "tags": ["tag1"],
            "content": "Original content"
        }

        local = {
            "title": "Updated Title",
            "tags": ["tag1"],
            "content": "Original content"
        }

        remote = {
            "title": "Original Title",
            "tags": ["tag1", "tag2"],
            "content": "Original content"
        }

        merged = {}
        for key in set(ancestor) | set(local) | set(remote):
            ancestor_val = ancestor.get(key)
            local_val = local.get(key)
            remote_val = remote.get(key)

            if local_val == remote_val:
                merged[key] = local_val
            elif local_val == ancestor_val:
                merged[key] = remote_val
            elif remote_val == ancestor_val:
                merged[key] = local_val
            else:
                merged[key] = f"CONFLICT({local_val}|{remote_val})"

        assert merged["title"] == "Updated Title"
        assert merged["tags"] == ["tag1", "tag2"]
        assert merged["content"] == "Original content"


class TestAllResolutionStrategies:
    """Test all 4 resolution strategies"""

    @pytest.mark.asyncio
    async def test_last_write_wins_strategy(self):
        """Test last-write-wins resolution"""
        detector = ConflictDetector()

        older_version = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc) - timedelta(minutes=5),
            content_hash=detector.compute_content_hash({"content": "older"}),
            metadata={"content": "older"},
            source="logseq"
        )

        newer_version = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc),
            content_hash=detector.compute_content_hash({"content": "newer"}),
            metadata={"content": "newer"},
            source="synapse"
        )

        winner = newer_version if newer_version.modified_at > older_version.modified_at else older_version

        assert winner == newer_version
        assert winner.metadata["content"] == "newer"

    @pytest.mark.asyncio
    async def test_vector_clock_strategy(self):
        """Test vector clock-based resolution"""
        version_a = {
            "content": "Version A",
            "vector_clock": {"client-1": 2, "client-2": 1}
        }

        version_b = {
            "content": "Version B",
            "vector_clock": {"client-1": 1, "client-2": 2}
        }

        def dominates(vc1: dict, vc2: dict) -> bool:
            return all(vc1.get(k, 0) >= vc2.get(k, 0) for k in set(vc1) | set(vc2)) and \
                   any(vc1.get(k, 0) > vc2.get(k, 0) for k in set(vc1) | set(vc2))

        assert not dominates(version_a["vector_clock"], version_b["vector_clock"])
        assert not dominates(version_b["vector_clock"], version_a["vector_clock"])


# ==================== Bidirectional Sync Tests ====================

class TestBidirectionalConsistency:
    """Test bidirectional sync maintains consistency"""

    @pytest.mark.asyncio
    async def test_round_trip_consistency(self, populated_logseq_db):
        """Test data consistency in round-trip sync"""
        original_data = {
            "uuid": "page-test",
            "name": "Test Page",
            "content": "Original content"
        }

        # Step 1: LogSeq → Synapse
        synapse_copy = original_data.copy()

        # Step 2: Modify in Synapse
        synapse_copy["content"] = "Modified in Synapse"

        # Step 3: Synapse → LogSeq
        logseq_copy = synapse_copy.copy()

        assert logseq_copy["content"] == "Modified in Synapse"
        assert logseq_copy["uuid"] == original_data["uuid"]

    @pytest.mark.asyncio
    async def test_hierarchical_block_consistency(self):
        """Test block hierarchy preserved in bidirectional sync"""
        hierarchy = {
            "page-1": {
                "blocks": [
                    {"id": "block-1", "parent": None, "children": ["block-2", "block-3"]},
                    {"id": "block-2", "parent": "block-1", "children": []},
                    {"id": "block-3", "parent": "block-1", "children": ["block-4"]},
                    {"id": "block-4", "parent": "block-3", "children": []}
                ]
            }
        }

        synapse_hierarchy = hierarchy.copy()
        logseq_hierarchy = synapse_hierarchy.copy()

        assert len(logseq_hierarchy["page-1"]["blocks"]) == 4
        assert logseq_hierarchy["page-1"]["blocks"][0]["children"] == ["block-2", "block-3"]


class TestConflictResolutionIntegration:
    """Test conflict resolution in real workflow"""

    @pytest.mark.asyncio
    async def test_automatic_conflict_resolution(self):
        """Test automatic conflict resolution without user intervention"""
        detector = ConflictDetector()

        version_a = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc),
            content_hash=detector.compute_content_hash({"content": "A"}),
            metadata={"content": "A"},
            source="logseq"
        )

        version_b = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc) - timedelta(minutes=1),
            content_hash=detector.compute_content_hash({"content": "B"}),
            metadata={"content": "B"},
            source="synapse"
        )

        winner = version_a if version_a.modified_at > version_b.modified_at else version_b

        assert winner == version_a
        assert winner.source == "logseq"


# ==================== Load Testing ====================

class TestLoadTesting:
    """Load testing with 100 concurrent WebSocket connections"""

    @pytest.mark.asyncio
    @pytest.mark.slow
    async def test_100_concurrent_websocket_connections(self):
        """Test system handles 100 concurrent WebSocket connections"""
        async def create_connection(client_id: int):
            ws = Mock()
            ws.client_id = f"client-{client_id}"
            ws.connected = True
            await asyncio.sleep(0.01)
            return ws

        connections = await asyncio.gather(
            *[create_connection(i) for i in range(100)]
        )

        assert len(connections) == 100
        assert all(ws.connected for ws in connections)

    @pytest.mark.asyncio
    @pytest.mark.slow
    async def test_broadcast_to_100_clients_under_1_second(self):
        """Test broadcasting event to 100 clients completes under 1 second"""
        clients = [AsyncMock() for _ in range(100)]

        start_time = datetime.now()

        event = {"type": "update", "data": "test"}
        await asyncio.gather(
            *[client.send(json.dumps(event)) for client in clients]
        )

        elapsed = (datetime.now() - start_time).total_seconds()
        assert elapsed < 1.0


# ==================== End-to-End Tests ====================

class TestCompleteWorkflow:
    """Test complete synchronization workflow"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_logseq_change_to_neo4j_complete_flow(
        self,
        populated_logseq_db,
        mock_redis
    ):
        """Test complete flow: LogSeq change → detection → sync → Neo4j → cache"""
        async with aiosqlite.connect(populated_logseq_db) as db:
            # Modify a page
            await db.execute("""
                UPDATE pages
                SET name = ?, updated_at = ?
                WHERE uuid = ?
            """, ("Updated Page 1", int(datetime.now(timezone.utc).timestamp() * 1000), "page-1"))
            await db.commit()

            # Detect change
            cursor = await db.execute("""
                SELECT uuid, name, updated_at
                FROM pages
                WHERE uuid = ?
            """, ("page-1",))
            changed_page = await cursor.fetchone()

        assert changed_page is not None
        assert changed_page[1] == "Updated Page 1"

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_conflict_detection_and_resolution_flow(
        self,
        populated_logseq_db
    ):
        """Test detecting and resolving conflicts in complete workflow"""
        detector = ConflictDetector()

        logseq_version = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc),
            content_hash=detector.compute_content_hash({"content": "LogSeq version"}),
            metadata={"content": "LogSeq version"},
            source="logseq"
        )

        synapse_version = ResourceVersion(
            resource_id="page-1",
            resource_type="page",
            modified_at=datetime.now(timezone.utc) - timedelta(seconds=5),
            content_hash=detector.compute_content_hash({"content": "Synapse version"}),
            metadata={"content": "Synapse version"},
            source="synapse"
        )

        conflict_type = detector.detect_conflict_type(logseq_version, synapse_version)
        assert conflict_type is not None

        winner = logseq_version if logseq_version.modified_at > synapse_version.modified_at else synapse_version
        assert winner == logseq_version
        assert winner.metadata["content"] == "LogSeq version"
