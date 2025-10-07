"""
Karakeep Knowledge Graph Integration
Integrates Karakeep bookmarks with Neo4j knowledge graph using 11 relationship types.

Creates relationships between bookmarks based on:
- Topic hierarchies (kind_of)
- Collection membership (part_of)
- Reading sequences (precedes)
- Content dependencies (depends_on)
- Evidence relationships (supports/contradicts)
- Similarity (analog_to/exemplifies)
- Tag mappings (maps_to/co_occurs_with)
"""

import logging
from typing import Dict, Any, List, Optional, Set, Tuple
from uuid import UUID
from datetime import datetime
from collections import defaultdict, Counter

from src.cortex.core.database import get_neo4j_driver
from src.cortex.services.neo4j_handlers.relationship_handler import (
    Neo4jRelationshipHandler,
    ExtendedRelationshipType,
    get_relationship_handler,
)

logger = logging.getLogger(__name__)


class KarakeepKnowledgeGraphService:
    """
    Service for integrating Karakeep bookmarks into Neo4j knowledge graph.

    Creates 11 types of relationships:
    1. kind_of - Topic/category hierarchies
    2. part_of - Bookmark collections/lists
    3. precedes - Reading/creation sequences
    4. depends_on - Referenced bookmarks
    5. supports - Supporting evidence
    6. contradicts - Conflicting content
    7. analog_to - Similar content
    8. exemplifies - Examples of concepts
    9. implemented_by - Code examples
    10. maps_to - Tag synonyms
    11. co_occurs_with - Tag co-occurrence
    """

    def __init__(self):
        self.neo4j_driver = None
        self.relationship_handler: Optional[Neo4jRelationshipHandler] = None

    async def initialize(self):
        """Initialize Neo4j connections"""
        self.neo4j_driver = get_neo4j_driver()
        self.relationship_handler = await get_relationship_handler()
        logger.info("KarakeepKnowledgeGraphService initialized")

    # ==================== Node Creation ====================

    async def create_bookmark_node(
        self,
        bookmark_id: str,
        title: str,
        url: Optional[str] = None,
        summary: Optional[str] = None,
        tags: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Create or update a bookmark node in Neo4j.

        Args:
            bookmark_id: Unique bookmark identifier
            title: Bookmark title
            url: Bookmark URL
            summary: Bookmark summary/description
            tags: List of tag names
            metadata: Additional metadata

        Returns:
            Created/updated node properties
        """
        metadata = metadata or {}
        tags = tags or []

        query = """
        MERGE (b:Bookmark {id: $bookmark_id})
        ON CREATE SET
            b.title = $title,
            b.url = $url,
            b.summary = $summary,
            b.tags = $tags,
            b.created_at = datetime($created_at),
            b.updated_at = datetime($updated_at),
            b.metadata = $metadata
        ON MATCH SET
            b.title = $title,
            b.url = $url,
            b.summary = $summary,
            b.tags = $tags,
            b.updated_at = datetime($updated_at),
            b.metadata = $metadata
        RETURN b
        """

        async with self.neo4j_driver.session() as session:
            result = await session.run(
                query,
                bookmark_id=bookmark_id,
                title=title,
                url=url,
                summary=summary,
                tags=tags,
                created_at=metadata.get("created_at", datetime.utcnow().isoformat()),
                updated_at=datetime.utcnow().isoformat(),
                metadata=metadata
            )

            record = await result.single()
            if record:
                node = dict(record["b"])
                logger.info(f"Created/updated bookmark node: {bookmark_id} ({title})")
                return node

        return {}

    async def create_tag_node(self, tag_name: str) -> Dict[str, Any]:
        """
        Create or update a tag node in Neo4j.

        Args:
            tag_name: Tag name

        Returns:
            Created/updated tag node
        """
        query = """
        MERGE (t:Tag {name: $tag_name})
        ON CREATE SET
            t.created_at = datetime(),
            t.usage_count = 1
        ON MATCH SET
            t.usage_count = t.usage_count + 1
        RETURN t
        """

        async with self.neo4j_driver.session() as session:
            result = await session.run(query, tag_name=tag_name)
            record = await result.single()
            return dict(record["t"]) if record else {}

    async def create_category_node(
        self,
        category_name: str,
        parent_category: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Create or update a category node.

        Args:
            category_name: Category name
            parent_category: Parent category (for hierarchies)

        Returns:
            Created category node
        """
        query = """
        MERGE (c:Category {name: $category_name})
        ON CREATE SET
            c.created_at = datetime(),
            c.parent_category = $parent_category
        RETURN c
        """

        async with self.neo4j_driver.session() as session:
            result = await session.run(
                query,
                category_name=category_name,
                parent_category=parent_category
            )
            record = await result.single()
            return dict(record["c"]) if record else {}

    # ==================== Relationship Type 1: kind_of (Hierarchical) ====================

    async def create_topic_hierarchy(
        self,
        bookmark_id: str,
        tags: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create kind_of relationships for topic hierarchies.

        Example: "python-tutorial" kind_of "programming"

        Args:
            bookmark_id: Bookmark ID
            tags: List of tags (hierarchical order: specific -> general)

        Returns:
            List of created relationships
        """
        relationships = []

        # Create category hierarchy from tags
        for i in range(len(tags) - 1):
            specific_tag = tags[i]
            general_tag = tags[i + 1]

            # Create category nodes
            await self.create_category_node(specific_tag)
            await self.create_category_node(general_tag)

            # Create kind_of relationship
            rel = await self.relationship_handler.create_kind_of(
                specific_id=specific_tag,
                general_id=general_tag,
                confidence=0.9
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} topic hierarchy relationships for {bookmark_id}")
        return relationships

    # ==================== Relationship Type 2: part_of (Compositional) ====================

    async def create_collection_membership(
        self,
        bookmark_id: str,
        collection_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create part_of relationships for bookmark collections.

        Example: Bookmark part_of "Reading List"

        Args:
            bookmark_id: Bookmark ID
            collection_ids: List of collection/list IDs

        Returns:
            List of created relationships
        """
        relationships = []

        for collection_id in collection_ids:
            # Create collection node
            await self._create_collection_node(collection_id)

            # Create part_of relationship
            rel = await self.relationship_handler.create_part_of(
                part_id=bookmark_id,
                whole_id=collection_id,
                confidence=0.95
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} collection memberships for {bookmark_id}")
        return relationships

    async def _create_collection_node(self, collection_id: str) -> Dict[str, Any]:
        """Create a collection/list node"""
        query = """
        MERGE (c:Collection {id: $collection_id})
        ON CREATE SET c.created_at = datetime()
        RETURN c
        """

        async with self.neo4j_driver.session() as session:
            result = await session.run(query, collection_id=collection_id)
            record = await result.single()
            return dict(record["c"]) if record else {}

    # ==================== Relationship Type 3: precedes (Sequential) ====================

    async def create_reading_sequence(
        self,
        bookmark_sequence: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create precedes relationships for reading sequences.

        Example: "Intro to Python" precedes "Advanced Python"

        Args:
            bookmark_sequence: Ordered list of bookmark IDs

        Returns:
            List of created relationships
        """
        relationships = []

        for i in range(len(bookmark_sequence) - 1):
            earlier_id = bookmark_sequence[i]
            later_id = bookmark_sequence[i + 1]

            rel = await self.relationship_handler.create_precedes(
                earlier_id=earlier_id,
                later_id=later_id,
                confidence=0.8
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} reading sequence relationships")
        return relationships

    # ==================== Relationship Type 4: depends_on (Dependency) ====================

    async def create_content_dependencies(
        self,
        bookmark_id: str,
        referenced_bookmark_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create depends_on relationships for content dependencies.

        Example: Advanced tutorial depends_on Basic tutorial

        Args:
            bookmark_id: Bookmark ID
            referenced_bookmark_ids: List of prerequisite bookmark IDs

        Returns:
            List of created relationships
        """
        relationships = []

        for ref_id in referenced_bookmark_ids:
            rel = await self.relationship_handler.create_depends_on(
                dependent_id=bookmark_id,
                dependency_id=ref_id,
                confidence=0.85
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} dependency relationships for {bookmark_id}")
        return relationships

    # ==================== Relationship Type 5-6: supports/contradicts (Evidential) ====================

    async def create_evidence_relationships(
        self,
        bookmark_id: str,
        supporting_ids: Optional[List[str]] = None,
        contradicting_ids: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        """
        Create supports/contradicts relationships.

        Example: Research paper supports Hypothesis

        Args:
            bookmark_id: Bookmark ID
            supporting_ids: Bookmarks that support this one
            contradicting_ids: Bookmarks that contradict this one

        Returns:
            List of created relationships
        """
        relationships = []

        # Create supports relationships
        for support_id in (supporting_ids or []):
            rel = await self.relationship_handler.create_supports(
                evidence_id=support_id,
                claim_id=bookmark_id,
                confidence=0.75
            )
            relationships.append(rel)

        # Create contradicts relationships
        for contradict_id in (contradicting_ids or []):
            rel = await self.relationship_handler.create_contradicts(
                conflicting_id=contradict_id,
                original_id=bookmark_id,
                confidence=0.7
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} evidence relationships for {bookmark_id}")
        return relationships

    # ==================== Relationship Type 7-8: analog_to/exemplifies (Analogical) ====================

    async def create_similarity_relationships(
        self,
        bookmark_id: str,
        similar_bookmark_ids: List[str],
        similarity_scores: Optional[List[float]] = None
    ) -> List[Dict[str, Any]]:
        """
        Create analog_to relationships for similar content.

        Example: "Neural Networks" analog_to "Human Brain"

        Args:
            bookmark_id: Bookmark ID
            similar_bookmark_ids: Similar bookmark IDs
            similarity_scores: Similarity confidence scores

        Returns:
            List of created relationships
        """
        relationships = []
        similarity_scores = similarity_scores or [0.6] * len(similar_bookmark_ids)

        for similar_id, confidence in zip(similar_bookmark_ids, similarity_scores):
            rel = await self.relationship_handler.create_analog_to(
                source_id=bookmark_id,
                target_id=similar_id,
                confidence=confidence
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} similarity relationships for {bookmark_id}")
        return relationships

    async def create_example_relationships(
        self,
        concept_id: str,
        example_bookmark_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create exemplifies relationships for examples.

        Example: "Tesla Model 3 review" exemplifies "Electric Vehicle"

        Args:
            concept_id: Concept/category ID
            example_bookmark_ids: Example bookmark IDs

        Returns:
            List of created relationships
        """
        relationships = []

        for example_id in example_bookmark_ids:
            rel = await self.relationship_handler.create_exemplifies(
                example_id=example_id,
                concept_id=concept_id,
                confidence=0.7
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} example relationships for {concept_id}")
        return relationships

    # ==================== Relationship Type 9-10: implemented_by/maps_to (Implementation) ====================

    async def create_code_implementation_relationships(
        self,
        concept_bookmark_id: str,
        code_bookmark_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """
        Create implemented_by relationships for code examples.

        Example: "Sorting Algorithm Concept" implemented_by "Python QuickSort Example"

        Args:
            concept_bookmark_id: Concept bookmark ID
            code_bookmark_ids: Code example bookmark IDs

        Returns:
            List of created relationships
        """
        relationships = []

        for code_id in code_bookmark_ids:
            rel = await self.relationship_handler.create_implemented_by(
                concept_id=concept_bookmark_id,
                implementation_id=code_id,
                confidence=0.85
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} implementation relationships")
        return relationships

    async def create_tag_mappings(
        self,
        tag_pairs: List[Tuple[str, str]]
    ) -> List[Dict[str, Any]]:
        """
        Create maps_to relationships for tag synonyms.

        Example: "ML" maps_to "Machine Learning"

        Args:
            tag_pairs: List of (tag1, tag2) tuples

        Returns:
            List of created relationships
        """
        relationships = []

        for tag1, tag2 in tag_pairs:
            # Create tag nodes
            await self.create_tag_node(tag1)
            await self.create_tag_node(tag2)

            # Create maps_to relationship
            rel = await self.relationship_handler.create_maps_to(
                term_id=tag1,
                synonym_id=tag2,
                confidence=0.9
            )
            relationships.append(rel)

        logger.info(f"Created {len(relationships)} tag mapping relationships")
        return relationships

    # ==================== Relationship Type 11: co_occurs_with (Statistical) ====================

    async def create_tag_cooccurrence(
        self,
        bookmarks: List[Dict[str, Any]],
        min_cooccurrence: int = 2
    ) -> List[Dict[str, Any]]:
        """
        Create co_occurs_with relationships for frequently co-occurring tags.

        Example: "python" co_occurs_with "machine-learning" (appears together often)

        Args:
            bookmarks: List of bookmark data with tags
            min_cooccurrence: Minimum co-occurrence count to create relationship

        Returns:
            List of created relationships
        """
        # Count tag co-occurrences
        cooccurrence_counts = defaultdict(int)

        for bookmark in bookmarks:
            tags = bookmark.get("tags", [])
            tag_names = [t if isinstance(t, str) else t.get("name") for t in tags]

            # Create pairs of tags from same bookmark
            for i, tag1 in enumerate(tag_names):
                for tag2 in tag_names[i + 1:]:
                    # Sort to ensure consistent key
                    pair = tuple(sorted([tag1, tag2]))
                    cooccurrence_counts[pair] += 1

        # Create relationships for frequent co-occurrences
        relationships = []

        for (tag1, tag2), count in cooccurrence_counts.items():
            if count >= min_cooccurrence:
                # Create tag nodes
                await self.create_tag_node(tag1)
                await self.create_tag_node(tag2)

                # Calculate confidence based on frequency
                confidence = min(0.9, 0.4 + (count * 0.1))

                # Create co_occurs_with relationship
                rel = await self.relationship_handler.create_co_occurs_with(
                    concept1_id=tag1,
                    concept2_id=tag2,
                    occurrence_count=count,
                    confidence=confidence
                )
                relationships.append(rel)

        logger.info(f"Created {len(relationships)} tag co-occurrence relationships")
        return relationships

    # ==================== Batch Processing ====================

    async def process_bookmark_batch(
        self,
        bookmarks: List[Dict[str, Any]],
        create_all_relationships: bool = True
    ) -> Dict[str, Any]:
        """
        Process a batch of bookmarks and create comprehensive knowledge graph.

        Args:
            bookmarks: List of bookmark data dictionaries
            create_all_relationships: Create all relationship types

        Returns:
            Processing statistics
        """
        stats = {
            "bookmarks_processed": 0,
            "nodes_created": 0,
            "relationships_created": 0,
            "relationship_types": defaultdict(int),
            "errors": []
        }

        # Create bookmark nodes
        for bookmark in bookmarks:
            try:
                await self.create_bookmark_node(
                    bookmark_id=bookmark["id"],
                    title=bookmark.get("title", "Untitled"),
                    url=bookmark.get("url"),
                    summary=bookmark.get("summary"),
                    tags=[t if isinstance(t, str) else t.get("name")
                          for t in bookmark.get("tags", [])],
                    metadata=bookmark
                )
                stats["nodes_created"] += 1
                stats["bookmarks_processed"] += 1
            except Exception as e:
                logger.error(f"Failed to create bookmark node: {e}")
                stats["errors"].append({"bookmark_id": bookmark.get("id"), "error": str(e)})

        if not create_all_relationships:
            return stats

        # Create tag co-occurrence relationships
        try:
            cooccurrence_rels = await self.create_tag_cooccurrence(bookmarks)
            stats["relationships_created"] += len(cooccurrence_rels)
            stats["relationship_types"]["co_occurs_with"] = len(cooccurrence_rels)
        except Exception as e:
            logger.error(f"Failed to create tag co-occurrence: {e}")
            stats["errors"].append({"error": f"Tag co-occurrence: {str(e)}"})

        # Create topic hierarchies from tags
        for bookmark in bookmarks:
            try:
                tags = [t if isinstance(t, str) else t.get("name")
                       for t in bookmark.get("tags", [])]

                if len(tags) > 1:
                    hierarchy_rels = await self.create_topic_hierarchy(
                        bookmark["id"],
                        tags
                    )
                    stats["relationships_created"] += len(hierarchy_rels)
                    stats["relationship_types"]["kind_of"] += len(hierarchy_rels)
            except Exception as e:
                logger.error(f"Failed to create topic hierarchy: {e}")

        logger.info(f"Batch processing complete: {stats}")
        return stats


# Global service instance
_karakeep_kg_service: Optional[KarakeepKnowledgeGraphService] = None


async def get_karakeep_knowledge_graph_service() -> KarakeepKnowledgeGraphService:
    """Get or create KarakeepKnowledgeGraphService instance"""
    global _karakeep_kg_service

    if _karakeep_kg_service is None:
        _karakeep_kg_service = KarakeepKnowledgeGraphService()
        await _karakeep_kg_service.initialize()

    return _karakeep_kg_service
