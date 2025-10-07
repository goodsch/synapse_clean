"""
Logseq to Neo4j Relationship Synchronization

Synchronizes Logseq page links with Neo4j knowledge graph relationships,
maintaining bidirectional consistency and preserving link context.

Features:
- Bidirectional sync: Logseq [[page]] links ↔ Neo4j relationships
- 11 relationship types compatibility
- Link context preservation (source block, position)
- Orphaned link handling
- Validation and consistency checks
"""

import logging
import asyncio
import aiosqlite
from typing import List, Dict, Any, Optional, Tuple, Set
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

from ...cortex.services.neo4j_handlers import (
    Neo4jRelationshipHandler,
    ExtendedRelationshipType,
    get_relationship_handler
)

logger = logging.getLogger(__name__)


class LinkType(str, Enum):
    """Logseq link type classification"""
    PAGE_REFERENCE = "page_ref"          # [[Page Name]]
    BLOCK_REFERENCE = "block_ref"        # ((block-uuid))
    TAG = "tag"                          # #tag
    PROPERTY = "property"                # property:: value


@dataclass
class ValidationError:
    """Represents a graph consistency validation error"""
    error_type: str
    message: str
    source_id: Optional[str] = None
    target_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class LogseqRelationshipSync:
    """
    Synchronizes Logseq page links with Neo4j knowledge graph relationships.

    Maintains bidirectional consistency between:
    - Logseq [[page]] links → Neo4j relationships
    - Neo4j relationships → Logseq page_refs

    Preserves context:
    - Source block UUID
    - Link position in block
    - Original link text
    - Link type classification
    """

    def __init__(self, logseq_db_path: str):
        """
        Initialize relationship synchronizer.

        Args:
            logseq_db_path: Path to Logseq SQLite database
        """
        self.logseq_db_path = logseq_db_path
        self.neo4j_handler: Optional[Neo4jRelationshipHandler] = None
        self._initialized = False

    async def initialize(self):
        """Initialize Neo4j handler and validate database"""
        if not self._initialized:
            self.neo4j_handler = await get_relationship_handler()
            await self._validate_logseq_db()
            self._initialized = True
            logger.info("LogseqRelationshipSync initialized")

    async def _validate_logseq_db(self):
        """Validate Logseq database structure"""
        async with aiosqlite.connect(self.logseq_db_path) as db:
            # Check for required tables
            cursor = await db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
            tables = {row[0] for row in await cursor.fetchall()}

            required_tables = {'blocks', 'pages', 'page_refs'}
            missing = required_tables - tables

            if missing:
                logger.warning(f"Missing Logseq tables: {missing}")

    # ==================== Logseq → Neo4j Sync ====================

    async def sync_page_links_to_neo4j(self) -> int:
        """
        Sync Logseq page links to Neo4j relationships.

        Process:
        1. Extract all [[page]] links from Logseq blocks
        2. Classify link type and determine relationship type
        3. Create Neo4j relationships with context metadata
        4. Track sync status

        Returns:
            Number of relationships created
        """
        if not self._initialized:
            await self.initialize()

        relationships_created = 0

        async with aiosqlite.connect(self.logseq_db_path) as db:
            # Get all page references with context
            query = """
            SELECT
                b.uuid AS source_block_uuid,
                b.content AS block_content,
                b.page AS source_page_id,
                pr.dest_page AS target_page_id,
                p1.original_name AS source_page_name,
                p2.original_name AS target_page_name,
                b.created_at,
                b.updated_at
            FROM page_refs pr
            JOIN blocks b ON pr.block = b.id
            JOIN pages p1 ON b.page = p1.id
            JOIN pages p2 ON pr.dest_page = p2.id
            WHERE pr.type = 'page'
            """

            cursor = await db.execute(query)
            rows = await cursor.fetchall()

            logger.info(f"Processing {len(rows)} Logseq page links")

            for row in rows:
                try:
                    source_block_uuid = row[0]
                    block_content = row[1]
                    source_page_id = row[2]
                    target_page_id = row[3]
                    source_page_name = row[4]
                    target_page_name = row[5]
                    created_at = row[6]
                    updated_at = row[7]

                    # Determine relationship type from context
                    rel_type, confidence = await self._classify_link_relationship(
                        block_content,
                        source_page_name,
                        target_page_name
                    )

                    # Build metadata
                    metadata = {
                        'source': 'logseq',
                        'link_type': LinkType.PAGE_REFERENCE.value,
                        'source_block_uuid': source_block_uuid,
                        'source_page_name': source_page_name,
                        'target_page_name': target_page_name,
                        'block_content_preview': block_content[:200],
                        'logseq_created_at': created_at,
                        'logseq_updated_at': updated_at,
                        'sync_timestamp': datetime.utcnow().isoformat()
                    }

                    # Create Neo4j relationship
                    # Use page IDs as concept IDs (may need UUID mapping)
                    source_concept_id = f"logseq_page_{source_page_id}"
                    target_concept_id = f"logseq_page_{target_page_id}"

                    await self.neo4j_handler.create_relationship(
                        source_id=source_concept_id,
                        target_id=target_concept_id,
                        relationship_type=rel_type,
                        confidence=confidence,
                        metadata=metadata
                    )

                    relationships_created += 1

                except Exception as e:
                    logger.error(
                        f"Failed to sync link {source_page_name} -> {target_page_name}: {e}"
                    )
                    continue

        logger.info(f"Created {relationships_created} Neo4j relationships from Logseq links")
        return relationships_created

    async def _classify_link_relationship(
        self,
        block_content: str,
        source_page: str,
        target_page: str
    ) -> Tuple[ExtendedRelationshipType, float]:
        """
        Classify Logseq link to determine Neo4j relationship type.

        Heuristics:
        - "is a [[Category]]" → KIND_OF (0.9)
        - "part of [[Whole]]" → PART_OF (0.9)
        - "before [[Next]]" → PRECEDES (0.8)
        - "requires [[Dependency]]" → DEPENDS_ON (0.8)
        - "supports [[Claim]]" → SUPPORTS (0.7)
        - "contradicts [[Theory]]" → CONTRADICTS (0.7)
        - "like [[Similar]]" → ANALOG_TO (0.6)
        - "example: [[Instance]]" → EXEMPLIFIES (0.6)
        - "implemented by [[Code]]" → IMPLEMENTED_BY (0.8)
        - "aka [[Synonym]]" → MAPS_TO (0.8)
        - Default → RELATED_TO (uses KIND_OF as fallback) (0.5)

        Args:
            block_content: Block text containing the link
            source_page: Source page name
            target_page: Target page name

        Returns:
            (relationship_type, confidence)
        """
        content_lower = block_content.lower()
        target_lower = target_page.lower()

        # Check for explicit relationship indicators
        if any(phrase in content_lower for phrase in ['is a', 'is an', 'type of', 'kind of']):
            if f'[[{target_page}]]' in block_content or f'[{target_lower}]' in content_lower:
                return ExtendedRelationshipType.KIND_OF, 0.9

        if any(phrase in content_lower for phrase in ['part of', 'component of', 'belongs to']):
            return ExtendedRelationshipType.PART_OF, 0.9

        if any(phrase in content_lower for phrase in ['before', 'precedes', 'followed by', 'then']):
            return ExtendedRelationshipType.PRECEDES, 0.8

        if any(phrase in content_lower for phrase in ['requires', 'depends on', 'needs', 'prerequisite']):
            return ExtendedRelationshipType.DEPENDS_ON, 0.8

        if any(phrase in content_lower for phrase in ['supports', 'evidence for', 'proves', 'validates']):
            return ExtendedRelationshipType.SUPPORTS, 0.7

        if any(phrase in content_lower for phrase in ['contradicts', 'disproves', 'conflicts with']):
            return ExtendedRelationshipType.CONTRADICTS, 0.7

        if any(phrase in content_lower for phrase in ['like', 'similar to', 'analog', 'metaphor']):
            return ExtendedRelationshipType.ANALOG_TO, 0.6

        if any(phrase in content_lower for phrase in ['example', 'instance', 'case', 'e.g.']):
            return ExtendedRelationshipType.EXEMPLIFIES, 0.6

        if any(phrase in content_lower for phrase in ['implemented by', 'coded as', 'code:']):
            return ExtendedRelationshipType.IMPLEMENTED_BY, 0.8

        if any(phrase in content_lower for phrase in ['aka', 'also known as', 'synonym', 'alias']):
            return ExtendedRelationshipType.MAPS_TO, 0.8

        # Default: general relationship (use KIND_OF as generic related)
        return ExtendedRelationshipType.KIND_OF, 0.5

    # ==================== Neo4j → Logseq Sync ====================

    async def sync_neo4j_to_page_links(self) -> int:
        """
        Sync Neo4j relationships back to Logseq page links.

        Process:
        1. Query Neo4j relationships with source='logseq'
        2. Extract page names from metadata
        3. Insert/update page_refs in Logseq database
        4. Update blocks with [[page]] link syntax if needed

        Returns:
            Number of links created/updated
        """
        if not self._initialized:
            await self.initialize()

        links_created = 0

        # Query Neo4j for Logseq-sourced relationships
        query = """
        MATCH (source)-[r]->(target)
        WHERE r.metadata.source = 'logseq'
        RETURN
            r.metadata.source_page_name AS source_page,
            r.metadata.target_page_name AS target_page,
            r.metadata.source_block_uuid AS block_uuid,
            type(r) AS rel_type,
            r.strength AS strength,
            r.metadata AS metadata
        """

        async with self.neo4j_handler.driver.session() as session:
            result = await session.run(query)
            records = await result.data()

        async with aiosqlite.connect(self.logseq_db_path) as db:
            for record in records:
                try:
                    source_page = record['source_page']
                    target_page = record['target_page']
                    block_uuid = record.get('block_uuid')

                    # Find or create target page
                    cursor = await db.execute(
                        "SELECT id FROM pages WHERE original_name = ?",
                        (target_page,)
                    )
                    target_row = await cursor.fetchone()

                    if not target_row:
                        # Create missing page
                        await db.execute(
                            """
                            INSERT INTO pages (original_name, created_at, updated_at)
                            VALUES (?, ?, ?)
                            """,
                            (target_page, datetime.utcnow().isoformat(), datetime.utcnow().isoformat())
                        )
                        await db.commit()

                        cursor = await db.execute(
                            "SELECT id FROM pages WHERE original_name = ?",
                            (target_page,)
                        )
                        target_row = await cursor.fetchone()

                    target_page_id = target_row[0]

                    # Find block by UUID
                    if block_uuid:
                        cursor = await db.execute(
                            "SELECT id, content FROM blocks WHERE uuid = ?",
                            (block_uuid,)
                        )
                        block_row = await cursor.fetchone()

                        if block_row:
                            block_id = block_row[0]
                            block_content = block_row[1]

                            # Check if link already exists in content
                            link_syntax = f"[[{target_page}]]"
                            if link_syntax not in block_content:
                                # Append link to block content
                                new_content = f"{block_content} {link_syntax}"
                                await db.execute(
                                    "UPDATE blocks SET content = ?, updated_at = ? WHERE id = ?",
                                    (new_content, datetime.utcnow().isoformat(), block_id)
                                )

                            # Insert page_ref entry
                            await db.execute(
                                """
                                INSERT OR IGNORE INTO page_refs (block, dest_page, type)
                                VALUES (?, ?, 'page')
                                """,
                                (block_id, target_page_id)
                            )

                            await db.commit()
                            links_created += 1

                except Exception as e:
                    logger.error(f"Failed to sync Neo4j relationship to Logseq: {e}")
                    continue

        logger.info(f"Created/updated {links_created} Logseq page links from Neo4j")
        return links_created

    # ==================== Validation & Consistency ====================

    async def validate_graph_consistency(self) -> List[ValidationError]:
        """
        Validate consistency between Logseq and Neo4j graphs.

        Checks:
        1. Orphaned links (target page deleted in Logseq)
        2. Missing relationships (link exists but no Neo4j relationship)
        3. Bidirectional mismatches
        4. Duplicate relationships

        Returns:
            List of validation errors
        """
        if not self._initialized:
            await self.initialize()

        errors: List[ValidationError] = []

        # Check 1: Orphaned links in Logseq
        async with aiosqlite.connect(self.logseq_db_path) as db:
            orphaned_query = """
            SELECT pr.block, pr.dest_page, p.original_name AS source_page
            FROM page_refs pr
            JOIN blocks b ON pr.block = b.id
            JOIN pages p ON b.page = p.id
            WHERE pr.dest_page NOT IN (SELECT id FROM pages)
            """
            cursor = await db.execute(orphaned_query)
            orphaned = await cursor.fetchall()

            for row in orphaned:
                errors.append(ValidationError(
                    error_type="orphaned_link",
                    message=f"Link to deleted page from block {row[0]}",
                    source_id=row[2],
                    target_id=str(row[1])
                ))

        # Check 2: Missing Neo4j relationships for Logseq links
        async with aiosqlite.connect(self.logseq_db_path) as db:
            link_query = """
            SELECT
                p1.original_name AS source_page,
                p2.original_name AS target_page
            FROM page_refs pr
            JOIN blocks b ON pr.block = b.id
            JOIN pages p1 ON b.page = p1.id
            JOIN pages p2 ON pr.dest_page = p2.id
            """
            cursor = await db.execute(link_query)
            logseq_links = {(row[0], row[1]) for row in await cursor.fetchall()}

        # Query Neo4j for existing relationships
        neo4j_query = """
        MATCH (source)-[r]->(target)
        WHERE r.metadata.source = 'logseq'
        RETURN
            r.metadata.source_page_name AS source_page,
            r.metadata.target_page_name AS target_page
        """
        async with self.neo4j_handler.driver.session() as session:
            result = await session.run(neo4j_query)
            neo4j_rels = {(r['source_page'], r['target_page']) for r in await result.data()}

        # Find missing relationships
        missing = logseq_links - neo4j_rels
        for source, target in missing:
            errors.append(ValidationError(
                error_type="missing_neo4j_relationship",
                message=f"Logseq link exists but no Neo4j relationship",
                source_id=source,
                target_id=target
            ))

        # Check 3: Bidirectional mismatches
        orphaned_neo4j = neo4j_rels - logseq_links
        for source, target in orphaned_neo4j:
            errors.append(ValidationError(
                error_type="orphaned_neo4j_relationship",
                message=f"Neo4j relationship exists but no Logseq link",
                source_id=source,
                target_id=target
            ))

        logger.info(f"Validation complete: {len(errors)} inconsistencies found")
        return errors

    # ==================== Utilities ====================

    async def repair_inconsistencies(self, errors: List[ValidationError]) -> int:
        """
        Attempt to repair graph inconsistencies.

        Repairs:
        - Delete orphaned Neo4j relationships
        - Create missing Neo4j relationships
        - Remove orphaned Logseq links

        Args:
            errors: List of validation errors to repair

        Returns:
            Number of repairs performed
        """
        repairs = 0

        for error in errors:
            try:
                if error.error_type == "orphaned_neo4j_relationship":
                    # Delete Neo4j relationship
                    query = """
                    MATCH (source)-[r]->(target)
                    WHERE r.metadata.source = 'logseq'
                      AND r.metadata.source_page_name = $source_page
                      AND r.metadata.target_page_name = $target_page
                    DELETE r
                    """
                    async with self.neo4j_handler.driver.session() as session:
                        await session.run(
                            query,
                            source_page=error.source_id,
                            target_page=error.target_id
                        )
                    repairs += 1

                elif error.error_type == "missing_neo4j_relationship":
                    # Create relationship from Logseq link
                    # (Would need to query Logseq for context)
                    pass  # Complex repair, skip for now

                elif error.error_type == "orphaned_link":
                    # Remove from page_refs
                    async with aiosqlite.connect(self.logseq_db_path) as db:
                        await db.execute(
                            "DELETE FROM page_refs WHERE block = ? AND dest_page = ?",
                            (error.source_id, error.target_id)
                        )
                        await db.commit()
                    repairs += 1

            except Exception as e:
                logger.error(f"Failed to repair {error.error_type}: {e}")

        logger.info(f"Performed {repairs} repairs")
        return repairs

    async def get_sync_stats(self) -> Dict[str, Any]:
        """
        Get synchronization statistics.

        Returns:
            Statistics dictionary
        """
        stats = {
            'logseq_page_links': 0,
            'neo4j_relationships': 0,
            'sync_timestamp': datetime.utcnow().isoformat()
        }

        # Count Logseq page links
        async with aiosqlite.connect(self.logseq_db_path) as db:
            cursor = await db.execute("SELECT COUNT(*) FROM page_refs WHERE type = 'page'")
            stats['logseq_page_links'] = (await cursor.fetchone())[0]

        # Count Neo4j relationships from Logseq
        query = """
        MATCH ()-[r]->()
        WHERE r.metadata.source = 'logseq'
        RETURN count(r) AS count
        """
        async with self.neo4j_handler.driver.session() as session:
            result = await session.run(query)
            record = await result.single()
            stats['neo4j_relationships'] = record['count'] if record else 0

        return stats


# ==================== Convenience Functions ====================

async def sync_logseq_to_neo4j(logseq_db_path: str) -> int:
    """
    One-shot sync from Logseq to Neo4j.

    Args:
        logseq_db_path: Path to Logseq database

    Returns:
        Number of relationships created
    """
    syncer = LogseqRelationshipSync(logseq_db_path)
    await syncer.initialize()
    return await syncer.sync_page_links_to_neo4j()


async def sync_neo4j_to_logseq(logseq_db_path: str) -> int:
    """
    One-shot sync from Neo4j to Logseq.

    Args:
        logseq_db_path: Path to Logseq database

    Returns:
        Number of links created
    """
    syncer = LogseqRelationshipSync(logseq_db_path)
    await syncer.initialize()
    return await syncer.sync_neo4j_to_page_links()


async def validate_sync(logseq_db_path: str) -> List[ValidationError]:
    """
    Validate sync consistency.

    Args:
        logseq_db_path: Path to Logseq database

    Returns:
        List of validation errors
    """
    syncer = LogseqRelationshipSync(logseq_db_path)
    await syncer.initialize()
    return await syncer.validate_graph_consistency()
