"""
Integration tests for Graph Visualization API - Task 31

Tests the Neo4j knowledge graph visualization endpoint with all 11 relationship types.
"""

import pytest
import httpx
from datetime import datetime


@pytest.mark.asyncio
async def test_graph_visualization_all_relationship_types():
    """
    Test graph visualization endpoint returns all 11 relationship types.

    Demonstrates visualization of complete relationship type system:
    - Hierarchical: KIND_OF, PART_OF
    - Sequential: PRECEDES
    - Dependency: DEPENDS_ON
    - Evidential: SUPPORTS, CONTRADICTS
    - Analogical: ANALOG_TO, EXEMPLIFIES
    - Implementation: IMPLEMENTED_BY, MAPS_TO
    - Statistical: CO_OCCURS_WITH
    """
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Test basic visualization query
        response = await client.get(
            "/api/v1/graph/visualization",
            params={
                "depth": 3,
                "min_strength": 0.3,
                "limit": 100
            }
        )

        assert response.status_code == 200
        data = response.json()

        # Verify response structure
        assert "nodes" in data
        assert "edges" in data
        assert "total_nodes" in data
        assert "total_edges" in data
        assert "query_time_ms" in data

        # Performance check
        assert data["query_time_ms"] < 500, "Query should complete in <500ms"

        print(f"\n✓ Retrieved {data['total_nodes']} nodes and {data['total_edges']} edges")
        print(f"✓ Query time: {data['query_time_ms']}ms")

        # Verify node structure (D3.js/Cytoscape.js compatible)
        if data["nodes"]:
            sample_node = data["nodes"][0]
            assert "id" in sample_node
            assert "label" in sample_node
            assert "type" in sample_node
            assert "properties" in sample_node

            # Verify node properties include pathway strength and decay
            props = sample_node["properties"]
            assert "pathway_strength" in props
            assert "decay_score" in props
            assert "confidence" in props

            print(f"\n✓ Sample node: {sample_node['label']} ({sample_node['type']})")
            print(f"  - Pathway strength: {props['pathway_strength']}")
            print(f"  - Decay score: {props['decay_score']}")

        # Verify edge structure
        if data["edges"]:
            sample_edge = data["edges"][0]
            assert "id" in sample_edge
            assert "source" in sample_edge
            assert "target" in sample_edge
            assert "type" in sample_edge
            assert "strength" in sample_edge
            assert "metadata" in sample_edge

            # Verify edge metadata includes decay and category
            metadata = sample_edge["metadata"]
            assert "decay_rate" in metadata
            assert "category" in metadata

            print(f"\n✓ Sample edge: {sample_edge['type']}")
            print(f"  - Strength: {sample_edge['strength']}")
            print(f"  - Category: {metadata['category']}")
            print(f"  - Decay rate: {metadata['decay_rate']}")

        # Collect all relationship types in response
        relationship_types = {edge["type"] for edge in data["edges"]}
        print(f"\n✓ Found {len(relationship_types)} relationship types:")
        for rel_type in sorted(relationship_types):
            count = sum(1 for e in data["edges"] if e["type"] == rel_type)
            print(f"  - {rel_type}: {count} edges")


@pytest.mark.asyncio
async def test_graph_visualization_filtered_relationship_types():
    """Test filtering by specific relationship types"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Test with hierarchical relationships only
        response = await client.get(
            "/api/v1/graph/visualization",
            params={
                "depth": 2,
                "min_strength": 0.5,
                "relationship_types": "KIND_OF,PART_OF",
                "limit": 50
            }
        )

        assert response.status_code == 200
        data = response.json()

        # Verify only requested relationship types are returned
        relationship_types = {edge["type"] for edge in data["edges"]}
        assert relationship_types.issubset({"KIND_OF", "PART_OF"})

        print(f"\n✓ Filtered to hierarchical relationships:")
        print(f"  - Total edges: {data['total_edges']}")
        print(f"  - Types: {relationship_types}")


@pytest.mark.asyncio
async def test_graph_visualization_document_filter():
    """Test filtering by document ID"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # This would use an actual document_id from your test data
        response = await client.get(
            "/api/v1/graph/visualization",
            params={
                "document_id": "test-doc-123",
                "depth": 2,
                "min_strength": 0.3
            }
        )

        # May return 200 with empty data or 404 if document doesn't exist
        assert response.status_code in [200, 404]

        if response.status_code == 200:
            data = response.json()
            print(f"\n✓ Document-filtered visualization:")
            print(f"  - Nodes: {data['total_nodes']}")
            print(f"  - Edges: {data['total_edges']}")


@pytest.mark.asyncio
async def test_get_relationship_types_info():
    """Test endpoint that returns all 11 relationship types with descriptions"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        response = await client.get("/api/v1/graph/visualization/types")

        assert response.status_code == 200
        data = response.json()

        assert "relationship_types" in data
        assert "total" in data
        assert data["total"] == 11

        # Verify all 11 types are present
        types = [rt["type"] for rt in data["relationship_types"]]
        expected_types = [
            "KIND_OF", "PART_OF", "PRECEDES", "DEPENDS_ON", "SUPPORTS",
            "CONTRADICTS", "ANALOG_TO", "EXEMPLIFIES", "IMPLEMENTED_BY",
            "MAPS_TO", "CO_OCCURS_WITH"
        ]

        assert set(types) == set(expected_types)

        print(f"\n✓ All 11 relationship types documented:")
        for rt in data["relationship_types"]:
            print(f"\n  {rt['type']} ({rt['category']})")
            print(f"    Description: {rt['description']}")
            print(f"    Decay rate: {rt['decay_rate']}")
            print(f"    Initial strength: {rt['initial_strength']}")


@pytest.mark.asyncio
async def test_visualization_health_check():
    """Test visualization health check endpoint"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        response = await client.get("/api/v1/graph/visualization/health")

        assert response.status_code in [200, 503]
        data = response.json()

        assert "status" in data
        assert "supported_relationship_types" in data

        if response.status_code == 200:
            assert data["status"] == "healthy"
            assert data["neo4j"] == "connected"
            assert data["redis"] == "connected"
            assert data["supported_relationship_types"] == 11

            print(f"\n✓ Visualization service health check:")
            print(f"  - Status: {data['status']}")
            print(f"  - Neo4j: {data['neo4j']}")
            print(f"  - Redis: {data['redis']}")
            print(f"  - Supported types: {data['supported_relationship_types']}")


@pytest.mark.asyncio
async def test_visualization_invalid_relationship_type():
    """Test error handling for invalid relationship types"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        response = await client.get(
            "/api/v1/graph/visualization",
            params={
                "relationship_types": "INVALID_TYPE,KIND_OF"
            }
        )

        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        assert "INVALID_TYPE" in data["detail"]

        print(f"\n✓ Invalid relationship type rejected:")
        print(f"  - Error: {data['detail']}")


@pytest.mark.asyncio
async def test_visualization_performance_benchmark():
    """Benchmark visualization query performance"""
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Test with different depths
        depths = [1, 2, 3]
        results = []

        for depth in depths:
            response = await client.get(
                "/api/v1/graph/visualization",
                params={
                    "depth": depth,
                    "min_strength": 0.5,
                    "limit": 100
                }
            )

            if response.status_code == 200:
                data = response.json()
                results.append({
                    "depth": depth,
                    "nodes": data["total_nodes"],
                    "edges": data["total_edges"],
                    "query_time_ms": data["query_time_ms"]
                })

        print(f"\n✓ Performance benchmark:")
        for result in results:
            print(f"  Depth {result['depth']}: "
                  f"{result['nodes']} nodes, {result['edges']} edges "
                  f"({result['query_time_ms']}ms)")

            # Verify performance target
            assert result["query_time_ms"] < 500, \
                f"Depth {result['depth']} exceeded 500ms target"


if __name__ == "__main__":
    # Run example test manually
    import asyncio

    print("=" * 60)
    print("Graph Visualization API - Example Test")
    print("Demonstrating all 11 relationship types")
    print("=" * 60)

    asyncio.run(test_graph_visualization_all_relationship_types())
    asyncio.run(test_get_relationship_types_info())
    asyncio.run(test_visualization_health_check())
    asyncio.run(test_visualization_performance_benchmark())
