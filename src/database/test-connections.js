/**
 * Database Connections Test Script
 * Tests all database connections and pooling configurations
 */

require('dotenv').config();
const { databasePools } = require('./pools');

async function testConnections() {
  console.log('='.repeat(60));
  console.log('Testing Database Connections');
  console.log('='.repeat(60));
  console.log('');

  try {
    // Initialize all pools
    console.log('Initializing database pools...\n');
    await databasePools.initializeAll();

    console.log('');
    console.log('-'.repeat(60));
    console.log('HEALTH CHECKS');
    console.log('-'.repeat(60));
    console.log('');

    // Health check all
    const health = await databasePools.healthCheckAll();

    console.log(`Overall Status: ${health.overall.toUpperCase()}`);
    console.log(`Timestamp: ${health.timestamp}`);
    console.log('');

    // PostgreSQL
    console.log('PostgreSQL:');
    console.log(`  Status: ${health.databases.postgres?.status || 'N/A'}`);
    console.log(`  Connected: ${health.databases.postgres?.connected || false}`);
    console.log(`  Pool Size: ${health.databases.postgres?.poolSize || 0}`);
    console.log(`  Idle Connections: ${health.databases.postgres?.idleConnections || 0}`);
    console.log(`  Response Time: ${health.databases.postgres?.responseTime || 0}ms`);
    console.log('');

    // Neo4j
    console.log('Neo4j:');
    console.log(`  Status: ${health.databases.neo4j?.status || 'N/A'}`);
    console.log(`  Connected: ${health.databases.neo4j?.connected || false}`);
    console.log(`  Response Time: ${health.databases.neo4j?.responseTime || 0}ms`);
    console.log('');

    // Redis
    console.log('Redis:');
    console.log(`  Status: ${health.databases.redis?.status || 'N/A'}`);
    console.log(`  Connected: ${health.databases.redis?.connected || false}`);
    console.log(`  Total Connections: ${health.databases.redis?.totalConnections || 0}`);
    console.log(`  Total Commands: ${health.databases.redis?.totalCommands || 0}`);
    console.log(`  Response Time: ${health.databases.redis?.responseTime || 0}ms`);
    console.log('');

    // Qdrant
    console.log('Qdrant:');
    console.log(`  Status: ${health.databases.qdrant?.status || 'N/A'}`);
    console.log(`  Connected: ${health.databases.qdrant?.connected || false}`);
    console.log(`  Collection: ${health.databases.qdrant?.collection || 'N/A'}`);
    console.log(`  Points Count: ${health.databases.qdrant?.pointsCount || 0}`);
    console.log(`  Response Time: ${health.databases.qdrant?.responseTime || 0}ms`);
    console.log('');

    console.log('-'.repeat(60));
    console.log('POOL STATISTICS');
    console.log('-'.repeat(60));
    console.log('');

    const stats = databasePools.getAllStats();

    // PostgreSQL stats
    console.log('PostgreSQL Pool:');
    console.log(`  Max Connections: ${stats.postgres?.config?.maxConnections || 0}`);
    console.log(`  Total Queries: ${stats.postgres?.metrics?.queries || 0}`);
    console.log(`  Total Errors: ${stats.postgres?.metrics?.errors || 0}`);
    console.log('');

    // Neo4j stats
    console.log('Neo4j Pool:');
    console.log(`  Max Pool Size: ${stats.neo4j?.config?.maxConnectionPoolSize || 0}`);
    console.log(`  Total Queries: ${stats.neo4j?.metrics?.queries || 0}`);
    console.log(`  Total Sessions: ${stats.neo4j?.metrics?.sessions || 0}`);
    console.log(`  Total Errors: ${stats.neo4j?.metrics?.errors || 0}`);
    console.log('');

    // Redis stats
    console.log('Redis Pool:');
    console.log(`  Total Commands: ${stats.redis?.metrics?.commands || 0}`);
    console.log(`  Total Errors: ${stats.redis?.metrics?.errors || 0}`);
    console.log(`  Reconnections: ${stats.redis?.metrics?.reconnections || 0}`);
    console.log('');

    // Qdrant stats
    console.log('Qdrant Client:');
    console.log(`  Vector Size: ${stats.qdrant?.config?.vectorSize || 0}`);
    console.log(`  Distance Metric: ${stats.qdrant?.config?.distance || 'N/A'}`);
    console.log(`  Total Searches: ${stats.qdrant?.metrics?.searches || 0}`);
    console.log(`  Total Inserts: ${stats.qdrant?.metrics?.inserts || 0}`);
    console.log(`  Total Errors: ${stats.qdrant?.metrics?.errors || 0}`);
    console.log('');

    console.log('-'.repeat(60));
    console.log('BASIC OPERATIONS TEST');
    console.log('-'.repeat(60));
    console.log('');

    // Test PostgreSQL
    console.log('Testing PostgreSQL query...');
    const pgResult = await databasePools.getPostgres().query('SELECT NOW() as current_time');
    console.log(`  ✓ Query successful: ${pgResult.rows[0].current_time}`);
    console.log('');

    // Test Neo4j
    console.log('Testing Neo4j query...');
    const neo4jResult = await databasePools.getNeo4j().read('RETURN datetime() as current_time');
    console.log(`  ✓ Query successful: ${neo4jResult[0]?.current_time || 'OK'}`);
    console.log('');

    // Test Redis
    console.log('Testing Redis operations...');
    await databasePools.getRedis().set('test_key', { message: 'Hello Synapse!' });
    const redisValue = await databasePools.getRedis().get('test_key');
    console.log(`  ✓ Set/Get successful: ${redisValue.message}`);
    await databasePools.getRedis().del('test_key');
    console.log('  ✓ Delete successful');
    console.log('');

    // Test Qdrant
    console.log('Testing Qdrant operations...');
    const count = await databasePools.getQdrant().count();
    console.log(`  ✓ Count successful: ${count} points in collection`);
    console.log('');

    console.log('='.repeat(60));
    console.log('✓ ALL TESTS PASSED');
    console.log('='.repeat(60));

    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('='.repeat(60));
    console.error('✗ TEST FAILED');
    console.error('='.repeat(60));
    console.error('');
    console.error('Error:', error.message);
    console.error('');
    if (error.stack) {
      console.error('Stack trace:');
      console.error(error.stack);
    }

    process.exit(1);
  } finally {
    // Cleanup
    try {
      await databasePools.closeAll();
    } catch (err) {
      console.error('Error closing pools:', err.message);
    }
  }
}

// Run tests
testConnections();