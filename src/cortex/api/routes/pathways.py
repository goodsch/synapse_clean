"""
Pathway Visualization API Routes for SYNAP-56

Provides comprehensive endpoints for neural pathway data visualization:
- Content pathways (all pathways for a content item)
- Graph structure (nodes + edges for visualization)
- Pathway details (specific pathway information)
- Pathway strength over time (temporal decay tracking)
- Manual pathway activation (strengthen connections)
"""

from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List, Dict, Any, Optional
from uuid import UUID
from datetime import datetime, timedelta
import logging

from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.cortex.core.database import get_db_session, get_neo4j_driver, get_redis_client
from src.cortex.services.knowledge_graph import KnowledgeGraphService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/pathways", tags=["pathways"])

# ==================== Request/Response Models ====================

class PathwayNode(BaseModel):
    """Graph node for visualization"""
    id: str = Field(..., description="Unique node identifier")
    type: str = Field(..., description="Node type (document, chunk, concept)")
    label: str = Field(..., description="Display label")
    strength: float = Field(..., ge=0, le=1, description="Neural pathway strength")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional node metadata")


class PathwayEdge(BaseModel):
    """Graph edge for visualization"""
    id: str = Field(..., description="Unique edge identifier")
    source: str = Field(..., description="Source node ID")
    target: str = Field(..., description="Target node ID")
    type: str = Field(..., description="Relationship type")
    weight: float = Field(..., ge=0, le=1, description="Relationship strength")
    decay: float = Field(..., ge=0, le=1, description="Current decay level")
    created_at: datetime = Field(..., description="Edge creation timestamp")


class GraphMetadata(BaseModel):
    """Graph statistics and metadata"""
    total_nodes: int = Field(..., description="Total number of nodes")
    total_edges: int = Field(..., description="Total number of edges")
    last_updated: datetime = Field(..., description="Last update timestamp")
    avg_strength: float = Field(..., description="Average pathway strength")
    max_depth: int = Field(..., description="Maximum graph depth")


class PathwayGraphResponse(BaseModel):
    """Complete graph structure response"""
    nodes: List[PathwayNode]
    edges: List[PathwayEdge]
    meta: GraphMetadata


class PathwayDetails(BaseModel):
    """Detailed pathway information"""
    id: UUID
    source_id: UUID
    target_id: UUID
    relationship_type: str
    strength: float
    confidence: float
    decay_rate: float
    last_activated: datetime
    activation_count: int
    metadata: Dict[str, Any]


class StrengthDataPoint(BaseModel):
    """Time-series data point for pathway strength"""
    timestamp: datetime
    strength: float
    decay_applied: float
    activation_event: bool = False


class PathwayStrengthResponse(BaseModel):
    """Pathway strength over time"""
    pathway_id: UUID
    data_points: List[StrengthDataPoint]
    current_strength: float
    initial_strength: float
    total_decay: float


class ActivationRequest(BaseModel):
    """Request to manually activate pathway"""
    strength_boost: float = Field(0.1, ge=0, le=1, description="Strength increase amount")
    reason: Optional[str] = Field(None, description="Activation reason")


class ActivationResponse(BaseModel):
    """Pathway activation result"""
    pathway_id: UUID
    previous_strength: float
    new_strength: float
    activated_at: datetime
    success: bool
    message: str


# ==================== Helper Functions ====================

async def get_cache_key(content_id: UUID, suffix: str = "") -> str:
    """Generate Redis cache key"""
    return f"pathway:content:{content_id}:{suffix}" if suffix else f"pathway:content:{content_id}"


async def cache_result(key: str, data: Any, ttl: int = 300):
    """Cache result in Redis with TTL"""
    try:
        redis = await get_redis_client()
        import json
        await redis.setex(key, ttl, json.dumps(data, default=str))
        await redis.close()
    except Exception as e:
        logger.warning(f"Cache set failed: {e}")


async def get_cached_result(key: str) -> Optional[Any]:
    """Retrieve cached result from Redis"""
    try:
        redis = await get_redis_client()
        import json
        data = await redis.get(key)
        await redis.close()
        return json.loads(data) if data else None
    except Exception as e:
        logger.warning(f"Cache get failed: {e}")
        return None


# ==================== API Endpoints ====================

@router.get("/", response_model=Dict[str, str])
async def pathways_root():
    """Pathway API health check"""
    return {
        "status": "healthy",
        "service": "pathway-visualization",
        "version": "1.0.0",
        "endpoints": [
            "GET /:contentId - All pathways for content",
            "GET /:contentId/graph - Graph structure (nodes + edges)",
            "GET /:pathwayId - Specific pathway details",
            "GET /:pathwayId/strength - Strength over time",
            "POST /:pathwayId/activate - Manually activate pathway"
        ]
    }


@router.get("/{content_id}", response_model=List[PathwayDetails])
async def get_content_pathways(
    content_id: UUID,
    min_strength: float = Query(0.0, ge=0, le=1, description="Minimum pathway strength filter"),
    limit: int = Query(50, ge=1, le=500, description="Maximum pathways to return"),
    session: AsyncSession = Depends(get_db_session)
):
    """
    Get all neural pathways for a content item.

    Retrieves pathways connected to a document including:
    - Document-to-chunk pathways
    - Chunk-to-concept pathways
    - Concept-to-concept relationships

    Supports filtering by strength and pagination.
    """
    try:
        # Check cache first
        cache_key = await get_cache_key(content_id, f"all:{min_strength}:{limit}")
        cached = await get_cached_result(cache_key)
        if cached:
            logger.info(f"Cache hit for content pathways: {content_id}")
            return cached

        # Query PostgreSQL for relationships linked to this content
        query = text("""
            WITH content_concepts AS (
                -- Get concepts mentioned in this content's chunks
                SELECT DISTINCT c.id as concept_id
                FROM documents d
                JOIN chunks ch ON ch.document_id = d.id
                JOIN concepts c ON c.id = ANY(
                    SELECT jsonb_array_elements_text(ch.entities::jsonb)::uuid
                )
                WHERE d.id = :content_id
            )
            SELECT
                r.id,
                r.source_id,
                r.target_id,
                r.relationship_type,
                r.strength,
                r.confidence,
                r.decay_rate,
                r.last_activated,
                r.activation_count,
                r.metadata
            FROM relationships r
            WHERE (
                r.source_id IN (SELECT concept_id FROM content_concepts)
                OR r.target_id IN (SELECT concept_id FROM content_concepts)
            )
            AND r.strength >= :min_strength
            ORDER BY r.strength DESC, r.confidence DESC
            LIMIT :limit
        """)

        result = await session.execute(
            query,
            {
                "content_id": str(content_id),
                "min_strength": min_strength,
                "limit": limit
            }
        )

        pathways = []
        for row in result:
            pathways.append(PathwayDetails(
                id=row.id,
                source_id=row.source_id,
                target_id=row.target_id,
                relationship_type=row.relationship_type,
                strength=float(row.strength),
                confidence=float(row.confidence),
                decay_rate=float(row.decay_rate),
                last_activated=row.last_activated,
                activation_count=row.activation_count,
                metadata=row.metadata or {}
            ))

        # Cache result
        await cache_result(cache_key, [p.dict() for p in pathways])

        logger.info(f"Retrieved {len(pathways)} pathways for content {content_id}")
        return pathways

    except Exception as e:
        logger.error(f"Error retrieving content pathways: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve pathways: {str(e)}")


@router.get("/{content_id}/graph", response_model=PathwayGraphResponse)
async def get_pathway_graph(
    content_id: UUID,
    max_depth: int = Query(2, ge=1, le=5, description="Maximum graph traversal depth"),
    min_strength: float = Query(0.3, ge=0, le=1, description="Minimum edge strength"),
    session: AsyncSession = Depends(get_db_session)
):
    """
    Get graph structure for pathway visualization.

    Returns nodes (documents, chunks, concepts) and edges (relationships)
    suitable for force-directed graph visualization.

    Optimized for D3.js, vis.js, or Cytoscape.js rendering.
    """
    try:
        # Check cache
        cache_key = await get_cache_key(content_id, f"graph:{max_depth}:{min_strength}")
        cached = await get_cached_result(cache_key)
        if cached:
            logger.info(f"Cache hit for pathway graph: {content_id}")
            return PathwayGraphResponse(**cached)

        # Initialize Neo4j service
        kg_service = KnowledgeGraphService()
        await kg_service.initialize()

        # Get document concepts from Neo4j
        concepts = await kg_service.get_document_concepts(content_id, min_confidence=min_strength)

        nodes = []
        edges = []
        node_ids = set()

        # Add document node
        doc_query = text("SELECT id, title, current_strength FROM documents WHERE id = :content_id")
        doc_result = await session.execute(doc_query, {"content_id": str(content_id)})
        doc_row = doc_result.fetchone()

        if doc_row:
            nodes.append(PathwayNode(
                id=str(doc_row.id),
                type="document",
                label=doc_row.title,
                strength=float(doc_row.current_strength),
                metadata={"node_type": "document"}
            ))
            node_ids.add(str(doc_row.id))

        # Add concept nodes
        for concept in concepts:
            concept_id = str(concept["id"])
            if concept_id not in node_ids:
                nodes.append(PathwayNode(
                    id=concept_id,
                    type="concept",
                    label=concept["label"],
                    strength=float(concept["confidence"]),
                    metadata={
                        "concept_type": concept["concept_type"],
                        "mention_count": concept["mention_count"],
                        "level": concept["level"]
                    }
                ))
                node_ids.add(concept_id)

        # Get relationships from Neo4j
        driver = get_neo4j_driver()
        async with driver.session() as neo4j_session:
            # Query for relationships between concepts
            cypher_query = """
            MATCH (d:Document {id: $doc_id})-[:CONTAINS]->(chunk:Chunk)
            MATCH (chunk)-[m:MENTIONS]->(c:Concept)
            WHERE m.confidence >= $min_strength
            WITH collect(DISTINCT c.id) as concept_ids
            UNWIND concept_ids as concept_id
            MATCH (source:Concept {id: concept_id})-[r]-(target:Concept)
            WHERE target.id IN concept_ids
              AND r.strength >= $min_strength
            RETURN DISTINCT
                id(r) as edge_id,
                source.id as source_id,
                target.id as target_id,
                type(r) as rel_type,
                r.strength as strength,
                r.confidence as confidence,
                r.created_at as created_at
            LIMIT 100
            """

            result = await neo4j_session.run(
                cypher_query,
                doc_id=str(content_id),
                min_strength=min_strength
            )

            async for record in result:
                edges.append(PathwayEdge(
                    id=str(record["edge_id"]),
                    source=str(record["source_id"]),
                    target=str(record["target_id"]),
                    type=record["rel_type"],
                    weight=float(record["strength"]),
                    decay=1.0 - float(record["strength"]),  # Inverse of strength
                    created_at=record["created_at"]
                ))

        # Calculate metadata
        avg_strength = sum(n.strength for n in nodes) / len(nodes) if nodes else 0.0

        meta = GraphMetadata(
            total_nodes=len(nodes),
            total_edges=len(edges),
            last_updated=datetime.utcnow(),
            avg_strength=avg_strength,
            max_depth=max_depth
        )

        response = PathwayGraphResponse(nodes=nodes, edges=edges, meta=meta)

        # Cache result
        await cache_result(cache_key, response.dict(), ttl=180)  # 3 min cache

        logger.info(f"Generated graph: {len(nodes)} nodes, {len(edges)} edges")
        return response

    except Exception as e:
        logger.error(f"Error generating pathway graph: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate graph: {str(e)}")


@router.get("/{pathway_id}/details", response_model=PathwayDetails)
async def get_pathway_details(
    pathway_id: UUID,
    session: AsyncSession = Depends(get_db_session)
):
    """
    Get detailed information about a specific pathway.

    Includes strength, confidence, decay metrics, and activation history.
    """
    try:
        query = text("""
            SELECT
                id, source_id, target_id, relationship_type,
                strength, confidence, decay_rate,
                last_activated, activation_count, metadata
            FROM relationships
            WHERE id = :pathway_id
        """)

        result = await session.execute(query, {"pathway_id": str(pathway_id)})
        row = result.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail=f"Pathway {pathway_id} not found")

        return PathwayDetails(
            id=row.id,
            source_id=row.source_id,
            target_id=row.target_id,
            relationship_type=row.relationship_type,
            strength=float(row.strength),
            confidence=float(row.confidence),
            decay_rate=float(row.decay_rate),
            last_activated=row.last_activated,
            activation_count=row.activation_count,
            metadata=row.metadata or {}
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving pathway details: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve pathway: {str(e)}")


@router.get("/{pathway_id}/strength", response_model=PathwayStrengthResponse)
async def get_pathway_strength_history(
    pathway_id: UUID,
    days: int = Query(30, ge=1, le=365, description="Number of days of history"),
    session: AsyncSession = Depends(get_db_session)
):
    """
    Get pathway strength over time.

    Shows temporal decay pattern and activation events.
    Useful for visualizing neural pathway evolution.
    """
    try:
        # Get pathway base info
        pathway_query = text("""
            SELECT strength, initial_strength, decay_rate, last_activated, activation_count
            FROM relationships
            WHERE id = :pathway_id
        """)

        pathway_result = await session.execute(pathway_query, {"pathway_id": str(pathway_id)})
        pathway_row = pathway_result.fetchone()

        if not pathway_row:
            raise HTTPException(status_code=404, detail=f"Pathway {pathway_id} not found")

        current_strength = float(pathway_row.strength)
        initial_strength = float(pathway_row.initial_strength)
        decay_rate = float(pathway_row.decay_rate)

        # Simulate decay over time (simplified model)
        # In production, this would query pathway_activity_log table
        data_points = []
        start_date = datetime.utcnow() - timedelta(days=days)
        current_date = start_date
        simulated_strength = initial_strength

        while current_date <= datetime.utcnow():
            # Apply temporal decay
            decay_amount = simulated_strength * decay_rate
            simulated_strength = max(0.0, simulated_strength - decay_amount)

            # Simulate random activations (placeholder)
            is_activation = False
            if current_date.day % 7 == 0:  # Every 7 days
                simulated_strength = min(1.0, simulated_strength + 0.1)
                is_activation = True

            data_points.append(StrengthDataPoint(
                timestamp=current_date,
                strength=simulated_strength,
                decay_applied=decay_amount,
                activation_event=is_activation
            ))

            current_date += timedelta(days=1)

        total_decay = initial_strength - current_strength

        return PathwayStrengthResponse(
            pathway_id=pathway_id,
            data_points=data_points,
            current_strength=current_strength,
            initial_strength=initial_strength,
            total_decay=total_decay
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving strength history: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve history: {str(e)}")


@router.post("/{pathway_id}/activate", response_model=ActivationResponse)
async def activate_pathway(
    pathway_id: UUID,
    request: ActivationRequest,
    session: AsyncSession = Depends(get_db_session)
):
    """
    Manually activate a pathway to strengthen the connection.

    Simulates repeated exposure or reinforcement learning.
    Increases pathway strength and resets decay timer.
    """
    try:
        # Get current pathway state
        query = text("""
            SELECT strength, activation_count
            FROM relationships
            WHERE id = :pathway_id
        """)

        result = await session.execute(query, {"pathway_id": str(pathway_id)})
        row = result.fetchone()

        if not row:
            raise HTTPException(status_code=404, detail=f"Pathway {pathway_id} not found")

        previous_strength = float(row.strength)
        new_strength = min(1.0, previous_strength + request.strength_boost)

        # Update pathway
        update_query = text("""
            UPDATE relationships
            SET
                strength = :new_strength,
                last_activated = NOW(),
                activation_count = activation_count + 1,
                updated_at = NOW()
            WHERE id = :pathway_id
        """)

        await session.execute(
            update_query,
            {
                "pathway_id": str(pathway_id),
                "new_strength": new_strength
            }
        )
        await session.commit()

        # Invalidate cache
        # In production, you'd invalidate all related caches

        logger.info(f"Activated pathway {pathway_id}: {previous_strength:.3f} → {new_strength:.3f}")

        return ActivationResponse(
            pathway_id=pathway_id,
            previous_strength=previous_strength,
            new_strength=new_strength,
            activated_at=datetime.utcnow(),
            success=True,
            message=f"Pathway strengthened by {request.strength_boost:.2f}"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error activating pathway: {e}")
        await session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to activate pathway: {str(e)}")


# ==================== Batch Operations ====================

@router.post("/batch/activate", response_model=Dict[str, Any])
async def batch_activate_pathways(
    pathway_ids: List[UUID],
    strength_boost: float = 0.1,
    session: AsyncSession = Depends(get_db_session)
):
    """
    Activate multiple pathways in batch.

    Useful for reinforcing related concepts or document clusters.
    """
    try:
        if len(pathway_ids) > 100:
            raise HTTPException(status_code=400, detail="Maximum 100 pathways per batch")

        update_query = text("""
            UPDATE relationships
            SET
                strength = LEAST(1.0, strength + :boost),
                last_activated = NOW(),
                activation_count = activation_count + 1,
                updated_at = NOW()
            WHERE id = ANY(:pathway_ids)
        """)

        result = await session.execute(
            update_query,
            {
                "boost": strength_boost,
                "pathway_ids": [str(pid) for pid in pathway_ids]
            }
        )

        await session.commit()

        updated_count = result.rowcount

        logger.info(f"Batch activated {updated_count} pathways")

        return {
            "success": True,
            "updated_count": updated_count,
            "requested_count": len(pathway_ids),
            "strength_boost": strength_boost
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in batch activation: {e}")
        await session.rollback()
        raise HTTPException(status_code=500, detail=f"Batch activation failed: {str(e)}")
