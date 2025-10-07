"""
Async SQLite database operations for Logseq integration.

Provides async context manager for SQLite operations with connection pooling,
transaction management, and error handling.
"""

import aiosqlite
import asyncio
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime
from contextlib import asynccontextmanager
import logging

logger = logging.getLogger(__name__)


class LogseqPage:
    """Represents a Logseq page."""

    def __init__(self, id: int, uuid: str, original_name: str,
                 journal: bool, created_at: int, updated_at: int, **kwargs):
        self.id = id
        self.uuid = uuid
        self.original_name = original_name
        self.journal = journal
        self.created_at = created_at
        self.updated_at = updated_at
        self.metadata = kwargs

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary representation."""
        return {
            'id': self.id,
            'uuid': self.uuid,
            'original_name': self.original_name,
            'journal': self.journal,
            'created_at': self.created_at,
            'updated_at': self.updated_at,
            **self.metadata
        }


class LogseqBlock:
    """Represents a Logseq block."""

    def __init__(self, id: int, uuid: str, page_id: int, content: str,
                 properties: Optional[str], created_at: int, updated_at: int, **kwargs):
        self.id = id
        self.uuid = uuid
        self.page_id = page_id
        self.content = content
        self.properties = properties
        self.created_at = created_at
        self.updated_at = updated_at
        self.metadata = kwargs

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary representation."""
        return {
            'id': self.id,
            'uuid': self.uuid,
            'page_id': self.page_id,
            'content': self.content,
            'properties': self.properties,
            'created_at': self.created_at,
            'updated_at': self.updated_at,
            **self.metadata
        }


class LogseqDatabase:
    """
    Async SQLite database handler for Logseq.

    Provides connection pooling, transaction management, and retry logic
    for robust database operations.

    Usage:
        async with LogseqDatabase('/path/to/logseq.db') as db:
            pages = await db.get_pages()
            blocks = await db.get_blocks(page_id=1)
    """

    def __init__(self, db_path: str, max_retries: int = 3, retry_delay: float = 0.1):
        """
        Initialize Logseq database handler.

        Args:
            db_path: Path to Logseq SQLite database file
            max_retries: Maximum number of retry attempts for failed operations
            retry_delay: Delay in seconds between retry attempts
        """
        self.db_path = db_path
        self.max_retries = max_retries
        self.retry_delay = retry_delay
        self.connection: Optional[aiosqlite.Connection] = None
        self._lock = asyncio.Lock()

    async def __aenter__(self):
        """Async context manager entry."""
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit."""
        await self.close()

    async def connect(self):
        """Establish database connection."""
        try:
            self.connection = await aiosqlite.connect(self.db_path)
            # Enable foreign keys and WAL mode for better concurrency
            await self.connection.execute("PRAGMA foreign_keys = ON")
            await self.connection.execute("PRAGMA journal_mode = WAL")
            # Use row factory for dict-like access
            self.connection.row_factory = aiosqlite.Row
            logger.info(f"Connected to Logseq database: {self.db_path}")
        except Exception as e:
            logger.error(f"Failed to connect to database {self.db_path}: {e}")
            raise

    async def close(self):
        """Close database connection."""
        if self.connection:
            try:
                await self.connection.close()
                logger.info("Closed Logseq database connection")
            except Exception as e:
                logger.error(f"Error closing database connection: {e}")

    async def _execute_with_retry(self, query: str, params: Optional[Tuple] = None):
        """
        Execute query with retry logic.

        Args:
            query: SQL query to execute
            params: Query parameters

        Returns:
            Cursor result

        Raises:
            Exception if all retries fail
        """
        last_error = None

        for attempt in range(self.max_retries):
            try:
                async with self._lock:
                    if params:
                        cursor = await self.connection.execute(query, params)
                    else:
                        cursor = await self.connection.execute(query)
                    return cursor
            except aiosqlite.OperationalError as e:
                last_error = e
                if attempt < self.max_retries - 1:
                    logger.warning(f"Database operation failed (attempt {attempt + 1}/{self.max_retries}): {e}")
                    await asyncio.sleep(self.retry_delay * (attempt + 1))
                else:
                    logger.error(f"Database operation failed after {self.max_retries} attempts: {e}")

        raise last_error

    @asynccontextmanager
    async def transaction(self):
        """
        Context manager for database transactions.

        Usage:
            async with db.transaction():
                await db.update_page(page_id, data)
                await db.update_block(block_id, data)
        """
        async with self._lock:
            try:
                await self.connection.execute("BEGIN")
                yield
                await self.connection.commit()
            except Exception as e:
                await self.connection.rollback()
                logger.error(f"Transaction rolled back: {e}")
                raise

    async def get_pages(self, filters: Optional[Dict[str, Any]] = None) -> List[LogseqPage]:
        """
        Get pages from database with optional filters.

        Args:
            filters: Optional dict of filters (e.g., {'journal': True, 'limit': 100})

        Returns:
            List of LogseqPage objects
        """
        query = """
            SELECT id, uuid, original_name, journal, created_at, updated_at
            FROM pages
        """
        params = []

        if filters:
            conditions = []

            if 'journal' in filters:
                conditions.append("journal = ?")
                params.append(1 if filters['journal'] else 0)

            if 'updated_after' in filters:
                conditions.append("updated_at > ?")
                params.append(filters['updated_after'])

            if 'name_pattern' in filters:
                conditions.append("original_name LIKE ?")
                params.append(f"%{filters['name_pattern']}%")

            if conditions:
                query += " WHERE " + " AND ".join(conditions)

        query += " ORDER BY updated_at DESC"

        if filters and 'limit' in filters:
            query += f" LIMIT {int(filters['limit'])}"

        try:
            cursor = await self._execute_with_retry(query, tuple(params) if params else None)
            rows = await cursor.fetchall()

            pages = []
            for row in rows:
                page = LogseqPage(
                    id=row['id'],
                    uuid=row['uuid'],
                    original_name=row['original_name'],
                    journal=bool(row['journal']),
                    created_at=row['created_at'],
                    updated_at=row['updated_at']
                )
                pages.append(page)

            logger.info(f"Retrieved {len(pages)} pages from database")
            return pages

        except Exception as e:
            logger.error(f"Failed to get pages: {e}")
            raise

    async def get_blocks(self, page_id: Optional[int] = None,
                        filters: Optional[Dict[str, Any]] = None) -> List[LogseqBlock]:
        """
        Get blocks from database, optionally filtered by page.

        Args:
            page_id: Optional page ID to filter blocks
            filters: Optional dict of filters (e.g., {'content_pattern': 'TODO', 'limit': 100})

        Returns:
            List of LogseqBlock objects
        """
        query = """
            SELECT id, uuid, page_id, content, properties, created_at, updated_at
            FROM blocks
        """
        params = []
        conditions = []

        if page_id is not None:
            conditions.append("page_id = ?")
            params.append(page_id)

        if filters:
            if 'content_pattern' in filters:
                conditions.append("content LIKE ?")
                params.append(f"%{filters['content_pattern']}%")

            if 'updated_after' in filters:
                conditions.append("updated_at > ?")
                params.append(filters['updated_after'])

        if conditions:
            query += " WHERE " + " AND ".join(conditions)

        query += " ORDER BY created_at ASC"

        if filters and 'limit' in filters:
            query += f" LIMIT {int(filters['limit'])}"

        try:
            cursor = await self._execute_with_retry(query, tuple(params) if params else None)
            rows = await cursor.fetchall()

            blocks = []
            for row in rows:
                block = LogseqBlock(
                    id=row['id'],
                    uuid=row['uuid'],
                    page_id=row['page_id'],
                    content=row['content'],
                    properties=row['properties'],
                    created_at=row['created_at'],
                    updated_at=row['updated_at']
                )
                blocks.append(block)

            logger.info(f"Retrieved {len(blocks)} blocks from database")
            return blocks

        except Exception as e:
            logger.error(f"Failed to get blocks: {e}")
            raise

    async def get_page_links(self, page_id: Optional[int] = None) -> List[Tuple[int, int]]:
        """
        Get page link relationships from page_refs table.

        Args:
            page_id: Optional page ID to filter links (returns links FROM this page)

        Returns:
            List of tuples (source_page_id, target_page_id)
        """
        query = """
            SELECT page_id, ref_page_id
            FROM page_refs
        """
        params = []

        if page_id is not None:
            query += " WHERE page_id = ?"
            params.append(page_id)

        try:
            cursor = await self._execute_with_retry(query, tuple(params) if params else None)
            rows = await cursor.fetchall()

            links = [(row['page_id'], row['ref_page_id']) for row in rows]
            logger.info(f"Retrieved {len(links)} page links from database")
            return links

        except Exception as e:
            logger.error(f"Failed to get page links: {e}")
            raise

    async def update_page(self, page_id: int, data: Dict[str, Any]) -> bool:
        """
        Update page data.

        Args:
            page_id: Page ID to update
            data: Dictionary of fields to update (e.g., {'original_name': 'New Name'})

        Returns:
            True if update successful
        """
        if not data:
            logger.warning("No data provided for page update")
            return False

        # Build SET clause dynamically
        set_clauses = []
        params = []

        allowed_fields = {'original_name', 'journal', 'updated_at'}
        for field, value in data.items():
            if field in allowed_fields:
                set_clauses.append(f"{field} = ?")
                params.append(value)

        if not set_clauses:
            logger.warning("No valid fields provided for page update")
            return False

        # Always update timestamp
        if 'updated_at' not in data:
            set_clauses.append("updated_at = ?")
            params.append(int(datetime.now().timestamp() * 1000))

        params.append(page_id)

        query = f"""
            UPDATE pages
            SET {', '.join(set_clauses)}
            WHERE id = ?
        """

        try:
            async with self.transaction():
                cursor = await self.connection.execute(query, tuple(params))
                success = cursor.rowcount > 0

            if success:
                logger.info(f"Updated page {page_id}")
            else:
                logger.warning(f"No page found with id {page_id}")

            return success

        except Exception as e:
            logger.error(f"Failed to update page {page_id}: {e}")
            raise

    async def update_block(self, block_id: int, data: Dict[str, Any]) -> bool:
        """
        Update block data.

        Args:
            block_id: Block ID to update
            data: Dictionary of fields to update (e.g., {'content': 'New content'})

        Returns:
            True if update successful
        """
        if not data:
            logger.warning("No data provided for block update")
            return False

        # Build SET clause dynamically
        set_clauses = []
        params = []

        allowed_fields = {'content', 'properties', 'updated_at'}
        for field, value in data.items():
            if field in allowed_fields:
                set_clauses.append(f"{field} = ?")
                params.append(value)

        if not set_clauses:
            logger.warning("No valid fields provided for block update")
            return False

        # Always update timestamp
        if 'updated_at' not in data:
            set_clauses.append("updated_at = ?")
            params.append(int(datetime.now().timestamp() * 1000))

        params.append(block_id)

        query = f"""
            UPDATE blocks
            SET {', '.join(set_clauses)}
            WHERE id = ?
        """

        try:
            async with self.transaction():
                cursor = await self.connection.execute(query, tuple(params))
                success = cursor.rowcount > 0

            if success:
                logger.info(f"Updated block {block_id}")
            else:
                logger.warning(f"No block found with id {block_id}")

            return success

        except Exception as e:
            logger.error(f"Failed to update block {block_id}: {e}")
            raise

    async def batch_update_pages(self, updates: List[Dict[str, Any]]) -> int:
        """
        Batch update multiple pages in a single transaction.

        Args:
            updates: List of dicts with 'page_id' and update data

        Returns:
            Number of pages successfully updated
        """
        count = 0

        try:
            async with self.transaction():
                for update in updates:
                    page_id = update.get('page_id')
                    if not page_id:
                        logger.warning("Skipping update without page_id")
                        continue

                    data = {k: v for k, v in update.items() if k != 'page_id'}
                    if await self.update_page(page_id, data):
                        count += 1

            logger.info(f"Batch updated {count}/{len(updates)} pages")
            return count

        except Exception as e:
            logger.error(f"Failed to batch update pages: {e}")
            raise

    async def batch_update_blocks(self, updates: List[Dict[str, Any]]) -> int:
        """
        Batch update multiple blocks in a single transaction.

        Args:
            updates: List of dicts with 'block_id' and update data

        Returns:
            Number of blocks successfully updated
        """
        count = 0

        try:
            async with self.transaction():
                for update in updates:
                    block_id = update.get('block_id')
                    if not block_id:
                        logger.warning("Skipping update without block_id")
                        continue

                    data = {k: v for k, v in update.items() if k != 'block_id'}
                    if await self.update_block(block_id, data):
                        count += 1

            logger.info(f"Batch updated {count}/{len(updates)} blocks")
            return count

        except Exception as e:
            logger.error(f"Failed to batch update blocks: {e}")
            raise

    async def get_database_stats(self) -> Dict[str, int]:
        """
        Get database statistics.

        Returns:
            Dictionary with page count, block count, and link count
        """
        try:
            stats = {}

            # Get page count
            cursor = await self._execute_with_retry("SELECT COUNT(*) as count FROM pages")
            row = await cursor.fetchone()
            stats['page_count'] = row['count']

            # Get block count
            cursor = await self._execute_with_retry("SELECT COUNT(*) as count FROM blocks")
            row = await cursor.fetchone()
            stats['block_count'] = row['count']

            # Get link count
            cursor = await self._execute_with_retry("SELECT COUNT(*) as count FROM page_refs")
            row = await cursor.fetchone()
            stats['link_count'] = row['count']

            # Get journal page count
            cursor = await self._execute_with_retry("SELECT COUNT(*) as count FROM pages WHERE journal = 1")
            row = await cursor.fetchone()
            stats['journal_page_count'] = row['count']

            logger.info(f"Database stats: {stats}")
            return stats

        except Exception as e:
            logger.error(f"Failed to get database stats: {e}")
            raise
