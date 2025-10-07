"""
Database Test Fixtures

Provides test data creation utilities for:
- PostgreSQL (async)
- Qdrant (vector collections)
- Neo4j (knowledge graphs with relationship types)
"""

from typing import List, Dict, Any
from uuid import uuid4
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct


# ==================== PostgreSQL Test Data ====================

async def create_test_postgres_db(session: AsyncSession):
    """Create test PostgreSQL database with sample data"""

    # Create test documents
    test_documents = [
        {
            "id": str(uuid4()),
            "title": "Neural Networks Basics",
            "content": "Introduction to neural networks and deep learning.",
            "source": "test",
            "source_id": "test_doc_1",
            "created_at": datetime.utcnow(),
            "metadata": {"tags": ["ai", "ml"]}
        },
        {
            "id": str(uuid4()),
            "title": "Knowledge Graphs",
            "content": "Understanding knowledge graph structures.",
            "source": "test",
            "source_id": "test_doc_2",
            "created_at": datetime.utcnow(),
            "metadata": {"tags": ["graph", "knowledge"]}
        }
    ]

    # Insert documents (adjust based on actual schema)
    for doc in test_documents:
        await session.execute(
            text("""
                INSERT INTO documents (id, title, content, source, source_id, created_at, metadata)
                VALUES (:id, :title, :content, :source, :source_id, :created_at, :metadata)
            """),
            doc
        )

    # Create test search logs
    test_logs = [
        {
            "id": str(uuid4()),
            "query": "neural networks",
            "user_id": str(uuid4()),
            "session_id": f"session_{uuid4().hex[:8]}",
            "results_count": 10,
            "response_time_ms": 150.0,
            "created_at": datetime.utcnow()
        },
        {
            "id": str(uuid4()),
            "query": "knowledge graphs",
            "user_id": str(uuid4()),
            "session_id": f"session_{uuid4().hex[:8]}",
            "results_count": 5,
            "response_time_ms": 120.0,
            "created_at": datetime.utcnow()
        }
    ]

    for log in test_logs:
        await session.execute(
            text("""
                INSERT INTO search_logs (id, query, user_id, session_id, results_count, response_time_ms, created_at)
                VALUES (:id, :query, :user_id, :session_id, :results_count, :response_time_ms, :created_at)
            """),
            log
        )


async def create_test_user_data(session: AsyncSession):
    """Create test user data"""
    test_users = [
        {
            "id": str(uuid4()),
            "username": "test_user_1",
            "email": "user1@test.com",
            "created_at": datetime.utcnow()
        },
        {
            "id": str(uuid4()),
            "username": "test_user_2",
            "email": "user2@test.com",
            "created_at": datetime.utcnow()
        }
    ]

    for user in test_users:
        await session.execute(
            text("""
                INSERT INTO users (id, username, email, created_at)
                VALUES (:id, :username, :email, :created_at)
            """),
            user
        )


# ==================== Qdrant Test Data ====================

async def create_test_qdrant_collection(
    client: AsyncQdrantClient,
    collection_name: str,
    vector_size: int = 384
):
    """Create test Qdrant collection with sample vectors"""

    # Create collection
    await client.create_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(
            size=vector_size,
            distance=Distance.COSINE
        )
    )

    # Insert sample vectors
    points = [
        PointStruct(
            id=str(uuid4()),
            vector=[0.1] * vector_size,
            payload={
                "title": "Test Document 1",
                "content": "This is test content for vector search.",
                "source": "test",
                "tags": ["ai", "ml"]
            }
        ),
        PointStruct(
            id=str(uuid4()),
            vector=[0.2] * vector_size,
            payload={
                "title": "Test Document 2",
                "content": "This is another test document.",
                "source": "test",
                "tags": ["graph", "knowledge"]
            }
        ),
        PointStruct(
            id=str(uuid4()),
            vector=[0.15] * vector_size,
            payload={
                "title": "Test Document 3",
                "content": "Neural networks and deep learning.",
                "source": "test",
                "tags": ["neural", "deep-learning"]
            }
        )
    ]

    await client.upsert(
        collection_name=collection_name,
        points=points
    )


async def create_test_multi_collection(client: AsyncQdrantClient):
    """Create multiple test collections"""
    collections = ["test_chunks", "test_documents", "test_concepts"]

    for collection_name in collections:
        await create_test_qdrant_collection(client, collection_name)


# ==================== Neo4j Test Data ====================

async def create_test_neo4j_graph(session):
    """Create test Neo4j graph with 11 relationship types"""

    # Create test concept nodes
    concepts = [
        {"id": "concept_1", "name": "Neural Networks", "type": "technology"},
        {"id": "concept_2", "name": "Deep Learning", "type": "technology"},
        {"id": "concept_3", "name": "Machine Learning", "type": "technology"},
        {"id": "concept_4", "name": "Supervised Learning", "type": "technique"},
        {"id": "concept_5", "name": "Unsupervised Learning", "type": "technique"}
    ]

    for concept in concepts:
        await session.run(
            """
            CREATE (c:TestNode:Concept {
                id: $id,
                name: $name,
                type: $type,
                created_at: datetime()
            })
            """,
            **concept
        )

    # Create relationships with all 11 types
    relationships = [
        # Hierarchical relationships
        {
            "source": "concept_2",
            "target": "concept_3",
            "type": "kind_of",
            "strength": 0.9,
            "decay_rate": 0.005
        },
        {
            "source": "concept_4",
            "target": "concept_3",
            "type": "part_of",
            "strength": 0.85,
            "decay_rate": 0.005
        },

        # Sequential relationships
        {
            "source": "concept_4",
            "target": "concept_2",
            "type": "precedes",
            "strength": 0.7,
            "decay_rate": 0.01
        },

        # Dependency relationships
        {
            "source": "concept_2",
            "target": "concept_3",
            "type": "depends_on",
            "strength": 0.8,
            "decay_rate": 0.01
        },

        # Evidential relationships
        {
            "source": "concept_1",
            "target": "concept_2",
            "type": "supports",
            "strength": 0.9,
            "decay_rate": 0.01
        },

        # Analogical relationships
        {
            "source": "concept_4",
            "target": "concept_5",
            "type": "analog_to",
            "strength": 0.6,
            "decay_rate": 0.02
        },
        {
            "source": "concept_1",
            "target": "concept_2",
            "type": "exemplifies",
            "strength": 0.75,
            "decay_rate": 0.02
        },

        # Implementation relationships
        {
            "source": "concept_1",
            "target": "concept_3",
            "type": "implemented_by",
            "strength": 0.85,
            "decay_rate": 0.005
        },

        # Statistical relationships
        {
            "source": "concept_1",
            "target": "concept_3",
            "type": "co_occurs_with",
            "strength": 0.5,
            "decay_rate": 0.03
        }
    ]

    for rel in relationships:
        await session.run(
            f"""
            MATCH (source:TestNode {{id: $source}})
            MATCH (target:TestNode {{id: $target}})
            CREATE (source)-[r:{rel['type'].upper()} {{
                strength: $strength,
                decay_rate: $decay_rate,
                created_at: datetime(),
                last_accessed: datetime()
            }}]->(target)
            """,
            **rel
        )


async def create_test_pathway_graph(session):
    """Create test neural pathway graph"""

    # Create pathway nodes
    pathways = [
        {
            "id": "pathway_1",
            "strength": 0.9,
            "access_count": 10,
            "last_accessed": datetime.utcnow().isoformat()
        },
        {
            "id": "pathway_2",
            "strength": 0.7,
            "access_count": 5,
            "last_accessed": datetime.utcnow().isoformat()
        }
    ]

    for pathway in pathways:
        await session.run(
            """
            CREATE (p:TestNode:Pathway {
                id: $id,
                strength: $strength,
                access_count: $access_count,
                last_accessed: datetime($last_accessed)
            })
            """,
            **pathway
        )

    # Create pathway connections
    await session.run(
        """
        MATCH (p1:Pathway {id: 'pathway_1'})
        MATCH (p2:Pathway {id: 'pathway_2'})
        CREATE (p1)-[:STRENGTHENS {weight: 0.8}]->(p2)
        """
    )
