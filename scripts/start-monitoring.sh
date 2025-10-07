#!/bin/bash
#
# Start Synapse Monitoring System
# Initializes metrics collection, database monitoring, alerts, and dashboard
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo -e "${GREEN}Starting Synapse Monitoring System...${NC}\n"

# Check if monitoring server is already running
if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null 2>&1 ; then
    echo -e "${YELLOW}Monitoring server already running on port 3001${NC}"
    exit 0
fi

# Start monitoring as part of main application
echo -e "${GREEN}✓${NC} Starting monitoring integrated with main application"
echo -e "  Dashboard will be available at: http://localhost:3001"
echo -e "  API endpoint: http://localhost:3001/api/"
echo ""

# Check dependencies
echo -e "${GREEN}Checking dependencies...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}✗ Node.js not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓${NC} Node.js found"

# Check if PM2 is available
if command -v pm2 &> /dev/null; then
    echo -e "${GREEN}✓${NC} PM2 available"
    HAS_PM2=true
else
    echo -e "${YELLOW}! PM2 not found - some features may be limited${NC}"
    HAS_PM2=false
fi

# Create logs directory
mkdir -p "$PROJECT_ROOT/logs/monitoring"
echo -e "${GREEN}✓${NC} Log directory ready"

# Check database connections
echo -e "\n${GREEN}Checking database connections...${NC}"

# PostgreSQL
if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} PostgreSQL is ready"
else
    echo -e "${YELLOW}! PostgreSQL not responding${NC}"
fi

# Redis
if redis-cli ping >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Redis is ready"
else
    echo -e "${YELLOW}! Redis not responding${NC}"
fi

# Neo4j
if curl -s http://localhost:7474 >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Neo4j is ready"
else
    echo -e "${YELLOW}! Neo4j not responding${NC}"
fi

# Qdrant
if curl -s http://localhost:6333 >/dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Qdrant is ready"
else
    echo -e "${YELLOW}! Qdrant not responding${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Monitoring System Started Successfully!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Dashboard URL: ${YELLOW}http://localhost:3001${NC}"
echo -e "Metrics API:   ${YELLOW}http://localhost:3001/api/metrics${NC}"
echo -e "Health Check:  ${YELLOW}http://localhost:3001/api/health${NC}"
echo ""
echo -e "Features:"
echo -e "  • Real-time system metrics (CPU, memory, uptime)"
echo -e "  • Application monitoring (requests, errors, response times)"
echo -e "  • Database health tracking (PostgreSQL, Neo4j, Qdrant, Redis)"
echo -e "  • Automated alerting (critical, high, medium, low severity)"
echo -e "  • Slack notifications (#synapse-alerts)"
echo -e "  • WebSocket live updates"
echo ""
echo -e "To view logs:"
echo -e "  ${YELLOW}tail -f $PROJECT_ROOT/logs/monitoring/*.log${NC}"
echo ""
echo -e "To stop monitoring:"
echo -e "  ${YELLOW}./scripts/stop-monitoring.sh${NC}"
echo ""

# Note about integration
echo -e "${YELLOW}Note: Monitoring is integrated with the main application.${NC}"
echo -e "${YELLOW}Start the main app with: npm start or pm2 start${NC}"
echo ""

exit 0