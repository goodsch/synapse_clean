"""
LogSeq Test Fixtures

Provides fixtures for LogSeq integration testing:
- Temporary SQLite database creation
- Sample LogSeq pages and blocks
- Sync state fixtures
- Real-time sync mocks
"""

import pytest
import pytest_asyncio
import tempfile
import shutil
import aiosqlite
from pathlib import Path
from datetime import datetime, timezone
from typing import Dict, Any, List
from uuid import uuid4


# ==================== LogSeq Database Fixtures ====================

@pytest_asyncio.fixture(scope="function")
async def test_logseq_db():
    """Create temporary LogSeq SQLite database with schema."""
    temp_dir = tempfile.mkdtemp(prefix="logseq_test_")
    db_path = Path(temp_dir) / "logseq_test.db"

    async with aiosqlite.connect(db_path) as db:
        # Create pages table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                original_name TEXT,
                journal INTEGER DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                properties TEXT
            )
        """)

        # Create blocks table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS blocks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT UNIQUE NOT NULL,
                page_id INTEGER NOT NULL,
                parent_id INTEGER,
                left_id INTEGER,
                content TEXT NOT NULL,
                format TEXT DEFAULT 'markdown',
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                properties TEXT,
                FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
            )
        """)

        await db.commit()

    yield str(db_path)

    # Cleanup
    shutil.rmtree(temp_dir, ignore_errors=True)


@pytest_asyncio.fixture(scope="function")
async def populated_logseq_db(test_logseq_db):
    """Create LogSeq database with sample data."""
    async with aiosqlite.connect(test_logseq_db) as db:
        # Insert sample pages
        pages = [
            ("page-1", "Test Page 1", "Test Page 1", 0, 1704067200, 1704067200, "{}"),
            ("page-2", "Test Page 2", "Test Page 2", 0, 1704153600, 1704153600, "{}"),
            ("journal-1", "2025-01-01", "2025-01-01", 1, 1704067200, 1704067200, "{}")
        ]

        for page in pages:
            await db.execute(
                "INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                page
            )

        # Insert sample blocks
        blocks = [
            ("block-1", 1, None, None, "This is a test block", "markdown", 1704067200, 1704067200, "{}"),
            ("block-2", 1, 1, None, "Nested block under block-1", "markdown", 1704067200, 1704067200, "{}"),
            ("block-3", 2, None, None, "Block in second page", "markdown", 1704153600, 1704153600, "{}")
        ]

        for block in blocks:
            await db.execute(
                "INSERT INTO blocks (uuid, page_id, parent_id, left_id, content, format, created_at, updated_at, properties) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                block
            )

        await db.commit()

    yield test_logseq_db


# ==================== Sample LogSeq Data ====================

@pytest.fixture
def sample_logseq_page():
    """Sample LogSeq page data."""
    return {
        "uuid": f"page-{uuid4().hex[:8]}",
        "name": "Test Page",
        "original_name": "Test Page",
        "journal": 0,
        "created_at": int(datetime.now(timezone.utc).timestamp()),
        "updated_at": int(datetime.now(timezone.utc).timestamp()),
        "properties": {}
    }


@pytest.fixture
def sample_logseq_block():
    """Sample LogSeq block data."""
    return {
        "uuid": f"block-{uuid4().hex[:8]}",
        "page_id": 1,
        "parent_id": None,
        "left_id": None,
        "content": "This is a test block content",
        "format": "markdown",
        "created_at": int(datetime.now(timezone.utc).timestamp()),
        "updated_at": int(datetime.now(timezone.utc).timestamp()),
        "properties": {}
    }


@pytest.fixture
def sample_logseq_data():
    """Comprehensive sample LogSeq data structure."""
    return {
        "pages": [
            {
                "uuid": "page-1",
                "name": "Test Page 1",
                "original_name": "Test Page 1",
                "journal": 0,
                "created_at": 1704067200,
                "updated_at": 1704067200,
                "properties": {"tags": ["test", "sample"]}
            },
            {
                "uuid": "page-2",
                "name": "Test Page 2",
                "original_name": "Test Page 2",
                "journal": 0,
                "created_at": 1704153600,
                "updated_at": 1704153600,
                "properties": {}
            }
        ],
        "blocks": [
            {
                "uuid": "block-1",
                "page_id": 1,
                "parent_id": None,
                "content": "First level block",
                "format": "markdown",
                "created_at": 1704067200,
                "updated_at": 1704067200
            },
            {
                "uuid": "block-2",
                "page_id": 1,
                "parent_id": 1,
                "content": "Nested block",
                "format": "markdown",
                "created_at": 1704067200,
                "updated_at": 1704067200
            }
        ]
    }


# ==================== Sync State Fixtures ====================

@pytest.fixture
def sample_sync_state():
    """Sample sync state for testing."""
    return {
        "last_sync_timestamp": datetime.now(timezone.utc).isoformat(),
        "synced_pages": ["page-1", "page-2"],
        "synced_blocks": ["block-1", "block-2", "block-3"],
        "pending_changes": [],
        "conflicts": []
    }


@pytest.fixture
def sample_conflict_data():
    """Sample conflict data for resolution testing."""
    return {
        "page_id": "page-1",
        "local_version": {
            "content": "Local content version",
            "updated_at": 1704067200
        },
        "remote_version": {
            "content": "Remote content version",
            "updated_at": 1704153600
        },
        "conflict_type": "content_mismatch"
    }


# ==================== Real-time Sync Fixtures ====================

@pytest.fixture
def sample_logseq_change_event():
    """Sample LogSeq change event for real-time sync."""
    return {
        "event_type": "block_updated",
        "block_uuid": "block-1",
        "page_uuid": "page-1",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "changes": {
            "content": "Updated block content",
            "updated_at": int(datetime.now(timezone.utc).timestamp())
        }
    }


@pytest.fixture
def sample_batch_changes():
    """Sample batch of LogSeq changes."""
    return [
        {
            "type": "page_created",
            "uuid": "page-new",
            "data": {"name": "New Page", "created_at": 1704240000}
        },
        {
            "type": "block_updated",
            "uuid": "block-1",
            "data": {"content": "Updated content", "updated_at": 1704240000}
        },
        {
            "type": "block_deleted",
            "uuid": "block-old",
            "data": {}
        }
    ]
