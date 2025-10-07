#!/bin/bash

# Production Service Validation Script
# Tests all 8 services and generates comprehensive report

REPORT_FILE="/home/chris/dev/projects/claude/synapse/docs/validation/production-validation-report.md"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
FAILURES=0
WARNINGS=0

echo "# Production Service Validation Report" > "$REPORT_FILE"
echo "**Generated:** $TIMESTAMP" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"

# Function to test HTTP endpoint
test_endpoint() {
    local name=$1
    local url=$2
    local max_time=${3:-500}
    
    echo "Testing $name..."
    
    START=$(date +%s%N)
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$url" 2>/dev/null)
    END=$(date +%s%N)
    RESPONSE_TIME=$(( (END - START) / 1000000 ))
    
    if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "000" ]; then
        if [ "$HTTP_CODE" = "000" ]; then
            echo "## ⚠️ $name - CONNECTION FAILED" >> "$REPORT_FILE"
            echo "- **Status:** Connection Failed" >> "$REPORT_FILE"
            echo "- **URL:** $url" >> "$REPORT_FILE"
            echo "" >> "$REPORT_FILE"
            FAILURES=$((FAILURES + 1))
            return 1
        else
            if [ $RESPONSE_TIME -gt $max_time ]; then
                echo "## ⚠️ $name - SLOW" >> "$REPORT_FILE"
                echo "- **Status:** ✅ Online (Slow)" >> "$REPORT_FILE"
                WARNINGS=$((WARNINGS + 1))
            else
                echo "## ✅ $name - HEALTHY" >> "$REPORT_FILE"
                echo "- **Status:** ✅ Online" >> "$REPORT_FILE"
            fi
            echo "- **HTTP Code:** $HTTP_CODE" >> "$REPORT_FILE"
            echo "- **Response Time:** ${RESPONSE_TIME}ms" >> "$REPORT_FILE"
            echo "- **URL:** $url" >> "$REPORT_FILE"
            echo "" >> "$REPORT_FILE"
            return 0
        fi
    else
        echo "## ❌ $name - FAILED" >> "$REPORT_FILE"
        echo "- **Status:** ❌ Failed" >> "$REPORT_FILE"
        echo "- **HTTP Code:** $HTTP_CODE" >> "$REPORT_FILE"
        echo "- **URL:** $url" >> "$REPORT_FILE"
        echo "" >> "$REPORT_FILE"
        FAILURES=$((FAILURES + 1))
        return 1
    fi
}

# Function to test TCP port
test_port() {
    local name=$1
    local host=$2
    local port=$3
    
    echo "Testing $name on $host:$port..."
    
    if timeout 5 bash -c "echo > /dev/tcp/$host/$port" 2>/dev/null; then
        echo "## ✅ $name - PORT OPEN" >> "$REPORT_FILE"
        echo "- **Status:** ✅ Port Open" >> "$REPORT_FILE"
        echo "- **Address:** $host:$port" >> "$REPORT_FILE"
        echo "" >> "$REPORT_FILE"
        return 0
    else
        echo "## ❌ $name - PORT CLOSED" >> "$REPORT_FILE"
        echo "- **Status:** ❌ Port Closed/Unreachable" >> "$REPORT_FILE"
        echo "- **Address:** $host:$port" >> "$REPORT_FILE"
        echo "" >> "$REPORT_FILE"
        FAILURES=$((FAILURES + 1))
        return 1
    fi
}

# Function to test PostgreSQL
test_postgresql() {
    echo "Testing PostgreSQL..."
    
    if psql -U postgres -h localhost -c "SELECT 1;" &>/dev/null; then
        echo "## ✅ PostgreSQL - HEALTHY" >> "$REPORT_FILE"
        echo "- **Status:** ✅ Connected" >> "$REPORT_FILE"
        echo "- **Test:** SELECT 1 query successful" >> "$REPORT_FILE"
        echo "" >> "$REPORT_FILE"
        return 0
    else
        echo "## ❌ PostgreSQL - FAILED" >> "$REPORT_FILE"
        echo "- **Status:** ❌ Connection Failed" >> "$REPORT_FILE"
        echo "" >> "$REPORT_FILE"
        FAILURES=$((FAILURES + 1))
        return 1
    fi
}

echo "=== Starting Production Validation ==="
echo ""

# Test all services
test_postgresql
test_port "Neo4j HTTP" localhost 7474
test_port "Neo4j Bolt" localhost 7687
test_port "Redis" localhost 6381
test_endpoint "Qdrant API" "http://localhost:6334/health" 500
test_endpoint "Cortex API" "http://localhost:8000/health" 500
test_endpoint "Neural API" "http://localhost:8001/health" 500
test_endpoint "NeuroGarden" "http://localhost:5173" 1000
test_endpoint "Main App" "http://localhost:3000/health" 500

# Summary
echo "---" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"
echo "## Summary" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"
echo "- **Total Services:** 9" >> "$REPORT_FILE"
echo "- **Failures:** $FAILURES" >> "$REPORT_FILE"
echo "- **Warnings:** $WARNINGS" >> "$REPORT_FILE"

if [ $FAILURES -eq 0 ]; then
    echo "- **Overall Status:** ✅ ALL SERVICES HEALTHY" >> "$REPORT_FILE"
    EXIT_CODE=0
elif [ $FAILURES -lt 3 ]; then
    echo "- **Overall Status:** ⚠️ SOME SERVICES DOWN" >> "$REPORT_FILE"
    EXIT_CODE=1
else
    echo "- **Overall Status:** ❌ MULTIPLE FAILURES" >> "$REPORT_FILE"
    EXIT_CODE=2
fi

echo "" >> "$REPORT_FILE"
echo "---" >> "$REPORT_FILE"
echo "" >> "$REPORT_FILE"
echo "**Validation completed at:** $(date '+%Y-%m-%d %H:%M:%S')" >> "$REPORT_FILE"

echo ""
echo "=== Validation Complete ==="
echo "Failures: $FAILURES"
echo "Warnings: $WARNINGS"
echo "Report saved to: $REPORT_FILE"

exit $EXIT_CODE
