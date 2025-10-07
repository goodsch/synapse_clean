/**
 * Global Setup for Integration Tests
 *
 * Runs once before all test suites.
 * Sets up test environment, starts services, seeds data.
 */

const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

module.exports = async () => {
  console.log('🚀 Starting global test setup...\n');

  try {
    // Check if services are running
    console.log('📡 Checking backend services...');

    // Check PostgreSQL
    try {
      await execPromise('pg_isready -h localhost -p 5432');
      console.log('✅ PostgreSQL ready');
    } catch (error) {
      console.warn('⚠️  PostgreSQL not ready - some tests may fail');
    }

    // Check Redis
    try {
      await execPromise('redis-cli -p 6380 ping');
      console.log('✅ Redis ready');
    } catch (error) {
      console.warn('⚠️  Redis not ready - some tests may fail');
    }

    // Check Neo4j (optional)
    try {
      await execPromise('curl -s http://localhost:7474 > /dev/null');
      console.log('✅ Neo4j ready');
    } catch (error) {
      console.warn('⚠️  Neo4j not ready - graph tests may fail');
    }

    // Set test environment variables
    process.env.NODE_ENV = 'test';
    process.env.API_BASE_URL = 'http://localhost:8000';
    process.env.FRONTEND_BASE_URL = 'http://localhost:5173';

    console.log('\n✅ Global setup complete\n');
  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  }
};
