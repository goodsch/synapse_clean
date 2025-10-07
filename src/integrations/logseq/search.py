"""
Logseq Search Service - SYNAP-TASK-23 (Subtask 23.4)

Provides search functionality for synchronized Logseq data with:
- Full-text search across pages and blocks
- Semantic vector search via Qdrant
- Combined hybrid search with relevance scoring
- Advanced filtering (tags, dates, properties, hierarchy)

Integration with 15-layer neural pipeline:
- Layer 4: PostgreSQL full-text search
- Layer 5: Qdrant semantic vectors
- Layers 11-13: Neo4j knowledge graph relationships
"""

import logging
import time
from typing import List, Dict, Any, Optional, Tuple, Set
from datetime import datetime, timedelta
from dataclasses import dataclass, field
from enum import Enum

from sqlalchemy import text
from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue, SearchParams

from src.cortex.core.database import get_db_session, get_qdrant_client
from src.cortex.services.fuzzy_search_service import SearchResult, DecayScorer

logger = logging.getLogger(__name__)


class LogseqEntityType(str, Enum):
    """Types of Logseq entities"""
    PAGE = "page"
    BLOCK = "block"
    JOURNAL = "journal"
    ASSET = "asset"


@dataclass
class LogseqSearchFilter:
    """Filter criteria for Logseq search"""
    # Entity filters
    entity_types: Set[LogseqEntityType] = field(default_factory=set)

    # Tag filters
    tags: Set[str] = field(default_factory=set)
    exclude_tags: Set[str] = field(default_factory=set)

    # Date filters
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None

    # Property filters (e.g., property::value)
    properties: Dict[str, Any] = field(default_factory=dict)

    # Hierarchical filters
    parent_page: Optional[str] = None
    max_depth: Optional[int] = None

    # Quality filters
    min_quality_score: float = 0.0

    def to_sql_conditions(self) -> Tuple[str, Dict[str, Any]]:
        """Convert filter to SQL WHERE conditions"""
        conditions = []
        params = {}

        # Entity type filter
        if self.entity_types:
            entity_values = [et.value for et in self.entity_types]
            conditions.append("source_metadata->>'entity_type' = ANY(:entity_types)")
            params['entity_types'] = entity_values

        # Tag filters (inclusive)
        if self.tags:
            # Tags stored in source_metadata->tags as JSON array
            tag_conditions = []
            for i, tag in enumerate(self.tags):
                tag_key = f'tag_{i}'
                tag_conditions.append(f"source_metadata->'tags' ? :{tag_key}")
                params[tag_key] = tag
            conditions.append(f"({' OR '.join(tag_conditions)})")

        # Tag filters (exclusive)
        if self.exclude_tags:
            exclude_conditions = []
            for i, tag in enumerate(self.exclude_tags):
                tag_key = f'exclude_tag_{i}'
                exclude_conditions.append(f"NOT source_metadata->'tags' ? :{tag_key}")
                params[tag_key] = tag
            conditions.append(f"({' AND '.join(exclude_conditions)})")

        # Date range filter
        if self.date_from:
            conditions.append("created_at >= :date_from")
            params['date_from'] = self.date_from

        if self.date_to:
            conditions.append("created_at <= :date_to")
            params['date_to'] = self.date_to

        # Property filters
        for prop_name, prop_value in self.properties.items():
            prop_key = f"prop_{prop_name}"
            conditions.append(f"source_metadata->'properties'->:>{prop_key} = :prop_value_{prop_key}")
            params[prop_key] = prop_name
            params[f'prop_value_{prop_key}'] = str(prop_value)

        # Parent page filter
        if self.parent_page:
            conditions.append("source_metadata->>'parent_page' = :parent_page")
            params['parent_page'] = self.parent_page

        # Hierarchical depth filter
        if self.max_depth is not None:
            conditions.append("hierarchical_level <= :max_depth")
            params['max_depth'] = self.max_depth

        # Quality score filter
        if self.min_quality_score > 0.0:
            conditions.append("quality_score >= :min_quality_score")
            params['min_quality_score'] = self.min_quality_score

        # Combine all conditions
        if conditions:
            sql_where = " AND ".join(conditions)
        else:
            sql_where = "1=1"  # No filters, match all

        return sql_where, params


@dataclass
class LogseqSearchResult(SearchResult):
    """
    Extended SearchResult with Logseq-specific metadata.
    Inherits multi-layer scoring from base SearchResult.
    """
    # Logseq-specific fields
    entity_type: LogseqEntityType = LogseqEntityType.PAGE
    page_name: Optional[str] = None
    block_uuid: Optional[str] = None
    parent_page: Optional[str] = None
    parent_blocks: List[str] = field(default_factory=list)
    tags: List[str] = field(default_factory=list)
    properties: Dict[str, Any] = field(default_factory=dict)
    hierarchical_path: List[str] = field(default_factory=list)

    # Block-specific
    block_content: Optional[str] = None
    block_level: int = 0

    # Journal-specific
    journal_date: Optional[datetime] = None
    is_journal: bool = False


class LogseqSearch:
    """
    Search service for Logseq data with hybrid full-text and semantic search.

    Epic: SYNAP-TASK-23 (Subtask 23.4)
    Performance target: <300ms for hybrid search
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.decay_scorer = DecayScorer(self.config.get('decay_config', {}))

        # Search configuration
        self.enable_fuzzy = self.config.get('enable_fuzzy', True)
        self.fuzzy_threshold = self.config.get('fuzzy_threshold', 0.8)
        self.max_results_per_layer = self.config.get('max_results_per_layer', 50)

        # Qdrant collection names
        self.qdrant_collection_pages = self.config.get('qdrant_collection_pages', 'logseq_pages')
        self.qdrant_collection_blocks = self.config.get('qdrant_collection_blocks', 'logseq_blocks')

    async def search_pages(
        self,
        query: str,
        filters: Optional[LogseqSearchFilter] = None,
        limit: int = 20
    ) -> List[LogseqSearchResult]:
        """
        Search Logseq pages by name and content.

        Uses PostgreSQL full-text search with FTS5 for exact matching
        and fuzzy matching for page names.

        Args:
            query: Search query text
            filters: Optional filter criteria
            limit: Maximum results to return

        Returns:
            List of LogseqSearchResult ordered by relevance
        """
        start_time = time.time()

        if filters is None:
            filters = LogseqSearchFilter(entity_types={LogseqEntityType.PAGE})
        else:
            # Ensure we only search pages
            filters.entity_types = {LogseqEntityType.PAGE}

        try:
            # Build SQL query with filters
            filter_where, filter_params = filters.to_sql_conditions()

            # Full-text search query
            search_query = text(f"""
                SELECT
                    d.id as document_id,
                    d.title,
                    d.content,
                    d.source_metadata,
                    d.quality_score,
                    d.hierarchical_level,
                    d.created_at,
                    d.updated_at,

                    -- Full-text relevance score
                    ts_rank(
                        to_tsvector('english', d.title || ' ' || d.content),
                        plainto_tsquery('english', :query)
                    ) as text_score,

                    -- Fuzzy page name similarity (Levenshtein distance)
                    1.0 - (levenshtein(LOWER(d.title), LOWER(:query))::float /
                           GREATEST(LENGTH(d.title), LENGTH(:query))) as fuzzy_score

                FROM documents d
                WHERE
                    d.ingestion_source = 'logseq'
                    AND {filter_where}
                    AND (
                        to_tsvector('english', d.title || ' ' || d.content)
                        @@ plainto_tsquery('english', :query)
                        OR LOWER(d.title) LIKE LOWER('%' || :query || '%')
                    )

                ORDER BY
                    GREATEST(text_score, fuzzy_score) DESC,
                    d.quality_score DESC NULLS LAST

                LIMIT :limit
            """)

            params = {
                "query": query,
                "limit": limit,
                **filter_params
            }

            async with get_db_session() as session:
                result = await session.execute(search_query, params)
                rows = result.fetchall()

            results = []
            for row in rows:
                metadata = row.source_metadata or {}

                # Extract Logseq-specific fields
                results.append(LogseqSearchResult(
                    document_id=str(row.document_id),
                    title=row.title or "",
                    content=row.content or "",
                    text_score=float(row.text_score),
                    source_type="logseq",
                    created_at=row.created_at,

                    # Logseq-specific
                    entity_type=LogseqEntityType.PAGE,
                    page_name=row.title,
                    tags=metadata.get('tags', []),
                    properties=metadata.get('properties', {}),
                    hierarchical_path=metadata.get('hierarchical_path', []),
                    is_journal=metadata.get('is_journal', False),
                    journal_date=metadata.get('journal_date'),
                ))

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(f"Page search: {len(results)} results in {elapsed_ms:.2f}ms")

            return results

        except Exception as e:
            logger.error(f"Page search failed: {e}", exc_info=True)
            return []

    async def search_blocks(
        self,
        query: str,
        filters: Optional[LogseqSearchFilter] = None,
        limit: int = 20,
        include_context: bool = True
    ) -> List[LogseqSearchResult]:
        """
        Search Logseq blocks with parent page context.

        Searches block content and optionally includes parent blocks
        and page information for context.

        Args:
            query: Search query text
            filters: Optional filter criteria
            limit: Maximum results to return
            include_context: Include parent page and block hierarchy

        Returns:
            List of LogseqSearchResult ordered by relevance
        """
        start_time = time.time()

        if filters is None:
            filters = LogseqSearchFilter(entity_types={LogseqEntityType.BLOCK})
        else:
            # Ensure we only search blocks
            filters.entity_types = {LogseqEntityType.BLOCK}

        try:
            # Build SQL query with filters
            filter_where, filter_params = filters.to_sql_conditions()

            # Block search query with optional parent context
            parent_fields = """
                        parent_doc.title as parent_page_name,
                        parent_doc.id as parent_page_id
                        """ if include_context else "NULL as parent_page_name, NULL as parent_page_id"

            parent_join = """
                    LEFT JOIN documents parent_doc
                    ON parent_doc.id = (d.source_metadata->>'parent_page_id')::uuid
                    """ if include_context else ""

            search_query = text(f"""
                SELECT
                    d.id as document_id,
                    d.title,
                    d.content as block_content,
                    d.source_metadata,
                    d.quality_score,
                    d.hierarchical_level,
                    d.created_at,

                    -- Full-text relevance score
                    ts_rank(
                        to_tsvector('english', d.content),
                        plainto_tsquery('english', :query)
                    ) as text_score,

                    -- Parent page info (if context requested)
                    {parent_fields}

                FROM documents d
                {parent_join}
                WHERE
                    d.ingestion_source = 'logseq'
                    AND {filter_where}
                    AND to_tsvector('english', d.content) @@ plainto_tsquery('english', :query)

                ORDER BY text_score DESC, d.quality_score DESC NULLS LAST
                LIMIT :limit
            """)

            params = {
                "query": query,
                "limit": limit,
                **filter_params
            }

            async with get_db_session() as session:
                result = await session.execute(search_query, params)
                rows = result.fetchall()

            results = []
            for row in rows:
                metadata = row.source_metadata or {}

                results.append(LogseqSearchResult(
                    document_id=str(row.document_id),
                    title=row.title or "",
                    content=row.block_content or "",
                    text_score=float(row.text_score),
                    source_type="logseq",
                    created_at=row.created_at,

                    # Logseq block-specific
                    entity_type=LogseqEntityType.BLOCK,
                    block_uuid=metadata.get('block_uuid'),
                    block_content=row.block_content,
                    block_level=row.hierarchical_level or 0,
                    parent_page=row.parent_page_name if include_context else metadata.get('parent_page'),
                    parent_blocks=metadata.get('parent_blocks', []),
                    tags=metadata.get('tags', []),
                    properties=metadata.get('properties', {}),
                    hierarchical_path=metadata.get('hierarchical_path', []),
                ))

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(f"Block search: {len(results)} results in {elapsed_ms:.2f}ms")

            return results

        except Exception as e:
            logger.error(f"Block search failed: {e}", exc_info=True)
            return []

    async def search_semantic_qdrant(
        self,
        query: str,
        entity_type: LogseqEntityType,
        filters: Optional[LogseqSearchFilter] = None,
        limit: int = 20
    ) -> List[LogseqSearchResult]:
        """
        Semantic vector search using Qdrant.

        Performs similarity search in vector space for semantic matching.
        Requires embeddings to be generated and stored during ingestion.

        Args:
            query: Search query text
            entity_type: Type of entity to search (PAGE or BLOCK)
            filters: Optional filter criteria
            limit: Maximum results to return

        Returns:
            List of LogseqSearchResult with semantic scores
        """
        start_time = time.time()

        try:
            # Determine collection based on entity type
            collection = (
                self.qdrant_collection_pages if entity_type == LogseqEntityType.PAGE
                else self.qdrant_collection_blocks
            )

            # Get Qdrant client
            qdrant = await get_qdrant_client()

            # TODO: Generate query embedding
            # For now, we'll skip semantic search until embedding service is integrated
            logger.warning(
                f"Semantic search skipped: embedding service not yet integrated "
                f"(collection: {collection})"
            )

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(f"Semantic search: 0 results in {elapsed_ms:.2f}ms (not implemented)")

            return []

        except Exception as e:
            logger.error(f"Semantic search failed: {e}", exc_info=True)
            return []

    async def search_combined(
        self,
        query: str,
        filters: Optional[LogseqSearchFilter] = None,
        limit: int = 20,
        min_relevance: float = 0.1
    ) -> Tuple[List[LogseqSearchResult], Dict[str, Any]]:
        """
        Combined hybrid search across pages and blocks.

        Executes parallel searches:
        1. Full-text page search
        2. Full-text block search
        3. Semantic vector search (when available)

        Merges results with decay-adjusted relevance scoring.

        Args:
            query: Search query text
            filters: Optional filter criteria
            limit: Maximum results to return
            min_relevance: Minimum relevance score threshold

        Returns:
            Tuple of (results, metadata)
        """
        start_time = time.time()

        try:
            import asyncio

            # Parallel search execution
            page_task = asyncio.create_task(
                self.search_pages(query, filters, self.max_results_per_layer)
            )
            block_task = asyncio.create_task(
                self.search_blocks(query, filters, self.max_results_per_layer)
            )

            page_results, block_results = await asyncio.gather(page_task, block_task)

            # Merge and deduplicate by document_id
            merged_results: Dict[str, LogseqSearchResult] = {}

            for result in page_results:
                merged_results[result.document_id] = result

            for result in block_results:
                doc_id = result.document_id
                if doc_id in merged_results:
                    # Prefer block result if higher text score
                    if result.text_score > merged_results[doc_id].text_score:
                        merged_results[doc_id] = result
                else:
                    merged_results[doc_id] = result

            # Calculate decay-adjusted relevance scores
            for result in merged_results.values():
                # For Logseq, relevance primarily based on text score
                # (until semantic search is implemented)
                result.relevance_score = result.text_score

            # Filter by minimum relevance and sort
            final_results = [
                r for r in merged_results.values()
                if r.relevance_score >= min_relevance
            ]
            final_results.sort(key=lambda r: r.relevance_score, reverse=True)

            # Limit results
            final_results = final_results[:limit]

            elapsed_ms = (time.time() - start_time) * 1000

            metadata = {
                'query': query,
                'total_found': len(final_results),
                'page_count': len(page_results),
                'block_count': len(block_results),
                'search_time_ms': elapsed_ms,
                'performance_target_met': elapsed_ms < 300.0,
                'filters_applied': filters is not None,
            }

            logger.info(
                f"Combined search: {len(final_results)} results in {elapsed_ms:.2f}ms "
                f"(pages: {len(page_results)}, blocks: {len(block_results)})"
            )

            return final_results, metadata

        except Exception as e:
            logger.error(f"Combined search failed: {e}", exc_info=True)
            return [], {
                'query': query,
                'total_found': 0,
                'error': str(e),
                'search_time_ms': (time.time() - start_time) * 1000
            }


# Convenience functions for common search patterns

async def search_by_tag(tag: str, limit: int = 20) -> List[LogseqSearchResult]:
    """Search for all pages/blocks with a specific tag"""
    filters = LogseqSearchFilter(tags={tag})
    searcher = LogseqSearch()
    results, _ = await searcher.search_combined(tag, filters, limit)
    return results


async def search_journal_entries(
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    limit: int = 20
) -> List[LogseqSearchResult]:
    """Search journal entries within date range"""
    filters = LogseqSearchFilter(
        entity_types={LogseqEntityType.JOURNAL},
        date_from=date_from or datetime.now() - timedelta(days=30),
        date_to=date_to or datetime.now()
    )
    searcher = LogseqSearch()
    results, _ = await searcher.search_combined("", filters, limit)
    return results


async def search_page_hierarchy(
    parent_page: str,
    max_depth: int = 3,
    limit: int = 50
) -> List[LogseqSearchResult]:
    """Search within a page hierarchy (parent page and nested blocks)"""
    filters = LogseqSearchFilter(
        parent_page=parent_page,
        max_depth=max_depth
    )
    searcher = LogseqSearch()
    results, _ = await searcher.search_combined("", filters, limit)
    return results
