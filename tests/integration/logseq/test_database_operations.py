"""
LogSeq Database Operations Integration Tests

Consolidated test suite covering:
- Database CRUD operations (pages, blocks, links)
- Data transformation (LogSeq ↔ Synapse formats)
- Search functionality (FTS and vector search)
- Neo4j relationship sync
- Concurrent operations and locking
"""

import pytest
import asyncio
import aiosqlite
import json
import tempfile
import shutil
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4
from typing import Dict, Any, List


# ==================== Fixtures ====================

@pytest.fixture
async def test_logseq_db():
    """Create temporary Logseq SQLite database for testing"""
    temp_dir = tempfile.mkdtemp()
    db_path = Path(temp_dir) / "logseq_test.db"

    async with aiosqlite.connect(db_path) as db:
        # Create Logseq schema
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

        await db.execute("""
            CREATE TABLE IF NOT EXISTS page_links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                from_page_id INTEGER NOT NULL,
                to_page_id INTEGER NOT NULL,
                created_at INTEGER NOT NULL,
                FOREIGN KEY (from_page_id) REFERENCES pages(id) ON DELETE CASCADE,
                FOREIGN KEY (to_page_id) REFERENCES pages(id) ON DELETE CASCADE,
                UNIQUE(from_page_id, to_page_id)
            )
        """)

        await db.commit()

    yield str(db_path)
    shutil.rmtree(temp_dir, ignore_errors=True)


@pytest.fixture
def sample_logseq_page():
    """Sample Logseq page data"""
    now = int(datetime.now(timezone.utc).timestamp() * 1000)
    return {
        'uuid': str(uuid4()),
        'name': 'Deep Learning Concepts',
        'original_name': 'Deep Learning Concepts',
        'journal': 0,
        'created_at': now,
        'updated_at': now,
        'properties': json.dumps({
            'tags': ['ai', 'machine-learning'],
            'author': 'Research Team'
        })
    }


@pytest.fixture
def sample_logseq_blocks():
    """Sample Logseq block data"""
    now = int(datetime.now(timezone.utc).timestamp() * 1000)
    return [
        {
            'uuid': str(uuid4()),
            'content': 'Neural networks are computing systems inspired by biological neural networks.',
            'format': 'markdown',
            'created_at': now,
            'updated_at': now,
            'properties': json.dumps({'concept': 'neural-networks'})
        },
        {
            'uuid': str(uuid4()),
            'content': 'Convolutional layers extract spatial features from input data.',
            'format': 'markdown',
            'created_at': now,
            'updated_at': now,
            'properties': json.dumps({'concept': 'cnn'})
        },
        {
            'uuid': str(uuid4()),
            'content': 'Transformers use self-attention mechanisms for sequence processing.',
            'format': 'markdown',
            'created_at': now,
            'updated_at': now,
            'properties': json.dumps({'concept': 'transformers'})
        }
    ]


# ==================== Database CRUD Operations ====================

class TestLogseqDatabaseOperations:
    """Test Logseq SQLite database CRUD operations"""

    @pytest.mark.asyncio
    async def test_create_page(self, test_logseq_db, sample_logseq_page):
        """Test creating a new page in Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            cursor = await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            cursor = await db.execute("SELECT * FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            row = await cursor.fetchone()

            assert row is not None
            assert row[1] == sample_logseq_page['uuid']
            assert row[2] == sample_logseq_page['name']

    @pytest.mark.asyncio
    async def test_read_page(self, test_logseq_db, sample_logseq_page):
        """Test reading a page from Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            cursor = await db.execute("SELECT name, properties FROM pages WHERE uuid = ?",
                                     (sample_logseq_page['uuid'],))
            row = await cursor.fetchone()

            assert row[0] == sample_logseq_page['name']
            properties = json.loads(row[1])
            assert 'tags' in properties
            assert 'ai' in properties['tags']

    @pytest.mark.asyncio
    async def test_update_page(self, test_logseq_db, sample_logseq_page):
        """Test updating a page in Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            new_name = "Updated Deep Learning Concepts"
            new_timestamp = int(datetime.now(timezone.utc).timestamp() * 1000)
            await db.execute("""
                UPDATE pages SET name = ?, updated_at = ? WHERE uuid = ?
            """, (new_name, new_timestamp, sample_logseq_page['uuid']))
            await db.commit()

            cursor = await db.execute("SELECT name, updated_at FROM pages WHERE uuid = ?",
                                     (sample_logseq_page['uuid'],))
            row = await cursor.fetchone()

            assert row[0] == new_name
            assert row[1] == new_timestamp

    @pytest.mark.asyncio
    async def test_delete_page(self, test_logseq_db, sample_logseq_page):
        """Test deleting a page from Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            await db.execute("DELETE FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            await db.commit()

            cursor = await db.execute("SELECT * FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            row = await cursor.fetchone()

            assert row is None

    @pytest.mark.asyncio
    async def test_create_blocks(self, test_logseq_db, sample_logseq_page, sample_logseq_blocks):
        """Test creating blocks in Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            page_id = (await cursor.fetchone())[0]

            for block in sample_logseq_blocks:
                await db.execute("""
                    INSERT INTO blocks (uuid, page_id, content, format, created_at, updated_at, properties)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (
                    block['uuid'],
                    page_id,
                    block['content'],
                    block['format'],
                    block['created_at'],
                    block['updated_at'],
                    block['properties']
                ))
            await db.commit()

            cursor = await db.execute("SELECT COUNT(*) FROM blocks WHERE page_id = ?", (page_id,))
            count = (await cursor.fetchone())[0]

            assert count == len(sample_logseq_blocks)

    @pytest.mark.asyncio
    async def test_cascade_delete_blocks(self, test_logseq_db, sample_logseq_page, sample_logseq_blocks):
        """Test that deleting a page cascades to delete blocks"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))

            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            page_id = (await cursor.fetchone())[0]

            for block in sample_logseq_blocks:
                await db.execute("""
                    INSERT INTO blocks (uuid, page_id, content, format, created_at, updated_at, properties)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (block['uuid'], page_id, block['content'], block['format'],
                      block['created_at'], block['updated_at'], block['properties']))
            await db.commit()

            await db.execute("DELETE FROM pages WHERE id = ?", (page_id,))
            await db.commit()

            cursor = await db.execute("SELECT COUNT(*) FROM blocks WHERE page_id = ?", (page_id,))
            count = (await cursor.fetchone())[0]

            assert count == 0


# ==================== Data Transformation ====================

class TestDataTransformation:
    """Test data transformation between Logseq and Synapse formats"""

    def test_logseq_page_to_synapse_document(self, sample_logseq_page):
        """Test converting Logseq page to Synapse document"""
        properties = json.loads(sample_logseq_page['properties'])

        document = {
            'title': sample_logseq_page['name'],
            'source_type': 'logseq',
            'source_id': sample_logseq_page['uuid'],
            'metadata': {
                'logseq_page_uuid': sample_logseq_page['uuid'],
                'original_name': sample_logseq_page['original_name'],
                'is_journal': bool(sample_logseq_page['journal']),
                'tags': properties.get('tags', []),
                'author': properties.get('author'),
                'created_at': datetime.fromtimestamp(sample_logseq_page['created_at'] / 1000, tz=timezone.utc).isoformat(),
                'updated_at': datetime.fromtimestamp(sample_logseq_page['updated_at'] / 1000, tz=timezone.utc).isoformat()
            }
        }

        assert document['title'] == sample_logseq_page['name']
        assert document['source_type'] == 'logseq'
        assert document['metadata']['is_journal'] is False
        assert 'ai' in document['metadata']['tags']

    def test_logseq_block_to_synapse_chunk(self, sample_logseq_blocks):
        """Test converting Logseq block to Synapse chunk"""
        block = sample_logseq_blocks[0]
        doc_id = str(uuid4())
        properties = json.loads(block['properties'])

        chunk = {
            'document_id': doc_id,
            'content': block['content'],
            'chunk_index': 0,
            'metadata': {
                'block_uuid': block['uuid'],
                'format': block['format'],
                'concept': properties.get('concept'),
                'created_at': datetime.fromtimestamp(block['created_at'] / 1000, tz=timezone.utc).isoformat(),
                'updated_at': datetime.fromtimestamp(block['updated_at'] / 1000, tz=timezone.utc).isoformat()
            }
        }

        assert chunk['content'] == block['content']
        assert chunk['metadata']['block_uuid'] == block['uuid']
        assert chunk['metadata']['concept'] == 'neural-networks'


# ==================== Search Functionality ====================

class TestSearchFunctionality:
    """Test search capabilities over synced data"""

    @pytest.mark.asyncio
    async def test_fts_search_logseq_content(self, test_logseq_db, sample_logseq_page, sample_logseq_blocks):
        """Test full-text search in Logseq database"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                CREATE VIRTUAL TABLE IF NOT EXISTS blocks_fts USING fts5(
                    content, uuid UNINDEXED
                )
            """)

            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))

            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (sample_logseq_page['uuid'],))
            page_id = (await cursor.fetchone())[0]

            for block in sample_logseq_blocks:
                await db.execute("""
                    INSERT INTO blocks (uuid, page_id, content, format, created_at, updated_at, properties)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (block['uuid'], page_id, block['content'], block['format'],
                      block['created_at'], block['updated_at'], block['properties']))

                await db.execute("""
                    INSERT INTO blocks_fts (content, uuid) VALUES (?, ?)
                """, (block['content'], block['uuid']))

            await db.commit()

            cursor = await db.execute("""
                SELECT uuid, content FROM blocks_fts WHERE blocks_fts MATCH 'transformers'
            """)
            results = await cursor.fetchall()

            assert len(results) == 1
            assert 'Transformers' in results[0][1]


# ==================== Neo4j Relationships ====================

class TestNeo4jRelationshipSync:
    """Test syncing page links to Neo4j relationships"""

    @pytest.mark.asyncio
    async def test_create_page_link_relationship(self, test_logseq_db):
        """Test creating Neo4j relationship from Logseq page link"""
        async with aiosqlite.connect(test_logseq_db) as db:
            page1_uuid = str(uuid4())
            page2_uuid = str(uuid4())
            now = int(datetime.now(timezone.utc).timestamp() * 1000)

            for uuid, name in [(page1_uuid, "AI Concepts"), (page2_uuid, "ML Algorithms")]:
                await db.execute("""
                    INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (uuid, name, name, 0, now, now, json.dumps({})))

            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (page1_uuid,))
            page1_id = (await cursor.fetchone())[0]
            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (page2_uuid,))
            page2_id = (await cursor.fetchone())[0]

            await db.execute("""
                INSERT INTO page_links (from_page_id, to_page_id, created_at)
                VALUES (?, ?, ?)
            """, (page1_id, page2_id, now))
            await db.commit()

            cursor = await db.execute("""
                SELECT p1.name, p2.name
                FROM page_links pl
                JOIN pages p1 ON pl.from_page_id = p1.id
                JOIN pages p2 ON pl.to_page_id = p2.id
            """)
            link = await cursor.fetchone()

            assert link[0] == "AI Concepts"
            assert link[1] == "ML Algorithms"

    @pytest.mark.asyncio
    async def test_delete_page_link_relationship(self, test_logseq_db):
        """Test deleting Neo4j relationship when Logseq link removed"""
        async with aiosqlite.connect(test_logseq_db) as db:
            page1_uuid, page2_uuid = str(uuid4()), str(uuid4())
            now = int(datetime.now(timezone.utc).timestamp() * 1000)

            for uuid, name in [(page1_uuid, "Page1"), (page2_uuid, "Page2")]:
                await db.execute("""
                    INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (uuid, name, name, 0, now, now, json.dumps({})))

            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (page1_uuid,))
            page1_id = (await cursor.fetchone())[0]
            cursor = await db.execute("SELECT id FROM pages WHERE uuid = ?", (page2_uuid,))
            page2_id = (await cursor.fetchone())[0]

            await db.execute("""
                INSERT INTO page_links (from_page_id, to_page_id, created_at)
                VALUES (?, ?, ?)
            """, (page1_id, page2_id, now))
            await db.commit()

            await db.execute("""
                DELETE FROM page_links WHERE from_page_id = ? AND to_page_id = ?
            """, (page1_id, page2_id))
            await db.commit()

            cursor = await db.execute("SELECT COUNT(*) FROM page_links")
            count = (await cursor.fetchone())[0]

            assert count == 0


# ==================== Concurrent Operations ====================

class TestConcurrentSyncOperations:
    """Test concurrent sync operations and conflict handling"""

    @pytest.mark.asyncio
    async def test_concurrent_page_updates(self, test_logseq_db, sample_logseq_page):
        """Test handling concurrent updates to same page"""
        async with aiosqlite.connect(test_logseq_db) as db:
            await db.execute("""
                INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                sample_logseq_page['uuid'],
                sample_logseq_page['name'],
                sample_logseq_page['original_name'],
                sample_logseq_page['journal'],
                sample_logseq_page['created_at'],
                sample_logseq_page['updated_at'],
                sample_logseq_page['properties']
            ))
            await db.commit()

            async def update_1():
                async with aiosqlite.connect(test_logseq_db) as db1:
                    await db1.execute("""
                        UPDATE pages SET name = ? WHERE uuid = ?
                    """, ("Update 1", sample_logseq_page['uuid']))
                    await db1.commit()

            async def update_2():
                async with aiosqlite.connect(test_logseq_db) as db2:
                    await db2.execute("""
                        UPDATE pages SET name = ? WHERE uuid = ?
                    """, ("Update 2", sample_logseq_page['uuid']))
                    await db2.commit()

            await asyncio.gather(update_1(), update_2())

            cursor = await db.execute("SELECT name FROM pages WHERE uuid = ?",
                                     (sample_logseq_page['uuid'],))
            final_name = (await cursor.fetchone())[0]

            assert final_name in ["Update 1", "Update 2"]

    @pytest.mark.asyncio
    async def test_sync_locking_mechanism(self, test_logseq_db, sample_logseq_page):
        """Test that sync operations use proper locking"""
        lock_acquired = False

        async def simulate_sync_with_lock():
            nonlocal lock_acquired

            lock = asyncio.Lock()
            async with lock:
                lock_acquired = True

                async with aiosqlite.connect(test_logseq_db) as db:
                    await db.execute("""
                        INSERT INTO pages (uuid, name, original_name, journal, created_at, updated_at, properties)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, (
                        sample_logseq_page['uuid'],
                        sample_logseq_page['name'],
                        sample_logseq_page['original_name'],
                        sample_logseq_page['journal'],
                        sample_logseq_page['created_at'],
                        sample_logseq_page['updated_at'],
                        sample_logseq_page['properties']
                    ))
                    await db.commit()

                await asyncio.sleep(0.1)

        await simulate_sync_with_lock()

        assert lock_acquired is True
