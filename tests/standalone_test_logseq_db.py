"""
Standalone test for Logseq database module.
Run directly without pytest to avoid import issues.
"""

import asyncio
import aiosqlite
from datetime import datetime
from pathlib import Path
import tempfile
import sys

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from integrations.logseq.database import LogseqDatabase, LogseqPage, LogseqBlock


async def test_basic_functionality():
    """Test basic database functionality."""
    print("Starting Logseq database tests...")

    # Create temporary database
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        db_path = tmp.name

    try:
        # Initialize schema
        async with aiosqlite.connect(db_path) as conn:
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

        # Test context manager
        print("✓ Testing context manager...")
        async with LogseqDatabase(db_path) as db:
            assert db.connection is not None
            print("  Context manager works!")

        # Test data insertion and retrieval
        print("✓ Testing data operations...")
        now = int(datetime.now().timestamp() * 1000)

        async with aiosqlite.connect(db_path) as conn:
            await conn.execute(
                "INSERT INTO pages (id, uuid, original_name, journal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (1, 'page-uuid-1', 'Test Page', 0, now, now)
            )
            await conn.execute(
                "INSERT INTO blocks (id, uuid, page_id, content, properties, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (1, 'block-uuid-1', 1, 'Test content', None, now, now)
            )
            await conn.commit()

        async with LogseqDatabase(db_path) as db:
            pages = await db.get_pages()
            assert len(pages) == 1
            assert pages[0].original_name == 'Test Page'
            print(f"  Retrieved {len(pages)} page(s)")

            blocks = await db.get_blocks(page_id=1)
            assert len(blocks) == 1
            assert blocks[0].content == 'Test content'
            print(f"  Retrieved {len(blocks)} block(s)")

        # Test update operations
        print("✓ Testing update operations...")
        async with LogseqDatabase(db_path) as db:
            success = await db.update_page(1, {'original_name': 'Updated Page'})
            assert success is True

            pages = await db.get_pages()
            assert pages[0].original_name == 'Updated Page'
            print("  Page update successful!")

            success = await db.update_block(1, {'content': 'Updated content'})
            assert success is True

            blocks = await db.get_blocks(page_id=1)
            assert blocks[0].content == 'Updated content'
            print("  Block update successful!")

        # Test database stats
        print("✓ Testing database stats...")
        async with LogseqDatabase(db_path) as db:
            stats = await db.get_database_stats()
            assert stats['page_count'] == 1
            assert stats['block_count'] == 1
            print(f"  Stats: {stats}")

        print("\n✅ All tests passed!")

    finally:
        # Cleanup
        Path(db_path).unlink(missing_ok=True)
        Path(f"{db_path}-wal").unlink(missing_ok=True)
        Path(f"{db_path}-shm").unlink(missing_ok=True)


if __name__ == '__main__':
    asyncio.run(test_basic_functionality())
