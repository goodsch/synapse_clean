"""
Knowledge Graph API Routes for Synapse Cortex

Provides endpoints for:
- Semantic search with Qdrant
- Knowledge graph visualization with Neo4j
- Concept and relationship queries
- Knowledge synthesis
"""

import logging
from typing import List, Dict, Any, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text

from src.cortex.services.knowledge_graph import KnowledgeGraphService
from src.cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    get_neo4j_driver,
)
from src.cortex.models.content import ConceptType, RelationshipType

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/knowledge", tags=["Knowledge Graph"])

# Global service instance
kg_service: Optional[KnowledgeGraphService] = None


async def get_kg_service() -> KnowledgeGraphService:
    """Get or create knowledge graph service"""
    global kg_service
    if kg_service is None:
        kg_service = KnowledgeGraphService()
        await kg_service.initialize()
    return kg_service


# ==================== Response Models ====================


class ConceptResponse(BaseModel):
    """Response model for concept"""
    id: Optional[str] = None
    label: str
    concept_type: str
    level: int
    confidence: float
    frequency: int = 0
    mention_count: Optional[int] = None
    avg_confidence: Optional[float] = None


class RelatedConceptResponse(BaseModel):
    """Response model for related concept"""
    label: str
    concept_type: str
    confidence: float
    distance: int
    relationship_types: List[str]
    strengths: List[float]


class GraphNodeResponse(BaseModel):
    """Response model for graph node"""
    id: str
    label: str
    node_type: str
    properties: Dict[str, Any] = {}


class GraphEdgeResponse(BaseModel):
    """Response model for graph edge"""
    source: str
    target: str
    relationship: str
    strength: float
    properties: Dict[str, Any] = {}


class GraphVisualizationResponse(BaseModel):
    """Response model for graph visualization"""
    nodes: List[GraphNodeResponse]
    edges: List[GraphEdgeResponse]
    statistics: Dict[str, Any]


class SearchResultResponse(BaseModel):
    """Response model for semantic search result"""
    chunk_id: UUID
    document_id: UUID
    content: str
    score: float
    document_title: Optional[str] = None
    metadata: Dict[str, Any] = {}


class SearchResponse(BaseModel):
    """Response model for search"""
    query: str
    results: List[SearchResultResponse]
    total_found: int
    search_time_ms: float


class StatsResponse(BaseModel):
    """Response model for knowledge base statistics"""
    total_documents: int
    total_chunks: int
    total_concepts: int
    total_relationships: int
    concept_types: Dict[str, int]
    graph_density: float


# ==================== Endpoints ====================


@router.post("/search", response_model=SearchResponse)
async def semantic_search(
    query: str = Query(..., description="Search query text"),
    limit: int = Query(default=10, ge=1, le=100, description="Maximum results"),
    min_score: float = Query(default=0.7, ge=0.0, le=1.0, description="Minimum similarity score")
) -> SearchResponse:
    """
    Perform semantic search using Qdrant vector similarity.

    **Parameters:**
    - `query`: Text to search for
    - `limit`: Maximum number of results (1-100)
    - `min_score`: Minimum similarity score threshold (0-1)

    **Response:**
    - Ranked list of matching chunks with similarity scores
    """
    import time
    start_time = time.time()

    try:
        qdrant = get_qdrant_client()

        # TODO: Generate query embedding using embedding service
        # For now, return mock results or implement basic search

        # Placeholder implementation - in production, you would:
        # 1. Generate embedding for query text
        # 2. Search Qdrant collection
        # 3. Fetch document metadata from PostgreSQL

        results = []
        total_found = 0

        # Mock implementation for demonstration
        logger.warning("Semantic search not fully implemented - returning empty results")

        search_time_ms = (time.time() - start_time) * 1000

        return SearchResponse(
            query=query,
            results=results,
            total_found=total_found,
            search_time_ms=search_time_ms
        )

    except Exception as e:
        logger.error(f"Semantic search failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/graph", response_model=GraphVisualizationResponse)
async def get_graph_visualization(
    center_concept: Optional[str] = Query(default=None, description="Center concept for subgraph"),
    max_nodes: int = Query(default=50, ge=1, le=200, description="Maximum nodes"),
    max_depth: int = Query(default=2, ge=1, le=4, description="Maximum traversal depth"),
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0, description="Minimum confidence")
) -> GraphVisualizationResponse:
    """
    Get knowledge graph visualization data from Neo4j.

    **Parameters:**
    - `center_concept`: Optional concept to center graph around
    - `max_nodes`: Maximum number of nodes to return
    - `max_depth`: Maximum relationship traversal depth
    - `min_confidence`: Minimum relationship confidence threshold

    **Response:**
    - Nodes and edges for graph visualization
    - Graph statistics
    """
    try:
        service = await get_kg_service()

        # Get graph statistics
        stats = await service.get_graph_statistics()

        nodes = []
        edges = []

        if center_concept:
            # Get related concepts
            related = await service.get_related_concepts(
                concept_label=center_concept,
                max_depth=max_depth,
                min_confidence=min_confidence
            )

            # Build nodes from related concepts
            # Add center node
            nodes.append(GraphNodeResponse(
                id=f"concept_{center_concept}",
                label=center_concept,
                node_type="center_concept",
                properties={"is_center": True}
            ))

            # Add related nodes
            for concept in related[:max_nodes-1]:
                nodes.append(GraphNodeResponse(
                    id=f"concept_{concept['label']}",
                    label=concept['label'],
                    node_type=concept['concept_type'],
                    properties={
                        "confidence": concept['confidence'],
                        "distance": concept['distance']
                    }
                ))

                # Add edges
                for i, rel_type in enumerate(concept['relationship_types']):
                    edges.append(GraphEdgeResponse(
                        source=f"concept_{center_concept}" if i == 0 else f"concept_{concept['label']}",
                        target=f"concept_{concept['label']}",
                        relationship=rel_type,
                        strength=concept['strengths'][i] if i < len(concept['strengths']) else 0.5,
                        properties={}
                    ))
        else:
            # Return top concepts
            async with get_db_session() as session:
                result = await session.execute(
                    text("""
                        SELECT id, label, concept_type, confidence, level, frequency
                        FROM concepts
                        ORDER BY frequency DESC, confidence DESC
                        LIMIT :limit
                    """),
                    {"limit": max_nodes}
                )

                for row in result.fetchall():
                    nodes.append(GraphNodeResponse(
                        id=str(row.id),
                        label=row.label,
                        node_type=row.concept_type,
                        properties={
                            "confidence": row.confidence,
                            "level": row.level,
                            "frequency": row.frequency
                        }
                    ))

        return GraphVisualizationResponse(
            nodes=nodes,
            edges=edges,
            statistics=stats
        )

    except Exception as e:
        logger.error(f"Graph visualization failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/concepts/search", response_model=List[ConceptResponse])
async def search_concepts(
    query: str = Query(..., description="Search query"),
    concept_types: Optional[List[str]] = Query(default=None, description="Filter by concept types"),
    limit: int = Query(default=20, ge=1, le=100, description="Maximum results")
) -> List[ConceptResponse]:
    """
    Search for concepts by label pattern.

    **Parameters:**
    - `query`: Search query text
    - `concept_types`: Optional list of concept types to filter
    - `limit`: Maximum number of results

    **Response:**
    - List of matching concepts
    """
    try:
        service = await get_kg_service()

        # Convert concept type strings to enum
        type_filter = None
        if concept_types:
            type_filter = [ConceptType(t) for t in concept_types]

        results = await service.search_concepts(
            query=query,
            concept_types=type_filter,
            limit=limit
        )

        concepts = [
            ConceptResponse(
                id=result.get('id'),
                label=result['label'],
                concept_type=result['concept_type'],
                level=result.get('level', 0),
                confidence=result.get('confidence', 0.0),
                frequency=result.get('frequency', 0)
            )
            for result in results
        ]

        return concepts

    except Exception as e:
        logger.error(f"Concept search failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/concepts/{concept_label}/related", response_model=List[RelatedConceptResponse])
async def get_related_concepts(
    concept_label: str,
    max_depth: int = Query(default=2, ge=1, le=4, description="Maximum traversal depth"),
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0, description="Minimum confidence")
) -> List[RelatedConceptResponse]:
    """
    Find concepts related to a given concept.

    **Parameters:**
    - `concept_label`: Concept label to start from
    - `max_depth`: Maximum relationship depth to traverse
    - `min_confidence`: Minimum relationship confidence

    **Response:**
    - List of related concepts with relationship information
    """
    try:
        service = await get_kg_service()

        related = await service.get_related_concepts(
            concept_label=concept_label,
            max_depth=max_depth,
            min_confidence=min_confidence
        )

        return [
            RelatedConceptResponse(
                label=concept['label'],
                concept_type=concept['concept_type'],
                confidence=concept['confidence'],
                distance=concept['distance'],
                relationship_types=concept['relationship_types'],
                strengths=concept['strengths']
            )
            for concept in related
        ]

    except Exception as e:
        logger.error(f"Failed to get related concepts: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/documents/{document_id}/concepts", response_model=List[ConceptResponse])
async def get_document_concepts(
    document_id: UUID,
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0, description="Minimum mention confidence")
) -> List[ConceptResponse]:
    """
    Get all concepts mentioned in a document.

    **Parameters:**
    - `document_id`: Document UUID
    - `min_confidence`: Minimum mention confidence threshold

    **Response:**
    - List of concepts with mention statistics
    """
    try:
        service = await get_kg_service()

        concepts = await service.get_document_concepts(
            document_id=document_id,
            min_confidence=min_confidence
        )

        return [
            ConceptResponse(
                id=concept['id'],
                label=concept['label'],
                concept_type=concept['concept_type'],
                level=concept['level'],
                confidence=concept['confidence'],
                mention_count=concept['mention_count'],
                avg_confidence=concept['avg_confidence']
            )
            for concept in concepts
        ]

    except Exception as e:
        logger.error(f"Failed to get document concepts: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats", response_model=StatsResponse)
async def get_knowledge_stats() -> StatsResponse:
    """
    Get comprehensive knowledge base statistics.

    **Response:**
    - Document, chunk, and concept counts
    - Concept type distribution
    - Graph metrics (density, connectivity)
    """
    try:
        service = await get_kg_service()

        # Get graph statistics
        graph_stats = await service.get_graph_statistics()

        # Get PostgreSQL statistics
        async with get_db_session() as session:
            result = await session.execute(
                text("""
                    SELECT
                        (SELECT COUNT(*) FROM documents) as total_documents,
                        (SELECT COUNT(*) FROM chunks) as total_chunks,
                        (SELECT COUNT(*) FROM concepts) as total_concepts,
                        (SELECT COUNT(*) FROM relationships) as total_relationships
                """)
            )
            row = result.fetchone()

        return StatsResponse(
            total_documents=row.total_documents or 0,
            total_chunks=row.total_chunks or 0,
            total_concepts=graph_stats.get('concepts', 0),
            total_relationships=graph_stats.get('relationships', 0),
            concept_types=graph_stats.get('concept_types', {}),
            graph_density=graph_stats.get('density', 0.0)
        )

    except Exception as e:
        logger.error(f"Failed to get knowledge stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/synthesize")
async def synthesize_knowledge(
    topic: str = Query(..., description="Topic to synthesize"),
    max_concepts: int = Query(default=10, ge=1, le=50, description="Maximum concepts to include")
) -> Dict[str, Any]:
    """
    Generate knowledge synthesis on a topic.

    **Parameters:**
    - `topic`: Topic to synthesize knowledge about
    - `max_concepts`: Maximum number of concepts to include

    **Response:**
    - Synthesized knowledge summary
    - Key concepts and relationships
    - Supporting evidence
    """
    try:
        service = await get_kg_service()

        # Search for relevant concepts
        concepts = await service.search_concepts(
            query=topic,
            limit=max_concepts
        )

        if not concepts:
            return {
                "topic": topic,
                "synthesis": f"No knowledge found for topic: {topic}",
                "concepts": [],
                "confidence": 0.0
            }

        # Build synthesis from concepts
        concept_labels = [c['label'] for c in concepts]
        synthesis = f"Knowledge synthesis for '{topic}': Found {len(concepts)} related concepts including {', '.join(concept_labels[:5])}"

        if len(concept_labels) > 5:
            synthesis += f" and {len(concept_labels) - 5} more."

        return {
            "topic": topic,
            "synthesis": synthesis,
            "concepts": concept_labels,
            "confidence": sum(c.get('confidence', 0) for c in concepts) / len(concepts) if concepts else 0
        }

    except Exception as e:
        logger.error(f"Knowledge synthesis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))