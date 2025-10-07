"""
Knowledge Graph Service for Synapse Cortex

Manages Neo4j knowledge graph operations including node/relationship creation,
querying, and synchronization with PostgreSQL.
"""

import logging
from typing import List, Dict, Any, Optional, Tuple
from uuid import UUID
from datetime import datetime

from src.cortex.models.content import (
    Document,
    Chunk,
    Concept,
    ConceptCreate,
    ConceptUpdate,
    Relationship,
    RelationshipCreate,
    ConceptType,
    RelationshipType,
)
from src.cortex.core.database import get_neo4j_driver, get_db_session

logger = logging.getLogger(__name__)


class KnowledgeGraphService:
    """
    Service for managing knowledge graph operations in Neo4j.

    Handles:
    - Node creation (Document, Chunk, Concept)
    - Relationship creation (CONTAINS, MENTIONS, RELATED_TO, etc.)
    - Graph queries and traversal
    - Synchronization with PostgreSQL
    """

    def __init__(self):
        """Initialize knowledge graph service"""
        self.driver = None

    async def initialize(self):
        """Initialize Neo4j driver"""
        self.driver = get_neo4j_driver()

    # ==================== Node Creation ====================

    async def create_document_node(self, document: Document) -> Dict[str, Any]:
        """
        Create Document node in Neo4j.

        Args:
            document: Document model

        Returns:
            Created node properties
        """
        query = """
        CREATE (d:Document {
            id: $id,
            title: $title,
            source_type: $source_type,
            source_uri: $source_uri,
            created_at: datetime($created_at),
            updated_at: datetime($updated_at),
            processed: $processed,
            chunk_count: $chunk_count
        })
        RETURN d
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                id=str(document.id),
                title=document.title,
                source_type=document.source_type.value,
                source_uri=document.source_uri,
                created_at=document.created_at.isoformat(),
                updated_at=document.updated_at.isoformat(),
                processed=document.processed,
                chunk_count=document.chunk_count,
            )

            record = await result.single()
            node = record["d"]

            logger.info(f"Created Document node: {document.id}")
            return dict(node)

    async def create_chunk_node(
        self,
        chunk: Chunk,
        document_id: UUID,
    ) -> Dict[str, Any]:
        """
        Create Chunk node and link to Document.

        Args:
            chunk: Chunk model
            document_id: Parent document ID

        Returns:
            Created node properties
        """
        query = """
        MATCH (d:Document {id: $document_id})
        CREATE (c:Chunk {
            id: $id,
            chunk_index: $chunk_index,
            token_count: $token_count,
            start_char: $start_char,
            end_char: $end_char,
            created_at: datetime($created_at)
        })
        CREATE (d)-[:CONTAINS]->(c)
        RETURN c
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                document_id=str(document_id),
                id=str(chunk.id),
                chunk_index=chunk.chunk_index,
                token_count=chunk.token_count,
                start_char=chunk.start_char,
                end_char=chunk.end_char,
                created_at=chunk.created_at.isoformat(),
            )

            record = await result.single()
            node = record["c"]

            logger.info(f"Created Chunk node: {chunk.id} linked to Document: {document_id}")
            return dict(node)

    async def create_concept_node(self, concept: Concept) -> Dict[str, Any]:
        """
        Create or update Concept node.

        Args:
            concept: Concept model

        Returns:
            Created/updated node properties
        """
        query = """
        MERGE (c:Concept {label: $label})
        ON CREATE SET
            c.id = $id,
            c.concept_type = $concept_type,
            c.level = $level,
            c.confidence = $confidence,
            c.frequency = $frequency,
            c.created_at = datetime($created_at),
            c.updated_at = datetime($updated_at)
        ON MATCH SET
            c.frequency = c.frequency + $frequency,
            c.confidence = CASE
                WHEN $confidence > c.confidence THEN $confidence
                ELSE c.confidence
            END,
            c.updated_at = datetime($updated_at)
        RETURN c
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                id=str(concept.id),
                label=concept.label,
                concept_type=concept.concept_type.value,
                level=concept.level,
                confidence=concept.confidence,
                frequency=concept.frequency,
                created_at=concept.created_at.isoformat(),
                updated_at=concept.updated_at.isoformat(),
            )

            record = await result.single()
            node = record["c"]

            logger.info(f"Created/updated Concept node: {concept.label}")
            return dict(node)

    # ==================== Relationship Creation ====================

    async def create_relationship(
        self,
        source_id: UUID,
        target_id: UUID,
        relationship_type: RelationshipType,
        strength: float,
        confidence: float,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Create relationship between two nodes.

        Args:
            source_id: Source node ID
            target_id: Target node ID
            relationship_type: Type of relationship
            strength: Relationship strength (0-1)
            confidence: Confidence score (0-1)
            metadata: Additional metadata

        Returns:
            Created relationship properties
        """
        # Map relationship type to Cypher relationship name
        rel_type_map = {
            RelationshipType.CONTAINS: "CONTAINS",
            RelationshipType.MENTIONS: "MENTIONS",
            RelationshipType.RELATED_TO: "RELATED_TO",
            RelationshipType.DERIVES_FROM: "DERIVES_FROM",
            RelationshipType.CONTRADICTS: "CONTRADICTS",
            RelationshipType.SUPPORTS: "SUPPORTS",
            RelationshipType.CAUSES: "CAUSES",
            RelationshipType.PRECEDES: "PRECEDES",
            RelationshipType.PART_OF: "PART_OF",
            RelationshipType.INSTANCE_OF: "INSTANCE_OF",
            RelationshipType.SIMILAR_TO: "SIMILAR_TO",
        }

        rel_name = rel_type_map.get(relationship_type, "RELATED_TO")

        query = f"""
        MATCH (source {{id: $source_id}})
        MATCH (target {{id: $target_id}})
        CREATE (source)-[r:{rel_name} {{
            strength: $strength,
            confidence: $confidence,
            metadata: $metadata,
            created_at: datetime()
        }}]->(target)
        RETURN r
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                source_id=str(source_id),
                target_id=str(target_id),
                strength=strength,
                confidence=confidence,
                metadata=metadata or {},
            )

            record = await result.single()
            rel = record["r"]

            logger.info(f"Created {rel_name} relationship: {source_id} -> {target_id}")
            return dict(rel)

    async def link_chunk_to_concept(
        self,
        chunk_id: UUID,
        concept_label: str,
        confidence: float,
        positions: Optional[List[int]] = None,
    ):
        """
        Create MENTIONS relationship between Chunk and Concept.

        Args:
            chunk_id: Chunk ID
            concept_label: Concept label
            confidence: Mention confidence
            positions: Character positions of mentions in chunk
        """
        query = """
        MATCH (chunk:Chunk {id: $chunk_id})
        MATCH (concept:Concept {label: $concept_label})
        CREATE (chunk)-[:MENTIONS {
            confidence: $confidence,
            positions: $positions,
            created_at: datetime()
        }]->(concept)
        """

        async with self.driver.session() as session:
            await session.run(
                query,
                chunk_id=str(chunk_id),
                concept_label=concept_label,
                confidence=confidence,
                positions=positions or [],
            )

            logger.info(f"Linked Chunk {chunk_id} to Concept {concept_label}")

    # ==================== Graph Queries ====================

    async def search_concepts(
        self,
        query: str,
        concept_types: Optional[List[ConceptType]] = None,
        limit: int = 20,
    ) -> List[Dict[str, Any]]:
        """
        Search for concepts by label pattern.

        Args:
            query: Search query
            concept_types: Filter by concept types
            limit: Maximum results

        Returns:
            List of matching concepts
        """
        where_clause = "c.label CONTAINS $query"

        if concept_types:
            types_str = ", ".join([f"'{t.value}'" for t in concept_types])
            where_clause += f" AND c.concept_type IN [{types_str}]"

        cypher = f"""
        MATCH (c:Concept)
        WHERE {where_clause}
        RETURN c
        ORDER BY c.frequency DESC, c.confidence DESC
        LIMIT $limit
        """

        async with self.driver.session() as session:
            result = await session.run(
                cypher,
                query=query.lower(),
                limit=limit,
            )

            concepts = []
            async for record in result:
                concepts.append(dict(record["c"]))

            return concepts

    async def get_related_concepts(
        self,
        concept_label: str,
        max_depth: int = 2,
        min_confidence: float = 0.5,
    ) -> List[Dict[str, Any]]:
        """
        Find concepts related to a given concept.

        Args:
            concept_label: Starting concept label
            max_depth: Maximum traversal depth
            min_confidence: Minimum relationship confidence

        Returns:
            List of related concepts with relationship info
        """
        query = """
        MATCH path = (c:Concept {label: $label})-[r*1..$max_depth]-(related:Concept)
        WHERE ALL(rel IN relationships(path) WHERE rel.confidence >= $min_confidence)
        WITH related, relationships(path) as rels, length(path) as distance
        RETURN DISTINCT
            related.label as label,
            related.concept_type as concept_type,
            related.confidence as confidence,
            distance,
            [rel IN rels | type(rel)] as relationship_types,
            [rel IN rels | rel.strength] as strengths
        ORDER BY distance ASC, related.confidence DESC
        LIMIT 50
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                label=concept_label,
                max_depth=max_depth,
                min_confidence=min_confidence,
            )

            related = []
            async for record in result:
                related.append({
                    "label": record["label"],
                    "concept_type": record["concept_type"],
                    "confidence": record["confidence"],
                    "distance": record["distance"],
                    "relationship_types": record["relationship_types"],
                    "strengths": record["strengths"],
                })

            return related

    async def get_document_concepts(
        self,
        document_id: UUID,
        min_confidence: float = 0.5,
    ) -> List[Dict[str, Any]]:
        """
        Get all concepts mentioned in a document.

        Args:
            document_id: Document ID
            min_confidence: Minimum mention confidence

        Returns:
            List of concepts with mention statistics
        """
        query = """
        MATCH (d:Document {id: $document_id})-[:CONTAINS]->(chunk:Chunk)
        MATCH (chunk)-[m:MENTIONS]->(c:Concept)
        WHERE m.confidence >= $min_confidence
        WITH c, count(m) as mention_count, avg(m.confidence) as avg_confidence
        RETURN
            c.id as id,
            c.label as label,
            c.concept_type as concept_type,
            c.level as level,
            c.confidence as confidence,
            mention_count,
            avg_confidence
        ORDER BY mention_count DESC, avg_confidence DESC
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                document_id=str(document_id),
                min_confidence=min_confidence,
            )

            concepts = []
            async for record in result:
                concepts.append({
                    "id": record["id"],
                    "label": record["label"],
                    "concept_type": record["concept_type"],
                    "level": record["level"],
                    "confidence": record["confidence"],
                    "mention_count": record["mention_count"],
                    "avg_confidence": record["avg_confidence"],
                })

            return concepts

    async def find_concept_paths(
        self,
        start_label: str,
        end_label: str,
        max_depth: int = 4,
    ) -> List[Dict[str, Any]]:
        """
        Find shortest paths between two concepts.

        Args:
            start_label: Starting concept label
            end_label: Ending concept label
            max_depth: Maximum path length

        Returns:
            List of paths with nodes and relationships
        """
        query = """
        MATCH path = shortestPath(
            (start:Concept {label: $start_label})-[*1..$max_depth]-(end:Concept {label: $end_label})
        )
        WITH path, [node IN nodes(path) | node.label] as node_labels,
             [rel IN relationships(path) | {type: type(rel), strength: rel.strength}] as rels
        RETURN
            node_labels,
            rels,
            length(path) as path_length
        ORDER BY path_length ASC
        LIMIT 5
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                start_label=start_label,
                end_label=end_label,
                max_depth=max_depth,
            )

            paths = []
            async for record in result:
                paths.append({
                    "nodes": record["node_labels"],
                    "relationships": record["rels"],
                    "length": record["path_length"],
                })

            return paths

    # ==================== Graph Statistics ====================

    async def get_graph_statistics(self) -> Dict[str, Any]:
        """
        Get knowledge graph statistics.

        Returns:
            Dictionary with graph metrics
        """
        queries = {
            "documents": "MATCH (d:Document) RETURN count(d) as count",
            "chunks": "MATCH (c:Chunk) RETURN count(c) as count",
            "concepts": "MATCH (c:Concept) RETURN count(c) as count",
            "relationships": "MATCH ()-[r]->() RETURN count(r) as count",
            "concept_types": """
                MATCH (c:Concept)
                RETURN c.concept_type as type, count(c) as count
                ORDER BY count DESC
            """,
        }

        stats = {}

        async with self.driver.session() as session:
            # Get counts
            for key, query in queries.items():
                result = await session.run(query)

                if key == "concept_types":
                    stats[key] = {}
                    async for record in result:
                        stats[key][record["type"]] = record["count"]
                else:
                    record = await result.single()
                    stats[key] = record["count"]

            # Calculate graph density
            if stats["concepts"] > 1:
                max_possible = stats["concepts"] * (stats["concepts"] - 1)
                stats["density"] = stats["relationships"] / max_possible if max_possible > 0 else 0
            else:
                stats["density"] = 0

        return stats

    # ==================== PostgreSQL Sync ====================

    async def sync_concept_to_postgres(self, concept: Concept) -> Concept:
        """
        Sync concept from Neo4j to PostgreSQL.

        Args:
            concept: Concept to sync

        Returns:
            Synced Concept object
        """
        from sqlalchemy import text

        async with get_db_session() as session:
            # Upsert concept
            query = text("""
                INSERT INTO concepts (id, label, concept_type, level, confidence, frequency, metadata)
                VALUES (:id, :label, :concept_type, :level, :confidence, :frequency, CAST(:metadata AS jsonb))
                ON CONFLICT (label) DO UPDATE SET
                    frequency = concepts.frequency + EXCLUDED.frequency,
                    confidence = GREATEST(concepts.confidence, EXCLUDED.confidence),
                    updated_at = NOW()
                RETURNING id, label, concept_type, level, confidence, frequency, metadata, created_at, updated_at
            """)

            result = await session.execute(
                query,
                {
                    "id": concept.id,
                    "label": concept.label,
                    "concept_type": concept.concept_type.value,
                    "level": concept.level,
                    "confidence": concept.confidence,
                    "frequency": concept.frequency,
                    "metadata": concept.metadata,
                }
            )

            row = result.fetchone()
            await session.commit()

            return Concept.from_orm(row)

    async def sync_relationship_to_postgres(
        self,
        relationship: Relationship,
    ) -> Relationship:
        """
        Sync relationship from Neo4j to PostgreSQL.

        Args:
            relationship: Relationship to sync

        Returns:
            Synced Relationship object
        """
        from sqlalchemy import text

        async with get_db_session() as session:
            query = text("""
                INSERT INTO relationships (id, source_id, target_id, relationship_type, strength, confidence, metadata)
                VALUES (:id, :source_id, :target_id, :relationship_type, :strength, :confidence, CAST(:metadata AS jsonb))
                ON CONFLICT (source_id, target_id, relationship_type) DO UPDATE SET
                    strength = GREATEST(relationships.strength, EXCLUDED.strength),
                    confidence = GREATEST(relationships.confidence, EXCLUDED.confidence),
                    updated_at = NOW()
                RETURNING id, source_id, target_id, relationship_type, strength, confidence, metadata, created_at, updated_at
            """)

            result = await session.execute(
                query,
                {
                    "id": relationship.id,
                    "source_id": relationship.source_id,
                    "target_id": relationship.target_id,
                    "relationship_type": relationship.relationship_type.value,
                    "strength": relationship.strength,
                    "confidence": relationship.confidence,
                    "metadata": relationship.metadata,
                }
            )

            row = result.fetchone()
            await session.commit()

            return Relationship.from_orm(row)

    # ==================== Cleanup ====================

    async def delete_document_graph(self, document_id: UUID):
        """
        Delete document and all related chunks from graph.

        Args:
            document_id: Document ID to delete
        """
        query = """
        MATCH (d:Document {id: $document_id})
        OPTIONAL MATCH (d)-[:CONTAINS]->(c:Chunk)
        DETACH DELETE d, c
        """

        async with self.driver.session() as session:
            await session.run(query, document_id=str(document_id))

        logger.info(f"Deleted Document graph: {document_id}")