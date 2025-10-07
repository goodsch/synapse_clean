"""
Minimal test for Logseq database module - direct import without package.
"""

import asyncio
import aiosqlite
from datetime import datetime
from pathlib import Path
import tempfile
import sys
import importlib.util

# Load database module directly without going through __init__.py
db_path = Path(__file__).parent.parent / "src" / "integrations" / "logseq" / "database.py"
spec = importlib.util.spec_from_file_location("logseq_database", db_path)
logseq_db = importlib.util.module_from_spec(spec)
spec.loader.exec_module(logseq_db)

LogseqDatabase = logseq_db.LogseqDatabase
LogseqPage = logseq_db.LogseqPage
LogseqBlock = logseq_db.LogseqBlock


async def test_basic_functionality():
    """Test basic database functionality."""
    print("Starting Logseq database tests...")

    # Create temporary database
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        test_db_path = tmp.name

    try:
        # Initialize schema
        async with aiosqlite.connect(test_db_path) as conn:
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

        # Test 1: Context manager
        print("✓ Test 1: Context manager...")
        async with LogseqDatabase(test_db_path) as db:
            assert db.connection is not None
            print("  ✓ Context manager works!")

        # Test 2: Data insertion and retrieval
        print("✓ Test 2: Data operations...")
        now = int(datetime.now().timestamp() * 1000)

        async with aiosqlite.connect(test_db_path) as conn:
            await conn.execute(
                "INSERT INTO pages (id, uuid, original_name, journal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (1, 'page-uuid-1', 'Machine Learning', 0, now - 10000, now - 5000)
            )
            await conn.execute(
                "INSERT INTO pages (id, uuid, original_name, journal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (2, 'page-uuid-2', '2025-01-03', 1, now - 8000, now - 3000)
            )
            await conn.execute(
                "INSERT INTO blocks (id, uuid, page_id, content, properties, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (1, 'block-uuid-1', 1, 'Introduction to ML', None, now - 10000, now - 5000)
            )
            await conn.execute(
                "INSERT INTO blocks (id, uuid, page_id, content, properties, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (2, 'block-uuid-2', 1, 'TODO Study neural networks', '{"priority": "high"}', now - 9500, now - 4500)
            )
            await conn.execute(
                "INSERT INTO page_refs (id, page_id, ref_page_id) VALUES (?, ?, ?)",
                (1, 1, 2)
            )
            await conn.commit()

        async with LogseqDatabase(test_db_path) as db:
            pages = await db.get_pages()
            assert len(pages) == 2
            assert pages[0].original_name == '2025-01-03'  # Most recent
            print(f"  ✓ Retrieved {len(pages)} pages (ordered by updated_at DESC)")

            blocks = await db.get_blocks(page_id=1)
            assert len(blocks) == 2
            assert blocks[0].content == 'Introduction to ML'
            print(f"  ✓ Retrieved {len(blocks)} blocks for page 1")

            # Test filters
            journal_pages = await db.get_pages(filters={'journal': True})
            assert len(journal_pages) == 1
            assert journal_pages[0].original_name == '2025-01-03'
            print(f"  ✓ Journal filter works")

            todo_blocks = await db.get_blocks(filters={'content_pattern': 'TODO'})
            assert len(todo_blocks) == 1
            print(f"  ✓ Content pattern filter works")

            links = await db.get_page_links()
            assert len(links) == 1
            assert links[0] == (1, 2)
            print(f"  ✓ Retrieved {len(links)} page link(s)")

        # Test 3: Update operations
        print("✓ Test 3: Update operations...")
        async with LogseqDatabase(test_db_path) as db:
            success = await db.update_page(1, {'original_name': 'AI and ML'})
            assert success is True

            pages = await db.get_pages()
            updated_page = [p for p in pages if p.id == 1][0]
            assert updated_page.original_name == 'AI and ML'
            print("  ✓ Page update successful!")

            success = await db.update_block(1, {'content': 'Updated ML intro'})
            assert success is True

            blocks = await db.get_blocks(page_id=1)
            updated_block = [b for b in blocks if b.id == 1][0]
            assert updated_block.content == 'Updated ML intro'
            print("  ✓ Block update successful!")

        # Test 4: Batch operations
        print("✓ Test 4: Batch operations...")
        async with LogseqDatabase(test_db_path) as db:
            updates = [
                {'page_id': 1, 'original_name': 'Batch ML'},
                {'page_id': 2, 'original_name': 'Batch Journal'},
            ]
            count = await db.batch_update_pages(updates)
            assert count == 2
            print(f"  ✓ Batch updated {count} pages")

        # Test 5: Transactions
        print("✓ Test 5: Transactions...")
        async with LogseqDatabase(test_db_path) as db:
            async with db.transaction():
                await db.connection.execute(
                    "UPDATE pages SET original_name = ? WHERE id = ?",
                    ('Transactional Update', 1)
                )

            pages = await db.get_pages()
            updated = [p for p in pages if p.id == 1][0]
            assert updated.original_name == 'Transactional Update'
            print("  ✓ Transaction commit successful!")

        # Test 6: Database stats
        print("✓ Test 6: Database stats...")
        async with LogseqDatabase(test_db_path) as db:
            stats = await db.get_database_stats()
            assert stats['page_count'] == 2
            assert stats['block_count'] == 2
            assert stats['link_count'] == 1
            assert stats['journal_page_count'] == 1
            print(f"  ✓ Stats: {stats}")

        # Test 7: Concurrent operations
        print("✓ Test 7: Concurrent operations...")
        async with LogseqDatabase(test_db_path) as db:
            tasks = [
                db.get_pages(filters={'limit': 1}),
                db.get_blocks(page_id=1),
                db.get_page_links(),
                db.get_database_stats(),
            ]
            results = await asyncio.gather(*tasks)
            assert len(results[0]) == 1  # pages
            assert len(results[1]) == 2  # blocks
            assert len(results[2]) == 1  # links
            assert results[3]['page_count'] == 2  # stats
            print("  ✓ Concurrent operations successful!")

        print("\n✅ All tests passed!")
        return True

    except Exception as e:
        print(f"\n❌ Test failed: {e}")
        import traceback
        traceback.print_exc()
        return False

    finally:
        # Cleanup
        Path(test_db_path).unlink(missing_ok=True)
        Path(f"{test_db_path}-wal").unlink(missing_ok=True)
        Path(f"{test_db_path}-shm").unlink(missing_ok=True)


if __name__ == '__main__':
    success = asyncio.run(test_basic_functionality())
    sys.exit(0 if success else 1)
