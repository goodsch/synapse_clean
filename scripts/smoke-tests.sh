#!/bin/bash
# Run smoke tests after deployment

set -e

BASE_URL="${BASE_URL:-http://localhost}"
CORTEX_PORT="${CORTEX_PORT:-8000}"
NEUROGARDEN_PORT="${NEUROGARDEN_PORT:-8080}"

echo "Running smoke tests..."

# Test 1: Cortex API health
echo "Test 1: Cortex API health check..."
response=$(curl -s -w "%{http_code}" -o /tmp/health.json "$BASE_URL:$CORTEX_PORT/health")
if [ "$response" != "200" ]; then
  echo "❌ Cortex health check failed (HTTP $response)"
  exit 1
fi
echo "✓ Cortex API responding"

# Test 2: Database connectivity
echo "Test 2: Database connectivity..."
response=$(curl -s -w "%{http_code}" -o /tmp/db-health.json "$BASE_URL:$CORTEX_PORT/health/database")
if [ "$response" != "200" ]; then
  echo "❌ Database connectivity failed (HTTP $response)"
  exit 1
fi
echo "✓ Database connected"

# Test 3: Neo4j connectivity
echo "Test 3: Neo4j connectivity..."
response=$(curl -s -w "%{http_code}" -o /tmp/neo4j-health.json "$BASE_URL:$CORTEX_PORT/health/neo4j")
if [ "$response" != "200" ]; then
  echo "❌ Neo4j connectivity failed (HTTP $response)"
  exit 1
fi
echo "✓ Neo4j connected"

# Test 4: Qdrant connectivity
echo "Test 4: Qdrant connectivity..."
response=$(curl -s -w "%{http_code}" -o /tmp/qdrant-health.json "$BASE_URL:$CORTEX_PORT/health/qdrant")
if [ "$response" != "200" ]; then
  echo "❌ Qdrant connectivity failed (HTTP $response)"
  exit 1
fi
echo "✓ Qdrant connected"

# Test 5: NeuroGarden UI
echo "Test 5: NeuroGarden UI availability..."
response=$(curl -s -w "%{http_code}" -o /dev/null "$BASE_URL:$NEUROGARDEN_PORT/")
if [ "$response" != "200" ]; then
  echo "❌ NeuroGarden UI failed (HTTP $response)"
  exit 1
fi
echo "✓ NeuroGarden UI available"

# Test 6: API endpoint test
echo "Test 6: Content API endpoint..."
response=$(curl -s -w "%{http_code}" -o /tmp/content.json \
  -X POST "$BASE_URL:$CORTEX_PORT/api/content" \
  -H "Content-Type: application/json" \
  -d '{"title":"Smoke Test","content":"Testing deployment","source":"smoke-test"}')
if [ "$response" != "200" ] && [ "$response" != "201" ]; then
  echo "❌ Content API failed (HTTP $response)"
  exit 1
fi
echo "✓ Content API working"

# Test 7: Response time check
echo "Test 7: Response time check..."
response_time=$(curl -s -w "%{time_total}" -o /dev/null "$BASE_URL:$CORTEX_PORT/health")
if (( $(echo "$response_time > 1.0" | bc -l) )); then
  echo "⚠️  Warning: Slow response time (${response_time}s)"
else
  echo "✓ Response time acceptable (${response_time}s)"
fi

echo ""
echo "✓ All smoke tests passed!"