"""
Knowledge Graph Explorer API Routes for Synapse Cortex

FastAPI routes for knowledge graph exploration, visualization, and querying.
Includes Redis caching for performance optimization.

Performance Targets:
- Graph query: <500ms for 100 nodes
- Node details: <200ms
- Neighbor query: <300ms
"""

import logging
import json
from typing import List, Dict, Any, Optional
from uuid import UUID
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query, Path, Body, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, validator

from src.cortex.core.database import get_neo4j_driver, get_redis_client
from src.cortex.services.knowledge_graph import KnowledgeGraphService
from src.cortex.models.content import ConceptType, RelationshipType

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/knowledge", tags=["knowledge-graph"])

# Redis cache TTL (5 minutes for frequently accessed data)
CACHE_TTL = 300


# ==================== Pydantic Models ====================


class GraphFilter(BaseModel):
    """Filter parameters for graph queries"""

    concept_types: Optional[List[ConceptType]] = Field(
        None, description="Filter by concept types"
    )
    relationship_types: Optional[List[RelationshipType]] = Field(
        None, description="Filter by relationship types"
    )
    min_confidence: float = Field(0.5, ge=0.0, le=1.0, description="Minimum confidence threshold")
    min_strength: float = Field(0.3, ge=0.0, le=1.0, description="Minimum relationship strength")
    max_depth: int = Field(2, ge=1, le=5, description="Maximum traversal depth")
    start_date: Optional[str] = Field(None, description="Filter by creation date (ISO format)")
    end_date: Optional[str] = Field(None, description="Filter by creation date (ISO format)")


class PaginationParams(BaseModel):
    """Pagination parameters"""

    offset: int = Field(0, ge=0, description="Number of items to skip")
    limit: int = Field(100, ge=1, le=1000, description="Maximum items to return")


class NodeResponse(BaseModel):
    """Response model for node details"""

    id: str
    label: str
    node_type: str
    properties: Dict[str, Any]
    relationships: List[Dict[str, Any]]
    neighbor_count: int


class GraphResponse(BaseModel):
    """Response model for graph data"""

    nodes: List[Dict[str, Any]]
    relationships: List[Dict[str, Any]]
    total_count: int
    has_more: bool


class PathResponse(BaseModel):
    """Response model for path queries"""

    paths: List[Dict[str, Any]]
    total_paths: int


class CypherQuery(BaseModel):
    """Request model for custom Cypher queries"""

    query: str = Field(..., description="Cypher query to execute")
    parameters: Optional[Dict[str, Any]] = Field(None, description="Query parameters")
    limit: int = Field(100, ge=1, le=1000, description="Maximum results")

    @validator("query")
    def validate_query(cls, v):
        """Validate Cypher query for safety"""
        # Prevent destructive operations
        forbidden_keywords = ["DELETE", "DETACH DELETE", "REMOVE", "DROP", "CREATE", "MERGE", "SET"]
        query_upper = v.upper()

        for keyword in forbidden_keywords:
            if keyword in query_upper:
                raise ValueError(f"Query contains forbidden keyword: {keyword}")

        return v


# ==================== Cache Utilities ====================


async def get_cached_result(cache_key: str) -> Optional[Dict[str, Any]]:
    """Get cached result from Redis"""
    try:
        redis = await get_redis_client()
        cached = await redis.get(cache_key)
        await redis.close()

        if cached:
            logger.debug(f"Cache hit: {cache_key}")
            return json.loads(cached)
    except Exception as e:
        logger.warning(f"Redis cache read failed: {e}")

    return None


async def set_cached_result(cache_key: str, data: Dict[str, Any], ttl: int = CACHE_TTL):
    """Cache result in Redis"""
    try:
        redis = await get_redis_client()
        await redis.setex(cache_key, ttl, json.dumps(data))
        await redis.close()
        logger.debug(f"Cache set: {cache_key}")
    except Exception as e:
        logger.warning(f"Redis cache write failed: {e}")


async def invalidate_cache_pattern(pattern: str):
    """Invalidate all cache keys matching pattern"""
    try:
        redis = await get_redis_client()
        keys = await redis.keys(pattern)
        if keys:
            await redis.delete(*keys)
        await redis.close()
        logger.debug(f"Invalidated cache pattern: {pattern}")
    except Exception as e:
        logger.warning(f"Cache invalidation failed: {e}")


# ==================== Dependency Injection ====================


async def get_kg_service() -> KnowledgeGraphService:
    """Dependency to get initialized KnowledgeGraphService"""
    service = KnowledgeGraphService()
    await service.initialize()
    return service


# ==================== API Routes ====================


@router.get("/graph", response_model=GraphResponse)
async def get_graph(
    filters: GraphFilter = Depends(),
    pagination: PaginationParams = Depends(),
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Get knowledge graph data with filtering and pagination.

    Returns nodes and relationships matching the specified filters.
    Results are cached for 5 minutes for performance.

    **Performance target**: <500ms for 100 nodes
    """
    # Generate cache key from filters
    cache_key = f"kg:graph:{hash(str(filters.dict()))}:{pagination.offset}:{pagination.limit}"

    # Check cache first
    cached = await get_cached_result(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        # Build Cypher query with filters
        where_clauses = []
        params = {
            "offset": pagination.offset,
            "limit": pagination.limit,
            "min_confidence": filters.min_confidence,
            "min_strength": filters.min_strength,
        }

        if filters.concept_types:
            types_str = ", ".join([f"'{t.value}'" for t in filters.concept_types])
            where_clauses.append(f"c.concept_type IN [{types_str}]")

        if filters.start_date:
            where_clauses.append("c.created_at >= datetime($start_date)")
            params["start_date"] = filters.start_date

        if filters.end_date:
            where_clauses.append("c.created_at <= datetime($end_date)")
            params["end_date"] = filters.end_date

        where_clause = " AND ".join(where_clauses) if where_clauses else "true"

        # Query for nodes
        node_query = f"""
        MATCH (c:Concept)
        WHERE {where_clause} AND c.confidence >= $min_confidence
        WITH c
        ORDER BY c.frequency DESC, c.confidence DESC
        SKIP $offset
        LIMIT $limit
        RETURN c
        """

        # Query for relationships between selected nodes
        rel_query = """
        MATCH (c:Concept) WHERE c.label IN $node_labels
        MATCH (c)-[r]->(target:Concept)
        WHERE r.strength >= $min_strength
        RETURN c.label as source, target.label as target, type(r) as type,
               r.strength as strength, r.confidence as confidence
        LIMIT 500
        """

        driver = get_neo4j_driver()

        # Execute node query
        async with driver.session() as session:
            # Get nodes
            node_result = await session.run(node_query, params)
            nodes = []
            node_labels = []

            async for record in node_result:
                node = dict(record["c"])
                nodes.append({
                    "id": node.get("id"),
                    "label": node.get("label"),
                    "type": node.get("concept_type"),
                    "level": node.get("level"),
                    "confidence": node.get("confidence"),
                    "frequency": node.get("frequency"),
                })
                node_labels.append(node.get("label"))

            # Get relationships if we have nodes
            relationships = []
            if node_labels:
                rel_result = await session.run(
                    rel_query,
                    {
                        "node_labels": node_labels,
                        "min_strength": filters.min_strength,
                    },
                )

                async for record in rel_result:
                    relationships.append({
                        "source": record["source"],
                        "target": record["target"],
                        "type": record["type"],
                        "strength": record["strength"],
                        "confidence": record["confidence"],
                    })

            # Get total count for pagination
            count_query = f"""
            MATCH (c:Concept)
            WHERE {where_clause} AND c.confidence >= $min_confidence
            RETURN count(c) as total
            """
            count_result = await session.run(count_query, params)
            count_record = await count_result.single()
            total_count = count_record["total"]

        response_data = {
            "nodes": nodes,
            "relationships": relationships,
            "total_count": total_count,
            "has_more": (pagination.offset + len(nodes)) < total_count,
        }

        # Cache the result
        await set_cached_result(cache_key, response_data)

        return JSONResponse(content=response_data)

    except Exception as e:
        logger.error(f"Graph query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Graph query failed: {str(e)}")


@router.get("/node/{node_id}", response_model=NodeResponse)
async def get_node_details(
    node_id: str = Path(..., description="Node ID or label"),
    include_neighbors: bool = Query(True, description="Include neighbor nodes"),
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Get detailed information about a specific node.

    Returns node properties, relationships, and optionally neighbor nodes.

    **Performance target**: <200ms
    """
    cache_key = f"kg:node:{node_id}:{include_neighbors}"

    # Check cache
    cached = await get_cached_result(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        driver = get_neo4j_driver()

        async with driver.session() as session:
            # Try to find node by ID or label
            node_query = """
            MATCH (n)
            WHERE n.id = $node_id OR n.label = $node_id
            RETURN n, labels(n) as node_labels
            LIMIT 1
            """

            node_result = await session.run(node_query, {"node_id": node_id})
            node_record = await node_result.single()

            if not node_record:
                raise HTTPException(status_code=404, detail=f"Node not found: {node_id}")

            node = dict(node_record["n"])
            node_labels = node_record["node_labels"]
            node_type = node_labels[0] if node_labels else "Unknown"

            # Get relationships
            rel_query = """
            MATCH (n)-[r]-(connected)
            WHERE n.id = $node_id OR n.label = $node_id
            RETURN
                type(r) as rel_type,
                startNode(r).label as source,
                endNode(r).label as target,
                r.strength as strength,
                r.confidence as confidence,
                connected.label as connected_label,
                connected.concept_type as connected_type
            ORDER BY r.strength DESC
            LIMIT 50
            """

            rel_result = await session.run(rel_query, {"node_id": node_id})
            relationships = []

            async for record in rel_result:
                relationships.append({
                    "type": record["rel_type"],
                    "source": record["source"],
                    "target": record["target"],
                    "strength": record["strength"],
                    "confidence": record["confidence"],
                    "connected_label": record["connected_label"],
                    "connected_type": record["connected_type"],
                })

            # Get neighbor count
            neighbor_query = """
            MATCH (n)-[]-(connected)
            WHERE n.id = $node_id OR n.label = $node_id
            RETURN count(DISTINCT connected) as neighbor_count
            """

            neighbor_result = await session.run(neighbor_query, {"node_id": node_id})
            neighbor_record = await neighbor_result.single()
            neighbor_count = neighbor_record["neighbor_count"]

        response_data = {
            "id": node.get("id", node_id),
            "label": node.get("label", node_id),
            "node_type": node_type,
            "properties": node,
            "relationships": relationships,
            "neighbor_count": neighbor_count,
        }

        # Cache the result
        await set_cached_result(cache_key, response_data, ttl=300)

        return JSONResponse(content=response_data)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Node details query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Node query failed: {str(e)}")


@router.get("/neighbors/{node_id}")
async def get_node_neighbors(
    node_id: str = Path(..., description="Node ID or label"),
    depth: int = Query(1, ge=1, le=3, description="Traversal depth"),
    min_confidence: float = Query(0.5, ge=0.0, le=1.0, description="Minimum confidence"),
    limit: int = Query(50, ge=1, le=200, description="Maximum neighbors"),
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Get neighbor nodes at specified depth.

    Returns nodes connected to the specified node within the given depth.

    **Performance target**: <300ms
    """
    cache_key = f"kg:neighbors:{node_id}:{depth}:{min_confidence}:{limit}"

    # Check cache
    cached = await get_cached_result(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        driver = get_neo4j_driver()

        async with driver.session() as session:
            query = """
            MATCH path = (n)-[r*1..$depth]-(neighbor:Concept)
            WHERE (n.id = $node_id OR n.label = $node_id)
              AND ALL(rel IN relationships(path) WHERE rel.confidence >= $min_confidence)
            WITH DISTINCT neighbor, min(length(path)) as distance,
                 relationships(path) as rels
            RETURN
                neighbor.id as id,
                neighbor.label as label,
                neighbor.concept_type as type,
                neighbor.confidence as confidence,
                neighbor.frequency as frequency,
                distance,
                [rel IN rels | type(rel)] as relationship_types,
                [rel IN rels | rel.strength] as strengths
            ORDER BY distance ASC, neighbor.frequency DESC
            LIMIT $limit
            """

            result = await session.run(
                query,
                {
                    "node_id": node_id,
                    "depth": depth,
                    "min_confidence": min_confidence,
                    "limit": limit,
                },
            )

            neighbors = []
            async for record in result:
                neighbors.append({
                    "id": record["id"],
                    "label": record["label"],
                    "type": record["type"],
                    "confidence": record["confidence"],
                    "frequency": record["frequency"],
                    "distance": record["distance"],
                    "relationship_types": record["relationship_types"],
                    "strengths": record["strengths"],
                })

        response_data = {"neighbors": neighbors, "total": len(neighbors)}

        # Cache the result
        await set_cached_result(cache_key, response_data, ttl=300)

        return JSONResponse(content=response_data)

    except Exception as e:
        logger.error(f"Neighbor query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Neighbor query failed: {str(e)}")


@router.post("/query")
async def execute_custom_query(
    query_request: CypherQuery = Body(...),
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Execute custom Cypher query (read-only).

    Allows advanced users to run custom graph queries.
    Only SELECT-like operations are permitted.

    **Security**: Destructive operations (DELETE, CREATE, etc.) are blocked.
    """
    try:
        driver = get_neo4j_driver()

        async with driver.session() as session:
            # Execute query with limit
            query_with_limit = f"{query_request.query.rstrip(';')} LIMIT {query_request.limit}"

            result = await session.run(
                query_with_limit, query_request.parameters or {}
            )

            # Convert result to list of records
            records = []
            async for record in result:
                records.append(dict(record))

        return JSONResponse(
            content={
                "results": records,
                "count": len(records),
                "query": query_request.query,
            }
        )

    except ValueError as e:
        # Validation error from Pydantic
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Custom query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Query execution failed: {str(e)}")


@router.get("/paths", response_model=PathResponse)
async def find_shortest_paths(
    start: str = Query(..., description="Start node ID or label"),
    end: str = Query(..., description="End node ID or label"),
    max_depth: int = Query(4, ge=1, le=6, description="Maximum path length"),
    limit: int = Query(5, ge=1, le=20, description="Maximum paths to return"),
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Find shortest paths between two nodes.

    Returns the shortest paths connecting the start and end nodes,
    including all intermediate nodes and relationships.

    **Performance target**: <500ms
    """
    cache_key = f"kg:paths:{start}:{end}:{max_depth}:{limit}"

    # Check cache
    cached = await get_cached_result(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        driver = get_neo4j_driver()

        async with driver.session() as session:
            query = """
            MATCH (start), (end)
            WHERE (start.id = $start OR start.label = $start)
              AND (end.id = $end OR end.label = $end)
            MATCH path = shortestPath((start)-[*1..$max_depth]-(end))
            WITH path,
                 [node IN nodes(path) | {
                     id: node.id,
                     label: node.label,
                     type: node.concept_type
                 }] as path_nodes,
                 [rel IN relationships(path) | {
                     type: type(rel),
                     strength: rel.strength,
                     confidence: rel.confidence
                 }] as path_rels,
                 length(path) as path_length
            RETURN path_nodes, path_rels, path_length
            ORDER BY path_length ASC
            LIMIT $limit
            """

            result = await session.run(
                query,
                {
                    "start": start,
                    "end": end,
                    "max_depth": max_depth,
                    "limit": limit,
                },
            )

            paths = []
            async for record in result:
                paths.append({
                    "nodes": record["path_nodes"],
                    "relationships": record["path_rels"],
                    "length": record["path_length"],
                })

        if not paths:
            raise HTTPException(
                status_code=404,
                detail=f"No path found between {start} and {end}",
            )

        response_data = {"paths": paths, "total_paths": len(paths)}

        # Cache the result
        await set_cached_result(cache_key, response_data, ttl=600)  # 10 min cache

        return JSONResponse(content=response_data)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Path query failed: {e}")
        raise HTTPException(status_code=500, detail=f"Path query failed: {str(e)}")


@router.get("/statistics")
async def get_graph_statistics(
    kg_service: KnowledgeGraphService = Depends(get_kg_service),
):
    """
    Get knowledge graph statistics.

    Returns metrics about the graph structure including node counts,
    relationship counts, and distribution by type.
    """
    cache_key = "kg:statistics"

    # Check cache (longer TTL for statistics)
    cached = await get_cached_result(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        stats = await kg_service.get_graph_statistics()

        # Cache statistics for 15 minutes
        await set_cached_result(cache_key, stats, ttl=900)

        return JSONResponse(content=stats)

    except Exception as e:
        logger.error(f"Statistics query failed: {e}")
        raise HTTPException(
            status_code=500, detail=f"Statistics query failed: {str(e)}"
        )


@router.post("/cache/invalidate")
async def invalidate_cache(
    pattern: str = Query("kg:*", description="Cache key pattern to invalidate"),
):
    """
    Invalidate cached graph data.

    Useful after bulk updates or when fresh data is required.
    Requires admin privileges in production.
    """
    try:
        await invalidate_cache_pattern(pattern)
        return JSONResponse(
            content={"message": f"Cache invalidated for pattern: {pattern}"}
        )
    except Exception as e:
        logger.error(f"Cache invalidation failed: {e}")
        raise HTTPException(
            status_code=500, detail=f"Cache invalidation failed: {str(e)}"
        )


# ==================== Health Check ====================


@router.get("/health")
async def health_check():
    """Health check endpoint for knowledge graph API"""
    try:
        driver = get_neo4j_driver()
        async with driver.session() as session:
            await session.run("RETURN 1")

        redis = await get_redis_client()
        await redis.ping()
        await redis.close()

        return JSONResponse(
            content={
                "status": "healthy",
                "neo4j": "connected",
                "redis": "connected",
            }
        )
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "error": str(e),
            },
        )
