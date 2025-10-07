# ADR-001: Multi-Database Architecture Pattern

## Status
**Accepted** - 2025-09-11

## Context

Synapse requires diverse data storage capabilities to support its neural text processing workflow:

1. **Structured Metadata** - Document metadata, user accounts, processing status
2. **Graph Relationships** - Complex concept relationships and hierarchical taxonomies
3. **Vector Embeddings** - High-performance semantic search and similarity matching
4. **Caching/Real-time** - Session state, job queues, and performance optimization

A single database cannot efficiently handle all these requirements with optimal performance.

## Decision

We will implement a **polyglot persistence architecture** using four specialized databases:

### 1. PostgreSQL (Primary Metadata Store)
- **Purpose**: Structured data, ACID transactions, complex queries
- **Use Cases**: 
  - Document metadata and processing status
  - User accounts, permissions, and preferences
  - System configuration and audit logs
  - Financial/billing data (future)

### 2. Neo4j (Knowledge Graph Database)
- **Purpose**: Graph relationships and network analysis
- **Use Cases**:
  - 11 relationship types between concepts
  - Hierarchical taxonomy structure (15 layers)
  - Cross-document connections and citations
  - Graph algorithms for insight discovery

### 3. Qdrant (Vector Database)
- **Purpose**: High-performance vector operations
- **Use Cases**:
  - Semantic embeddings storage and search
  - Similarity matching and recommendations
  - Clustering and classification
  - Neural pathway vector representations

### 4. Redis (Cache and Real-time Store)
- **Purpose**: High-speed caching and real-time operations
- **Use Cases**:
  - Session management and user state
  - Background job queues (Celery/Bull)
  - Real-time collaboration features
  - Performance caching and rate limiting

## Architecture Pattern

```python
# Database Manager Pattern
class DatabaseManager:
    def __init__(self):
        self.pg_pool = PostgreSQLPool()
        self.neo4j_driver = Neo4jDriver()
        self.qdrant_client = QdrantClient()
        self.redis_client = RedisClient()
    
    async def store_document(self, document: Document):
        """Coordinated storage across databases"""
        # 1. Store metadata in PostgreSQL
        doc_id = await self.pg_pool.execute(
            "INSERT INTO documents (...) VALUES (...)"
        )
        
        # 2. Store concepts and relationships in Neo4j
        await self.neo4j_driver.execute_cypher(
            "CREATE (d:Document {id: $doc_id, ...})", 
            doc_id=doc_id
        )
        
        # 3. Store embeddings in Qdrant
        await self.qdrant_client.upsert(
            collection_name="documents",
            points=[{"id": doc_id, "vector": embeddings}]
        )
        
        # 4. Cache for quick access
        await self.redis_client.setex(
            f"doc:{doc_id}", 3600, document.json()
        )
```

## Consequences

### Positive
1. **Optimal Performance**: Each database optimized for specific use cases
2. **Scalability**: Independent scaling of different data types
3. **Flexibility**: Can evolve databases independently
4. **Reliability**: Failure isolation between storage systems
5. **Query Efficiency**: Native query languages (SQL, Cypher, Vector Search)

### Negative
1. **Complexity**: Multiple connection pools and health monitoring
2. **Consistency**: Eventual consistency between systems
3. **Operational Overhead**: Multiple backup and maintenance procedures
4. **Transaction Coordination**: No distributed transactions
5. **Development Complexity**: Multiple database expertise required

### Mitigation Strategies

1. **Connection Pooling**: Implement connection pools for all databases
```python
# Connection Pool Configuration
DATABASES = {
    "postgresql": {
        "min_connections": 5,
        "max_connections": 20,
        "connection_timeout": 30,
        "health_check_interval": 60
    },
    "neo4j": {
        "max_connection_pool_size": 50,
        "connection_acquisition_timeout": 30,
        "max_transaction_retry_time": 30
    }
}
```

2. **Health Monitoring**: Continuous health checks for all systems
```python
async def health_check():
    return {
        "postgresql": await check_postgresql_health(),
        "neo4j": await check_neo4j_health(),
        "qdrant": await check_qdrant_health(),
        "redis": await check_redis_health()
    }
```

3. **Eventual Consistency**: Design for eventual consistency patterns
```python
class EventualConsistencyManager:
    async def handle_document_update(self, doc_id: str):
        """Propagate updates across all databases"""
        tasks = [
            self.update_postgresql(doc_id),
            self.update_neo4j(doc_id),
            self.update_qdrant(doc_id),
            self.invalidate_redis_cache(doc_id)
        ]
        await asyncio.gather(*tasks, return_exceptions=True)
```

4. **Data Synchronization**: Background sync processes
```python
@periodic_task(run_every=timedelta(minutes=5))
async def sync_databases():
    """Ensure data consistency across databases"""
    await sync_postgresql_to_neo4j()
    await validate_vector_embeddings()
    await cleanup_stale_cache_entries()
```

## Implementation Guidelines

### 1. Database Abstraction Layer
```python
from abc import ABC, abstractmethod

class DatabaseAdapter(ABC):
    @abstractmethod
    async def connect(self) -> bool:
        pass
    
    @abstractmethod
    async def health_check(self) -> dict:
        pass
    
    @abstractmethod
    async def close(self):
        pass

class PostgreSQLAdapter(DatabaseAdapter):
    # Implementation for PostgreSQL operations
    pass
```

### 2. Transaction Coordination
```python
class TransactionCoordinator:
    """Coordinate operations across multiple databases"""
    
    async def execute_distributed_operation(self, operation):
        """Execute operation with compensation pattern"""
        compensations = []
        
        try:
            # Execute operation steps
            for step in operation.steps:
                result = await step.execute()
                compensations.append(step.compensation)
        except Exception as e:
            # Execute compensations in reverse order
            for compensation in reversed(compensations):
                await compensation.execute()
            raise
```

### 3. Performance Monitoring
```python
class DatabaseMetrics:
    def __init__(self):
        self.connection_pool_stats = {}
        self.query_performance = {}
        self.error_rates = {}
    
    async def collect_metrics(self):
        """Collect performance metrics from all databases"""
        return {
            "postgresql": await self.collect_postgresql_metrics(),
            "neo4j": await self.collect_neo4j_metrics(),
            "qdrant": await self.collect_qdrant_metrics(),
            "redis": await self.collect_redis_metrics()
        }
```

## Performance Considerations

### Connection Pool Sizing
- **PostgreSQL**: 10-20 connections per application instance
- **Neo4j**: 20-50 connections for graph operations
- **Qdrant**: 5-10 connections for vector operations
- **Redis**: 10-20 connections for caching operations

### Query Optimization
- Use prepared statements for PostgreSQL
- Optimize Cypher queries with proper indexing
- Batch vector operations in Qdrant
- Use Redis pipelines for bulk operations

### Caching Strategy
```python
class CachingStrategy:
    """Multi-level caching across databases"""
    
    async def get_document(self, doc_id: str) -> Document:
        # Level 1: Redis cache
        cached = await self.redis.get(f"doc:{doc_id}")
        if cached:
            return Document.parse_raw(cached)
        
        # Level 2: PostgreSQL with Neo4j joins
        doc = await self.fetch_document_with_relationships(doc_id)
        
        # Cache result
        await self.redis.setex(f"doc:{doc_id}", 3600, doc.json())
        return doc
```

## Migration Strategy

### Phase 1: Core Infrastructure (Current)
- PostgreSQL for metadata
- Basic Neo4j integration
- Redis for caching

### Phase 2: Vector Integration
- Add Qdrant for semantic search
- Migrate embedding storage
- Implement vector similarity features

### Phase 3: Optimization
- Connection pool optimization
- Advanced caching strategies
- Performance monitoring dashboard

### Phase 4: Scaling
- Database sharding strategies
- Read replicas for PostgreSQL
- Neo4j clustering for high availability

## Testing Strategy

```python
class DatabaseIntegrationTests:
    """Test suite for multi-database operations"""
    
    async def test_distributed_transaction(self):
        """Test coordinated operations across databases"""
        # Create test document
        doc = await self.create_test_document()
        
        # Verify in all databases
        assert await self.verify_postgresql(doc.id)
        assert await self.verify_neo4j(doc.id)
        assert await self.verify_qdrant(doc.id)
        assert await self.verify_redis(doc.id)
    
    async def test_failure_recovery(self):
        """Test failure scenarios and recovery"""
        # Simulate database failures
        await self.simulate_postgresql_failure()
        
        # Verify graceful degradation
        result = await self.attempt_operation()
        assert result.status == "partial_success"
```

## Related Decisions
- [ADR-002: Neural Pathway Storage Strategy](./002-neural-pathway-storage.md)
- [ADR-003: Real-time Synchronization Architecture](./003-realtime-sync.md)
- [ADR-004: Vector Search Implementation](./004-vector-search.md)