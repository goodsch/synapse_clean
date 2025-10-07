"""
Graph Visualization API Routes for Neo4j Knowledge Graph

FastAPI endpoint for visualizing Neo4j knowledge graph with all 11 relationship types.
Returns D3.js/Cytoscape.js compatible JSON format.

11 Relationship Types:
  Hierarchical: kind_of, part_of
  Sequential: precedes
  Dependency: depends_on
  Evidential: supports, contradicts
  Analogical: analog_to, exemplifies
  Implementation: implemented_by, maps_to
  Statistical: co_occurs_with

Performance Target: <500ms
"""

import logging
import json
from typing import List, Dict, Any, Optional
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from src.cortex.core.database import get_neo4j_driver, get_redis_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/graph", tags=["graph-visualization"])

# Redis cache TTL (10 minutes for visualization data)
CACHE_TTL = 600

# All 11 relationship types
ALL_RELATIONSHIP_TYPES = [
    "KIND_OF", "PART_OF", "PRECEDES", "DEPENDS_ON", "SUPPORTS",
    "CONTRADICTS", "ANALOG_TO", "EXEMPLIFIES", "IMPLEMENTED_BY",
    "MAPS_TO", "CO_OCCURS_WITH"
]


# ==================== Pydantic Models ====================


class GraphNode(BaseModel):
    """D3.js/Cytoscape.js compatible node"""
    id: str = Field(..., description="Unique node identifier")
    label: str = Field(..., description="Node display label")
    type: str = Field(..., description="Node type (Concept, Document, Chunk)")
    properties: Dict[str, Any] = Field(default_factory=dict, description="Additional node properties")


class GraphEdge(BaseModel):
    """D3.js/Cytoscape.js compatible edge"""
    id: str = Field(..., description="Unique edge identifier")
    source: str = Field(..., description="Source node ID")
    target: str = Field(..., description="Target node ID")
    type: str = Field(..., description="Relationship type (one of 11 types)")
    strength: float = Field(..., ge=0.0, le=1.0, description="Pathway strength (0-1)")
    created_at: Optional[str] = Field(None, description="Creation timestamp")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional edge properties")


class GraphVisualizationResponse(BaseModel):
    """Response model for graph visualization"""
    nodes: List[GraphNode] = Field(..., description="Graph nodes")
    edges: List[GraphEdge] = Field(..., description="Graph edges")
    total_nodes: int = Field(..., description="Total node count")
    total_edges: int = Field(..., description="Total edge count")
    query_time_ms: float = Field(..., description="Query execution time in milliseconds")


# ==================== Cache Utilities ====================


async def get_cached_visualization(cache_key: str) -> Optional[Dict[str, Any]]:
    """Get cached visualization result from Redis"""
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


async def set_cached_visualization(cache_key: str, data: Dict[str, Any], ttl: int = CACHE_TTL):
    """Cache visualization result in Redis"""
    try:
        redis = await get_redis_client()
        await redis.setex(cache_key, ttl, json.dumps(data))
        await redis.close()
        logger.debug(f"Cache set: {cache_key}")
    except Exception as e:
        logger.warning(f"Redis cache write failed: {e}")


# ==================== API Endpoints ====================


@router.get("/visualization", response_model=GraphVisualizationResponse)
async def get_graph_visualization(
    document_id: Optional[str] = Query(None, description="Filter by document ID"),
    depth: int = Query(2, ge=1, le=5, description="Traversal depth from starting nodes"),
    relationship_types: Optional[str] = Query(
        None,
        description="Comma-separated relationship types to include (default: all 11 types)"
    ),
    min_strength: float = Query(
        0.3,
        ge=0.0,
        le=1.0,
        description="Minimum pathway strength threshold"
    ),
    limit: int = Query(200, ge=1, le=1000, description="Maximum nodes to return"),
):
    """
    Get Neo4j knowledge graph visualization data in D3.js/Cytoscape.js compatible format.

    **Features:**
    - Returns nodes and edges for graph visualization libraries
    - Supports all 11 relationship types with pathway strength
    - Includes decay scores and temporal metadata
    - Optional filtering by document, relationship types, and strength
    - Redis caching for performance

    **11 Relationship Types:**
    - **Hierarchical**: KIND_OF (taxonomy), PART_OF (composition)
    - **Sequential**: PRECEDES (temporal order)
    - **Dependency**: DEPENDS_ON (prerequisites)
    - **Evidential**: SUPPORTS (positive), CONTRADICTS (negative)
    - **Analogical**: ANALOG_TO (metaphors), EXEMPLIFIES (examples)
    - **Implementation**: IMPLEMENTED_BY (code), MAPS_TO (synonyms)
    - **Statistical**: CO_OCCURS_WITH (frequent proximity)

    **Performance:**
    - Target: <500ms for 200 nodes
    - Cached for 10 minutes

    **Example:**
    ```
    GET /api/v1/graph/visualization?depth=3&min_strength=0.5&relationship_types=KIND_OF,PART_OF
    ```

    **Returns:**
    D3.js/Cytoscape.js compatible JSON:
    ```json
    {
      "nodes": [
        {
          "id": "concept-123",
          "label": "Machine Learning",
          "type": "Concept",
          "properties": {
            "pathway_strength": 0.85,
            "decay_score": 0.12,
            "confidence": 0.9
          }
        }
      ],
      "edges": [
        {
          "id": "rel-456",
          "source": "concept-123",
          "target": "concept-789",
          "type": "KIND_OF",
          "strength": 0.85,
          "metadata": {
            "category": "hierarchical",
            "decay_rate": 0.005
          }
        }
      ]
    }
    ```
    """
    start_time = datetime.utcnow()

    # Parse relationship types filter
    rel_types_filter = []
    if relationship_types:
        rel_types_filter = [rt.strip().upper() for rt in relationship_types.split(",")]
        # Validate relationship types
        invalid_types = [rt for rt in rel_types_filter if rt not in ALL_RELATIONSHIP_TYPES]
        if invalid_types:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid relationship types: {', '.join(invalid_types)}. "
                       f"Valid types: {', '.join(ALL_RELATIONSHIP_TYPES)}"
            )
    else:
        rel_types_filter = ALL_RELATIONSHIP_TYPES

    # Generate cache key
    cache_key = (
        f"graph:viz:{document_id or 'all'}:{depth}:"
        f"{','.join(sorted(rel_types_filter))}:{min_strength}:{limit}"
    )

    # Check cache
    cached = await get_cached_visualization(cache_key)
    if cached:
        return JSONResponse(content=cached)

    try:
        driver = get_neo4j_driver()

        # Build base query based on document filter
        if document_id:
            # Start from document and traverse to concepts
            start_pattern = f"""
            MATCH (d:Document {{id: $document_id}})
            MATCH (d)-[:CONTAINS*1..2]->(start)
            """
            params = {"document_id": document_id, "min_strength": min_strength, "limit": limit}
        else:
            # Start from high-confidence concepts
            start_pattern = """
            MATCH (start:Concept)
            WHERE start.confidence >= 0.7
            WITH start
            ORDER BY start.frequency DESC, start.confidence DESC
            LIMIT $limit
            """
            params = {"min_strength": min_strength, "limit": limit}

        # Build relationship type filter
        rel_type_cypher = " OR ".join([f"type(r) = '{rt}'" for rt in rel_types_filter])

        # Main query: get nodes and relationships
        query = f"""
        {start_pattern}

        // Get connected nodes within depth
        CALL {{
            WITH start
            MATCH path = (start)-[r*1..$depth]-(connected)
            WHERE ALL(rel IN relationships(path) WHERE ({rel_type_cypher}) AND rel.strength >= $min_strength)
            RETURN DISTINCT connected, relationships(path) AS rels
            LIMIT $limit
        }}

        // Collect all unique nodes
        WITH collect(DISTINCT start) + collect(DISTINCT connected) AS all_nodes, collect(rels) AS all_rels
        UNWIND all_nodes AS node
        WITH DISTINCT node, all_rels

        // Get node properties
        WITH collect({{
            id: COALESCE(node.id, toString(id(node))),
            label: COALESCE(node.label, node.title, 'Unknown'),
            type: head(labels(node)),
            properties: properties(node)
        }}) AS nodes, all_rels

        // Get relationships between collected nodes
        UNWIND all_rels AS rel_list
        UNWIND rel_list AS r
        WITH nodes, r, startNode(r) AS source, endNode(r) AS target
        WHERE ({rel_type_cypher}) AND r.strength >= $min_strength

        RETURN
            nodes,
            collect(DISTINCT {{
                id: toString(id(r)),
                source: COALESCE(source.id, toString(id(source))),
                target: COALESCE(target.id, toString(id(target))),
                type: type(r),
                strength: r.strength,
                created_at: toString(r.created_at),
                metadata: r.metadata
            }}) AS edges
        """

        async with driver.session() as session:
            result = await session.run(query, {**params, "depth": depth})
            record = await result.single()

            if not record:
                return GraphVisualizationResponse(
                    nodes=[],
                    edges=[],
                    total_nodes=0,
                    total_edges=0,
                    query_time_ms=0.0
                )

            # Parse nodes
            nodes_data = record["nodes"] or []
            nodes = []
            for node_data in nodes_data:
                properties = node_data.get("properties", {})

                # Extract key metrics for visualization
                node_props = {
                    "pathway_strength": properties.get("strength", 0.0),
                    "decay_score": properties.get("decay_score", 0.0),
                    "confidence": properties.get("confidence", 0.0),
                    "frequency": properties.get("frequency", 0),
                    "concept_type": properties.get("concept_type"),
                    "activation_count": properties.get("activation_count", 0),
                }

                nodes.append(
                    GraphNode(
                        id=node_data["id"],
                        label=node_data["label"],
                        type=node_data["type"],
                        properties=node_props
                    )
                )

            # Parse edges
            edges_data = record["edges"] or []
            edges = []
            for edge_data in edges_data:
                metadata = edge_data.get("metadata", {})

                # Add decay and category info
                edge_metadata = {
                    "decay_rate": metadata.get("decay_rate", 0.01),
                    "category": metadata.get("relationship_type_category", "general"),
                    "activation_count": metadata.get("activation_count", 0),
                    "confidence": edge_data.get("confidence", 0.0),
                }

                edges.append(
                    GraphEdge(
                        id=edge_data["id"],
                        source=edge_data["source"],
                        target=edge_data["target"],
                        type=edge_data["type"],
                        strength=edge_data.get("strength", 0.0),
                        created_at=edge_data.get("created_at"),
                        metadata=edge_metadata
                    )
                )

        # Calculate query time
        end_time = datetime.utcnow()
        query_time_ms = (end_time - start_time).total_seconds() * 1000

        response_data = {
            "nodes": [node.dict() for node in nodes],
            "edges": [edge.dict() for edge in edges],
            "total_nodes": len(nodes),
            "total_edges": len(edges),
            "query_time_ms": round(query_time_ms, 2)
        }

        # Cache the result
        await set_cached_visualization(cache_key, response_data)

        logger.info(
            f"Graph visualization: {len(nodes)} nodes, {len(edges)} edges "
            f"({query_time_ms:.2f}ms)"
        )

        return JSONResponse(content=response_data)

    except Exception as e:
        logger.error(f"Graph visualization failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Graph visualization query failed: {str(e)}"
        )


@router.get("/visualization/types")
async def get_relationship_types():
    """
    Get all available relationship types with descriptions.

    **Returns:**
    List of 11 relationship types with categories and decay rates.
    """
    relationship_info = [
        {
            "type": "KIND_OF",
            "category": "hierarchical",
            "description": "Taxonomy/is-a relationship (e.g., Python kind_of Programming Language)",
            "decay_rate": 0.005,
            "initial_strength": 0.9
        },
        {
            "type": "PART_OF",
            "category": "hierarchical",
            "description": "Compositional/has-a relationship (e.g., Chapter part_of Book)",
            "decay_rate": 0.005,
            "initial_strength": 0.9
        },
        {
            "type": "PRECEDES",
            "category": "sequential",
            "description": "Temporal/order relationship (e.g., Planning precedes Implementation)",
            "decay_rate": 0.01,
            "initial_strength": 0.8
        },
        {
            "type": "DEPENDS_ON",
            "category": "dependency",
            "description": "Prerequisite/requirement relationship (e.g., Advanced Math depends_on Basic Math)",
            "decay_rate": 0.01,
            "initial_strength": 0.8
        },
        {
            "type": "SUPPORTS",
            "category": "evidential",
            "description": "Positive evidence relationship (e.g., Study Results supports Hypothesis)",
            "decay_rate": 0.01,
            "initial_strength": 0.7
        },
        {
            "type": "CONTRADICTS",
            "category": "evidential",
            "description": "Negative/conflicting relationship (e.g., New Evidence contradicts Old Theory)",
            "decay_rate": 0.01,
            "initial_strength": 0.7
        },
        {
            "type": "ANALOG_TO",
            "category": "analogical",
            "description": "Metaphor/similarity relationship (e.g., Brain analog_to Computer)",
            "decay_rate": 0.02,
            "initial_strength": 0.6
        },
        {
            "type": "EXEMPLIFIES",
            "category": "analogical",
            "description": "Example/instance relationship (e.g., Tesla Model 3 exemplifies Electric Vehicle)",
            "decay_rate": 0.02,
            "initial_strength": 0.6
        },
        {
            "type": "IMPLEMENTED_BY",
            "category": "implementation",
            "description": "Code/pattern implementation relationship (e.g., Sorting Algorithm implemented_by QuickSort)",
            "decay_rate": 0.005,
            "initial_strength": 0.8
        },
        {
            "type": "MAPS_TO",
            "category": "implementation",
            "description": "Synonym/alias relationship (e.g., ML maps_to Machine Learning)",
            "decay_rate": 0.005,
            "initial_strength": 0.8
        },
        {
            "type": "CO_OCCURS_WITH",
            "category": "statistical",
            "description": "Frequent proximity relationship (e.g., Machine co_occurs_with Learning)",
            "decay_rate": 0.03,
            "initial_strength": 0.5
        }
    ]

    return JSONResponse(content={"relationship_types": relationship_info, "total": len(relationship_info)})


@router.get("/visualization/health")
async def visualization_health_check():
    """Health check for graph visualization endpoint"""
    try:
        driver = get_neo4j_driver()
        async with driver.session() as session:
            # Test query
            result = await session.run("MATCH (n) RETURN count(n) as count LIMIT 1")
            record = await result.single()
            node_count = record["count"] if record else 0

        redis = await get_redis_client()
        await redis.ping()
        await redis.close()

        return JSONResponse(
            content={
                "status": "healthy",
                "neo4j": "connected",
                "redis": "connected",
                "sample_node_count": node_count,
                "supported_relationship_types": len(ALL_RELATIONSHIP_TYPES)
            }
        )
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "error": str(e)
            }
        )
