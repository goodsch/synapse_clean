# Database Infrastructure Configuration Summary

**Sprint 3 - Database Infrastructure Setup**
**Issue**: SYNAP-30 - Missing Database Configuration
**Status**: ✓ Complete
**Date**: September 29, 2025

## Overview

All 4 required databases have been successfully configured, tested, and are running with connection pooling enabled.

## Database Status

### 1. PostgreSQL (Structured Data)
- **Status**: ✓ Running and healthy
- **Port**: 5432
- **Database**: synapse
- **User**: cortex
- **Connection Pool**: 2-20 connections, 30s idle timeout
- **Docker Container**: `cortex-postgres-1`
- **Health Check**: `GET /api/health/postgres`

### 2. Neo4j (Knowledge Graph)
- **Status**: ✓ Running and healthy
- **Ports**: 7474 (HTTP), 7687 (Bolt)
- **Database**: neo4j
- **User**: neo4j
- **Connection Pool**: Max 50 connections, 1 hour lifetime
- **Docker Container**: `cortex-neo4j-1`
- **Health Check**: `GET /api/health/neo4j`
- **Browser**: http://localhost:7474

### 3. Redis (Caching & Sessions)
- **Status**: ✓ Running and healthy
- **Port**: 6380 (non-standard to avoid conflicts)
- **DB**: 0
- **Features**: Pub/sub support, automatic reconnection
- **Docker Container**: `cortex-redis-1`
- **Health Check**: `GET /api/health/redis`

### 4. Qdrant (Vector Database)
- **Status**: ✓ Running and operational
- **Ports**: 6335 (REST), 6336 (gRPC)
- **Collection**: synapse_embeddings
- **Vector Size**: 768 dimensions
- **Distance Metric**: Cosine similarity
- **Docker Container**: `cortex-qdrant-1`
- **Health Check**: `GET /api/health/qdrant`

## Configuration Files

### Environment Configuration
- **File**: `/home/chris/dev/projects/claude/synapse/.env`
- Contains all database connection strings and pooling parameters

### Connection Pool Modules

1. **PostgreSQL Pool** (`src/database/pools/postgres-pool.js`)
   - Connection pooling with pg driver
   - Transaction support
   - Query metrics tracking
   - Health checks

2. **Neo4j Pool** (`src/database/pools/neo4j-pool.js`)
   - Session management
   - Read/write query separation
   - Transaction support
   - Connection lifecycle management

3. **Redis Pool** (`src/database/pools/redis-pool.js`)
   - Main client + subscriber client
   - Key-value operations
   - Pub/sub support
   - Automatic reconnection

4. **Qdrant Client** (`src/database/pools/qdrant-pool.js`)
   - Vector search operations
   - Collection management
   - Point upsert/delete
   - Scroll and count operations

### Unified Manager
- **File**: `src/database/pools/index.js`
- Manages all database pools
- Provides unified health checks
- Handles initialization and cleanup

## Health Check Endpoints

All endpoints return JSON with status information:

- `GET /api/health` - Overall system health
- `GET /api/health/databases` - All databases status
- `GET /api/health/postgres` - PostgreSQL specific
- `GET /api/health/neo4j` - Neo4j specific
- `GET /api/health/redis` - Redis specific
- `GET /api/health/qdrant` - Qdrant specific
- `GET /api/health/stats` - Connection pool statistics
- `GET /api/health/ready` - Kubernetes readiness probe
- `GET /api/health/live` - Kubernetes liveness probe

## Test Results

All connection tests passed successfully:

```
✓ PostgreSQL query: SELECT NOW() successful
✓ Neo4j query: RETURN datetime() successful
✓ Redis operations: SET/GET/DELETE successful
✓ Qdrant operations: Collection count successful
```

### Test Script
- **File**: `src/database/test-connections.js`
- Run with: `node src/database/test-connections.js`
- Tests all 4 databases with basic operations
- Provides detailed health and statistics output

## Usage Examples

### Initialize All Pools

```javascript
const { databasePools } = require('./src/database/pools');

// Initialize all databases
await databasePools.initializeAll();

// Check health
const health = await databasePools.healthCheckAll();
console.log('Database status:', health.overall);
```

### PostgreSQL Queries

```javascript
const postgres = databasePools.getPostgres();

// Simple query
const result = await postgres.query('SELECT * FROM users WHERE id = $1', [userId]);

// Transaction
await postgres.transaction(async (client) => {
  await client.query('INSERT INTO entities...');
  await client.query('INSERT INTO relationships...');
});
```

### Neo4j Queries

```javascript
const neo4j = databasePools.getNeo4j();

// Read query
const results = await neo4j.read('MATCH (n:Entity) RETURN n LIMIT 10');

// Write query
await neo4j.write('CREATE (n:Entity {name: $name})', { name: 'Test' });
```

### Redis Operations

```javascript
const redis = databasePools.getRedis();

// Set/get with TTL
await redis.set('key', { data: 'value' }, 3600);
const value = await redis.get('key');

// Counter
await redis.incr('page_views');
```

### Qdrant Operations

```javascript
const qdrant = databasePools.getQdrant();

// Upsert embeddings
await qdrant.upsert([{
  id: 'doc1',
  vector: [0.1, 0.2, ...], // 768 dimensions
  payload: { text: 'Document text' }
}]);

// Search
const results = await qdrant.search(queryVector, {
  limit: 10,
  scoreThreshold: 0.7
});
```

## Docker Commands

### Start All Databases
```bash
cd src/cortex
docker compose up -d postgres neo4j redis qdrant
```

### Check Status
```bash
docker compose ps
```

### View Logs
```bash
docker logs cortex-postgres-1
docker logs cortex-neo4j-1
docker logs cortex-redis-1
docker logs cortex-qdrant-1
```

### Stop All
```bash
docker compose down
```

## Connection Pooling Configuration

### PostgreSQL
- **Min Connections**: 2
- **Max Connections**: 20
- **Idle Timeout**: 30 seconds
- **Connection Timeout**: 5 seconds
- **Max Uses**: 7500 queries per connection

### Neo4j
- **Max Pool Size**: 50 connections
- **Max Lifetime**: 3600 seconds (1 hour)
- **Acquisition Timeout**: 60 seconds

### Redis
- **Max Retries**: 3 per request
- **Connect Timeout**: 5 seconds
- **Reconnection**: Automatic with backoff

### Qdrant
- **Timeout**: 30 seconds
- **Protocol**: REST API
- **Connection**: HTTP keep-alive

## Performance Metrics

Each pool tracks:
- Query/command counts
- Error counts
- Connection/session counts
- Response times
- Pool utilization

Access via:
```javascript
const stats = databasePools.getAllStats();
```

## Next Steps

Database infrastructure is ready. Teams can now:

1. **Backend Team**: Access databases via the unified pools manager
2. **API Team**: Use health endpoints for monitoring
3. **Frontend Team**: Query data through Cortex API
4. **DevOps**: Set up monitoring and alerting on health endpoints
5. **Testing Team**: Run integration tests with real databases

## Files Created/Modified

### New Files
- `/home/chris/dev/projects/claude/synapse/.env`
- `/home/chris/dev/projects/claude/synapse/src/database/pools/postgres-pool.js`
- `/home/chris/dev/projects/claude/synapse/src/database/pools/neo4j-pool.js`
- `/home/chris/dev/projects/claude/synapse/src/database/pools/redis-pool.js`
- `/home/chris/dev/projects/claude/synapse/src/database/pools/qdrant-pool.js`
- `/home/chris/dev/projects/claude/synapse/src/database/pools/index.js`
- `/home/chris/dev/projects/claude/synapse/src/api/routes/health.js`
- `/home/chris/dev/projects/claude/synapse/src/database/test-connections.js`

### Modified Files
- `/home/chris/dev/projects/claude/synapse/src/cortex/docker-compose.yml` - Fixed Neo4j version, adjusted ports
- `/home/chris/dev/projects/claude/synapse/package.json` - Added dotenv dependency

## Troubleshooting

### Port Conflicts
- Redis uses port 6380 (not 6379) to avoid local Redis
- Qdrant uses ports 6335/6336 (not 6333/6334) to avoid other Qdrant instances

### Connection Issues
1. Ensure Docker containers are running: `docker compose ps`
2. Check container logs: `docker logs <container-name>`
3. Verify .env configuration matches running containers
4. Run test script: `node src/database/test-connections.js`

### Health Check Failures
- PostgreSQL: Check credentials, database exists
- Neo4j: Verify Bolt port 7687 accessible, APOC plugin loaded
- Redis: Confirm port 6380, no password required
- Qdrant: Check port 6335, collection auto-created

## Related Documentation

- [Docker Compose Configuration](../src/cortex/docker-compose.yml)
- [Environment Variables](../.env)
- [Health Check Routes](../src/api/routes/health.js)
- [Test Script](../src/database/test-connections.js)

---

**Configuration completed by**: Database Infrastructure Specialist
**Plane Issue**: [SYNAP-30](http://192.168.86.60:8887/synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13/issues/726051ab-3ac3-4076-ac6e-6e7af90a15c0)
**Status**: ✓ Complete and operational