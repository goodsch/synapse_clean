"""
Logseq SQLite Database Interface
Async operations for reading Logseq's SQLite database.
"""

import aiosqlite
import logging
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Dict, Any
from uuid import UUID
import json


@dataclass
class LogseqBlock:
    """Represents a Logseq block"""
    uuid: str
    content: str
    page_id: int
    parent_id: Optional[int] = None
    left_id: Optional[int] = None
    format: str = "markdown"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    properties: Dict[str, Any] = field(default_factory=dict)

    @property
    def is_page_block(self) -> bool:
        """Check if this is a page-level block"""
        return self.parent_id is None or self.parent_id == self.page_id


@dataclass
class LogseqPage:
    """Represents a Logseq page"""
    id: int
    uuid: str
    name: str
    original_name: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    properties: Dict[str, Any] = field(default_factory=dict)
    namespace: Optional[str] = None
    blocks: List[LogseqBlock] = field(default_factory=list)

    @property
    def is_journal(self) -> bool:
        """Check if this is a journal page"""
        return self.properties.get('journal?', False)

    @property
    def tags(self) -> List[str]:
        """Extract tags from properties"""
        tags = self.properties.get('tags', [])
        if isinstance(tags, list):
            return tags
        return []


class LogseqDatabase:
    """
    Async interface to Logseq's SQLite database.
    Provides read-only access to pages and blocks.
    """

    def __init__(self, db_path: str):
        """
        Initialize Logseq database connection.

        Args:
            db_path: Path to Logseq's logseq.db SQLite file
        """
        self.db_path = Path(db_path)
        self.logger = logging.getLogger(__name__)
        self._connection: Optional[aiosqlite.Connection] = None

        if not self.db_path.exists():
            raise FileNotFoundError(f"Logseq database not found: {db_path}")

    async def __aenter__(self):
        """Async context manager entry"""
        await self.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        await self.close()

    async def connect(self):
        """Establish database connection"""
        if self._connection is None:
            self._connection = await aiosqlite.connect(self.db_path)
            self._connection.row_factory = aiosqlite.Row
            self.logger.info(f"Connected to Logseq database: {self.db_path}")

    async def close(self):
        """Close database connection"""
        if self._connection:
            await self._connection.close()
            self._connection = None
            self.logger.info("Closed Logseq database connection")

    def _ensure_connection(self):
        """Ensure database is connected"""
        if self._connection is None:
            raise RuntimeError("Database not connected. Use async context manager or call connect()")

    async def get_pages(self,
                       limit: Optional[int] = None,
                       include_journals: bool = True,
                       namespace: Optional[str] = None) -> List[LogseqPage]:
        """
        Get pages from Logseq database.

        Args:
            limit: Maximum number of pages to return
            include_journals: Include journal pages
            namespace: Filter by namespace

        Returns:
            List of LogseqPage objects
        """
        self._ensure_connection()

        query = """
            SELECT id, uuid, name, original_name,
                   created_at, updated_at, properties
            FROM pages
            WHERE 1=1
        """
        params = []

        if not include_journals:
            query += " AND NOT (properties LIKE '%journal%' AND properties LIKE '%true%')"

        if namespace:
            query += " AND (name LIKE ? OR original_name LIKE ?)"
            params.extend([f"{namespace}/%", f"{namespace}/%"])

        query += " ORDER BY updated_at DESC"

        if limit:
            query += " LIMIT ?"
            params.append(limit)

        async with self._connection.execute(query, params) as cursor:
            rows = await cursor.fetchall()

        pages = []
        for row in rows:
            page = self._parse_page(row)
            pages.append(page)

        return pages

    async def get_page_by_id(self, page_id: int) -> Optional[LogseqPage]:
        """Get specific page by ID"""
        self._ensure_connection()

        query = """
            SELECT id, uuid, name, original_name,
                   created_at, updated_at, properties
            FROM pages
            WHERE id = ?
        """

        async with self._connection.execute(query, (page_id,)) as cursor:
            row = await cursor.fetchone()

        if row:
            return self._parse_page(row)
        return None

    async def get_page_by_name(self, name: str) -> Optional[LogseqPage]:
        """Get specific page by name"""
        self._ensure_connection()

        query = """
            SELECT id, uuid, name, original_name,
                   created_at, updated_at, properties
            FROM pages
            WHERE name = ? OR original_name = ?
        """

        async with self._connection.execute(query, (name, name)) as cursor:
            row = await cursor.fetchone()

        if row:
            return self._parse_page(row)
        return None

    async def get_blocks_for_page(self, page_id: int) -> List[LogseqBlock]:
        """
        Get all blocks for a specific page.

        Args:
            page_id: Page ID

        Returns:
            List of LogseqBlock objects in hierarchical order
        """
        self._ensure_connection()

        query = """
            SELECT uuid, content, page_id, parent_id, left_id,
                   format, created_at, updated_at, properties
            FROM blocks
            WHERE page_id = ?
            ORDER BY created_at ASC
        """

        async with self._connection.execute(query, (page_id,)) as cursor:
            rows = await cursor.fetchall()

        blocks = []
        for row in rows:
            block = self._parse_block(row)
            blocks.append(block)

        return blocks

    async def get_page_with_blocks(self, page_id: int) -> Optional[LogseqPage]:
        """
        Get page with all its blocks loaded.

        Args:
            page_id: Page ID

        Returns:
            LogseqPage with blocks populated, or None if not found
        """
        page = await self.get_page_by_id(page_id)
        if page:
            page.blocks = await self.get_blocks_for_page(page_id)
        return page

    async def search_pages(self, query: str, limit: int = 50) -> List[LogseqPage]:
        """
        Search pages by name or content.

        Args:
            query: Search query
            limit: Maximum results

        Returns:
            List of matching pages
        """
        self._ensure_connection()

        sql = """
            SELECT DISTINCT p.id, p.uuid, p.name, p.original_name,
                   p.created_at, p.updated_at, p.properties
            FROM pages p
            LEFT JOIN blocks b ON b.page_id = p.id
            WHERE p.name LIKE ?
               OR p.original_name LIKE ?
               OR b.content LIKE ?
            ORDER BY p.updated_at DESC
            LIMIT ?
        """

        search_pattern = f"%{query}%"
        params = (search_pattern, search_pattern, search_pattern, limit)

        async with self._connection.execute(sql, params) as cursor:
            rows = await cursor.fetchall()

        pages = []
        for row in rows:
            page = self._parse_page(row)
            pages.append(page)

        return pages

    async def get_recent_pages(self,
                              days: int = 7,
                              limit: int = 100) -> List[LogseqPage]:
        """
        Get recently modified pages.

        Args:
            days: Number of days to look back
            limit: Maximum results

        Returns:
            List of recent pages
        """
        self._ensure_connection()

        query = """
            SELECT id, uuid, name, original_name,
                   created_at, updated_at, properties
            FROM pages
            WHERE updated_at >= datetime('now', ?)
            ORDER BY updated_at DESC
            LIMIT ?
        """

        async with self._connection.execute(query, (f'-{days} days', limit)) as cursor:
            rows = await cursor.fetchall()

        pages = []
        for row in rows:
            page = self._parse_page(row)
            pages.append(page)

        return pages

    async def get_page_links(self, page_id: int) -> List[Dict[str, Any]]:
        """
        Get all page links (references) from a page.

        Args:
            page_id: Source page ID

        Returns:
            List of link dictionaries with source and target info
        """
        self._ensure_connection()

        # Logseq stores links in block content as [[Page Name]]
        query = """
            SELECT b.uuid as block_uuid, b.content, b.page_id
            FROM blocks b
            WHERE b.page_id = ? AND b.content LIKE '%[[%]]%'
        """

        async with self._connection.execute(query, (page_id,)) as cursor:
            rows = await cursor.fetchall()

        links = []
        for row in rows:
            # Extract page links from markdown
            content = row['content']
            # Simple regex-like extraction for [[PageName]]
            import re
            pattern = r'\[\[([^\]]+)\]\]'
            matches = re.findall(pattern, content)

            for target_name in matches:
                links.append({
                    'source_page_id': page_id,
                    'target_page_name': target_name,
                    'block_uuid': row['block_uuid'],
                    'link_type': 'page_reference'
                })

        return links

    def _parse_page(self, row: aiosqlite.Row) -> LogseqPage:
        """Parse database row into LogseqPage object"""
        properties = {}
        if row['properties']:
            try:
                properties = json.loads(row['properties'])
            except json.JSONDecodeError:
                self.logger.warning(f"Failed to parse properties for page {row['id']}")

        # Extract namespace from page name
        name = row['name'] or row['original_name']
        namespace = None
        if '/' in name:
            namespace = name.rsplit('/', 1)[0]

        return LogseqPage(
            id=row['id'],
            uuid=row['uuid'],
            name=row['name'],
            original_name=row['original_name'],
            created_at=self._parse_datetime(row.get('created_at')),
            updated_at=self._parse_datetime(row.get('updated_at')),
            properties=properties,
            namespace=namespace
        )

    def _parse_block(self, row: aiosqlite.Row) -> LogseqBlock:
        """Parse database row into LogseqBlock object"""
        properties = {}
        if row.get('properties'):
            try:
                properties = json.loads(row['properties'])
            except json.JSONDecodeError:
                self.logger.warning(f"Failed to parse properties for block {row['uuid']}")

        return LogseqBlock(
            uuid=row['uuid'],
            content=row['content'],
            page_id=row['page_id'],
            parent_id=row.get('parent_id'),
            left_id=row.get('left_id'),
            format=row.get('format', 'markdown'),
            created_at=self._parse_datetime(row.get('created_at')),
            updated_at=self._parse_datetime(row.get('updated_at')),
            properties=properties
        )

    def _parse_datetime(self, dt_value: Any) -> Optional[datetime]:
        """Parse datetime from various formats"""
        if not dt_value:
            return None

        if isinstance(dt_value, datetime):
            return dt_value

        if isinstance(dt_value, (int, float)):
            # Unix timestamp (milliseconds)
            return datetime.fromtimestamp(dt_value / 1000.0)

        if isinstance(dt_value, str):
            try:
                # Try ISO format
                return datetime.fromisoformat(dt_value.replace('Z', '+00:00'))
            except ValueError:
                pass

        return None
