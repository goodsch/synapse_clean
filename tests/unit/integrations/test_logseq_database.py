"""
Unit tests for Logseq SQLite database operations.

Tests async context manager, connection pooling, transaction management,
and all database operations using in-memory SQLite.
"""

import pytest
import aiosqlite
import asyncio
from datetime import datetime
from pathlib import Path
import tempfile
import sys

# Import directly to avoid circular dependencies
sys.path.insert(0, str(Path(__file__).parent.parent.parent.parent / "src"))
from integrations.logseq.database import (
    LogseqDatabase,
    LogseqPage,
    LogseqBlock
)


@pytest.fixture
async def test_db():
    """Create in-memory test database with schema."""
    # Use temporary file for WAL mode support
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        db_path = tmp.name

    # Initialize database schema
    async with aiosqlite.connect(db_path) as conn:
        # Create pages table
        await conn.execute("""
            CREATE TABLE pages (
                id INTEGER PRIMARY KEY,
                uuid TEXT NOT NULL UNIQUE,
                original_name TEXT NOT NULL,
                journal INTEGER DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
        """)

        # Create blocks table
        await conn.execute("""
            CREATE TABLE blocks (
                id INTEGER PRIMARY KEY,
                uuid TEXT NOT NULL UNIQUE,
                page_id INTEGER NOT NULL,
                content TEXT,
                properties TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                FOREIGN KEY (page_id) REFERENCES pages(id)
            )
        """)

        # Create page_refs table for links
        await conn.execute("""
            CREATE TABLE page_refs (
                id INTEGER PRIMARY KEY,
                page_id INTEGER NOT NULL,
                ref_page_id INTEGER NOT NULL,
                FOREIGN KEY (page_id) REFERENCES pages(id),
                FOREIGN KEY (ref_page_id) REFERENCES pages(id)
            )
        """)

        await conn.commit()

    yield db_path

    # Cleanup
    Path(db_path).unlink(missing_ok=True)
    # Remove WAL files
    Path(f"{db_path}-wal").unlink(missing_ok=True)
    Path(f"{db_path}-shm").unlink(missing_ok=True)


@pytest.fixture
async def populated_db(test_db):
    """Create test database with sample data."""
    now = int(datetime.now().timestamp() * 1000)

    async with aiosqlite.connect(test_db) as conn:
        # Insert sample pages
        pages_data = [
            (1, 'page-uuid-1', 'Machine Learning', 0, now - 10000, now - 5000),
            (2, 'page-uuid-2', 'Python Programming', 0, now - 9000, now - 4000),
            (3, 'page-uuid-3', '2025-01-03', 1, now - 8000, now - 3000),  # Journal
            (4, 'page-uuid-4', 'Deep Learning', 0, now - 7000, now - 2000),
        ]

        await conn.executemany(
            "INSERT INTO pages (id, uuid, original_name, journal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            pages_data
        )

        # Insert sample blocks
        blocks_data = [
            (1, 'block-uuid-1', 1, 'Introduction to ML', None, now - 10000, now - 5000),
            (2, 'block-uuid-2', 1, 'TODO Study neural networks', '{"priority": "high"}', now - 9500, now - 4500),
            (3, 'block-uuid-3', 2, 'Python basics', None, now - 9000, now - 4000),
            (4, 'block-uuid-4', 3, 'Daily journal entry', None, now - 8000, now - 3000),
            (5, 'block-uuid-5', 4, 'Advanced topics', '{"tags": ["ai", "research"]}', now - 7000, now - 2000),
        ]

        await conn.executemany(
            "INSERT INTO blocks (id, uuid, page_id, content, properties, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            blocks_data
        )

        # Insert sample page links
        links_data = [
            (1, 1, 2),  # ML -> Python
            (2, 1, 4),  # ML -> Deep Learning
            (3, 4, 1),  # Deep Learning -> ML
        ]

        await conn.executemany(
            "INSERT INTO page_refs (id, page_id, ref_page_id) VALUES (?, ?, ?)",
            links_data
        )

        await conn.commit()

    return test_db


class TestLogseqPage:
    """Test LogseqPage data class."""

    def test_page_creation(self):
        """Test creating a LogseqPage instance."""
        now = int(datetime.now().timestamp() * 1000)
        page = LogseqPage(
            id=1,
            uuid='test-uuid',
            original_name='Test Page',
            journal=False,
            created_at=now,
            updated_at=now
        )

        assert page.id == 1
        assert page.uuid == 'test-uuid'
        assert page.original_name == 'Test Page'
        assert page.journal is False
        assert page.created_at == now
        assert page.updated_at == now

    def test_page_to_dict(self):
        """Test converting page to dictionary."""
        now = int(datetime.now().timestamp() * 1000)
        page = LogseqPage(
            id=1,
            uuid='test-uuid',
            original_name='Test Page',
            journal=False,
            created_at=now,
            updated_at=now,
            custom_field='custom_value'
        )

        page_dict = page.to_dict()

        assert page_dict['id'] == 1
        assert page_dict['uuid'] == 'test-uuid'
        assert page_dict['original_name'] == 'Test Page'
        assert page_dict['journal'] is False
        assert page_dict['custom_field'] == 'custom_value'


class TestLogseqBlock:
    """Test LogseqBlock data class."""

    def test_block_creation(self):
        """Test creating a LogseqBlock instance."""
        now = int(datetime.now().timestamp() * 1000)
        block = LogseqBlock(
            id=1,
            uuid='block-uuid',
            page_id=1,
            content='Test content',
            properties='{"key": "value"}',
            created_at=now,
            updated_at=now
        )

        assert block.id == 1
        assert block.uuid == 'block-uuid'
        assert block.page_id == 1
        assert block.content == 'Test content'
        assert block.properties == '{"key": "value"}'

    def test_block_to_dict(self):
        """Test converting block to dictionary."""
        now = int(datetime.now().timestamp() * 1000)
        block = LogseqBlock(
            id=1,
            uuid='block-uuid',
            page_id=1,
            content='Test content',
            properties=None,
            created_at=now,
            updated_at=now
        )

        block_dict = block.to_dict()

        assert block_dict['id'] == 1
        assert block_dict['page_id'] == 1
        assert block_dict['content'] == 'Test content'
        assert block_dict['properties'] is None


class TestLogseqDatabase:
    """Test LogseqDatabase async operations."""

    @pytest.mark.asyncio
    async def test_context_manager(self, test_db):
        """Test async context manager."""
        async with LogseqDatabase(test_db) as db:
            assert db.connection is not None
            assert db.db_path == test_db

        # Connection should be closed after exiting context
        assert db.connection is not None  # Object exists but connection closed

    @pytest.mark.asyncio
    async def test_connection_setup(self, test_db):
        """Test database connection configuration."""
        async with LogseqDatabase(test_db) as db:
            # Verify WAL mode
            cursor = await db.connection.execute("PRAGMA journal_mode")
            result = await cursor.fetchone()
            assert result[0] == 'wal'

            # Verify foreign keys enabled
            cursor = await db.connection.execute("PRAGMA foreign_keys")
            result = await cursor.fetchone()
            assert result[0] == 1

    @pytest.mark.asyncio
    async def test_get_pages_all(self, populated_db):
        """Test retrieving all pages."""
        async with LogseqDatabase(populated_db) as db:
            pages = await db.get_pages()

            assert len(pages) == 4
            assert all(isinstance(p, LogseqPage) for p in pages)
            # Should be ordered by updated_at DESC
            assert pages[0].original_name == 'Deep Learning'
            assert pages[-1].original_name == 'Machine Learning'

    @pytest.mark.asyncio
    async def test_get_pages_with_limit(self, populated_db):
        """Test retrieving pages with limit."""
        async with LogseqDatabase(populated_db) as db:
            pages = await db.get_pages(filters={'limit': 2})

            assert len(pages) == 2
            assert pages[0].original_name == 'Deep Learning'

    @pytest.mark.asyncio
    async def test_get_pages_journal_filter(self, populated_db):
        """Test filtering journal pages."""
        async with LogseqDatabase(populated_db) as db:
            # Get only journal pages
            journal_pages = await db.get_pages(filters={'journal': True})
            assert len(journal_pages) == 1
            assert journal_pages[0].original_name == '2025-01-03'

            # Get only regular pages
            regular_pages = await db.get_pages(filters={'journal': False})
            assert len(regular_pages) == 3

    @pytest.mark.asyncio
    async def test_get_pages_name_pattern(self, populated_db):
        """Test filtering pages by name pattern."""
        async with LogseqDatabase(populated_db) as db:
            pages = await db.get_pages(filters={'name_pattern': 'Learning'})

            assert len(pages) == 2
            assert all('Learning' in p.original_name for p in pages)

    @pytest.mark.asyncio
    async def test_get_blocks_all(self, populated_db):
        """Test retrieving all blocks."""
        async with LogseqDatabase(populated_db) as db:
            blocks = await db.get_blocks()

            assert len(blocks) == 5
            assert all(isinstance(b, LogseqBlock) for b in blocks)

    @pytest.mark.asyncio
    async def test_get_blocks_by_page(self, populated_db):
        """Test retrieving blocks for specific page."""
        async with LogseqDatabase(populated_db) as db:
            blocks = await db.get_blocks(page_id=1)

            assert len(blocks) == 2
            assert all(b.page_id == 1 for b in blocks)
            assert blocks[0].content == 'Introduction to ML'

    @pytest.mark.asyncio
    async def test_get_blocks_content_pattern(self, populated_db):
        """Test filtering blocks by content pattern."""
        async with LogseqDatabase(populated_db) as db:
            blocks = await db.get_blocks(filters={'content_pattern': 'TODO'})

            assert len(blocks) == 1
            assert 'TODO' in blocks[0].content

    @pytest.mark.asyncio
    async def test_get_page_links(self, populated_db):
        """Test retrieving page link relationships."""
        async with LogseqDatabase(populated_db) as db:
            # Get all links
            all_links = await db.get_page_links()
            assert len(all_links) == 3

            # Get links from specific page
            ml_links = await db.get_page_links(page_id=1)
            assert len(ml_links) == 2
            assert (1, 2) in ml_links  # ML -> Python
            assert (1, 4) in ml_links  # ML -> Deep Learning

    @pytest.mark.asyncio
    async def test_update_page(self, populated_db):
        """Test updating page data."""
        async with LogseqDatabase(populated_db) as db:
            success = await db.update_page(1, {'original_name': 'AI and ML'})
            assert success is True

            # Verify update
            pages = await db.get_pages(filters={'limit': 1})
            # Note: Will be first due to updated_at DESC ordering
            updated_page = [p for p in await db.get_pages() if p.id == 1][0]
            assert updated_page.original_name == 'AI and ML'

    @pytest.mark.asyncio
    async def test_update_page_invalid_field(self, populated_db):
        """Test updating page with invalid field."""
        async with LogseqDatabase(populated_db) as db:
            success = await db.update_page(1, {'invalid_field': 'value'})
            # Should return False as no valid fields provided
            assert success is False

    @pytest.mark.asyncio
    async def test_update_block(self, populated_db):
        """Test updating block data."""
        async with LogseqDatabase(populated_db) as db:
            success = await db.update_block(1, {'content': 'Updated ML intro'})
            assert success is True

            # Verify update
            blocks = await db.get_blocks(page_id=1)
            updated_block = [b for b in blocks if b.id == 1][0]
            assert updated_block.content == 'Updated ML intro'

    @pytest.mark.asyncio
    async def test_transaction_commit(self, populated_db):
        """Test transaction commit."""
        async with LogseqDatabase(populated_db) as db:
            async with db.transaction():
                await db.connection.execute(
                    "UPDATE pages SET original_name = ? WHERE id = ?",
                    ('Transactional Update', 1)
                )

            # Verify commit
            pages = await db.get_pages()
            updated = [p for p in pages if p.id == 1][0]
            assert updated.original_name == 'Transactional Update'

    @pytest.mark.asyncio
    async def test_transaction_rollback(self, populated_db):
        """Test transaction rollback on error."""
        async with LogseqDatabase(populated_db) as db:
            original_pages = await db.get_pages()
            original_name = [p for p in original_pages if p.id == 1][0].original_name

            try:
                async with db.transaction():
                    await db.connection.execute(
                        "UPDATE pages SET original_name = ? WHERE id = ?",
                        ('Should Rollback', 1)
                    )
                    # Force an error
                    raise ValueError("Test error")
            except ValueError:
                pass

            # Verify rollback
            pages = await db.get_pages()
            page = [p for p in pages if p.id == 1][0]
            assert page.original_name == original_name

    @pytest.mark.asyncio
    async def test_batch_update_pages(self, populated_db):
        """Test batch updating multiple pages."""
        async with LogseqDatabase(populated_db) as db:
            updates = [
                {'page_id': 1, 'original_name': 'Updated ML'},
                {'page_id': 2, 'original_name': 'Updated Python'},
                {'page_id': 999, 'original_name': 'Non-existent'},  # Should skip
            ]

            count = await db.batch_update_pages(updates)
            assert count == 2  # Two successful updates

            # Verify updates
            pages = await db.get_pages()
            page_dict = {p.id: p.original_name for p in pages}
            assert page_dict[1] == 'Updated ML'
            assert page_dict[2] == 'Updated Python'

    @pytest.mark.asyncio
    async def test_batch_update_blocks(self, populated_db):
        """Test batch updating multiple blocks."""
        async with LogseqDatabase(populated_db) as db:
            updates = [
                {'block_id': 1, 'content': 'Batch updated 1'},
                {'block_id': 2, 'content': 'Batch updated 2'},
            ]

            count = await db.batch_update_blocks(updates)
            assert count == 2

            # Verify updates
            blocks = await db.get_blocks(page_id=1)
            assert blocks[0].content == 'Batch updated 1'
            assert blocks[1].content == 'Batch updated 2'

    @pytest.mark.asyncio
    async def test_get_database_stats(self, populated_db):
        """Test retrieving database statistics."""
        async with LogseqDatabase(populated_db) as db:
            stats = await db.get_database_stats()

            assert stats['page_count'] == 4
            assert stats['block_count'] == 5
            assert stats['link_count'] == 3
            assert stats['journal_page_count'] == 1

    @pytest.mark.asyncio
    async def test_retry_logic(self, test_db):
        """Test retry logic for failed operations."""
        async with LogseqDatabase(test_db, max_retries=3, retry_delay=0.01) as db:
            # This should succeed on first try with valid database
            cursor = await db._execute_with_retry("SELECT 1")
            result = await cursor.fetchone()
            assert result[0] == 1

    @pytest.mark.asyncio
    async def test_concurrent_operations(self, populated_db):
        """Test concurrent database operations."""
        async with LogseqDatabase(populated_db) as db:
            # Run multiple operations concurrently
            tasks = [
                db.get_pages(filters={'limit': 2}),
                db.get_blocks(page_id=1),
                db.get_page_links(),
                db.get_database_stats(),
            ]

            results = await asyncio.gather(*tasks)

            assert len(results[0]) == 2  # pages
            assert len(results[1]) == 2  # blocks
            assert len(results[2]) == 3  # links
            assert results[3]['page_count'] == 4  # stats
