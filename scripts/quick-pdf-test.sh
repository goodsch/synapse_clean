#!/bin/bash
# Quick PDF Upload Test Script
# Validates PDF extraction implementation readiness

set -e

YELLOW='\033[1;33m'
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  PDF Extraction Quick Test${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# 1. Check Services
echo -e "${YELLOW}[1/6] Checking Services...${NC}"
services=("synapse-postgres-1" "synapse-redis-1" "synapse-neo4j-1" "synapse-qdrant-1" "synapse-cortex-1" "synapse-neurogarden-1")
all_running=true

for service in "${services[@]}"; do
  if docker ps --format '{{.Names}}' | grep -q "^${service}$"; then
    echo -e "  ${GREEN}✓${NC} $service"
  else
    echo -e "  ${RED}✗${NC} $service (NOT RUNNING)"
    all_running=false
  fi
done

if [ "$all_running" = false ]; then
  echo -e "${RED}ERROR: Not all services are running!${NC}"
  echo -e "Run: ${BLUE}docker-compose up -d${NC}"
  exit 1
fi
echo ""

# 2. Check Frontend
echo -e "${YELLOW}[2/6] Checking Frontend (http://localhost:5173)...${NC}"
if curl -s http://localhost:5173 > /dev/null 2>&1; then
  echo -e "  ${GREEN}✓${NC} NeuroGarden UI is accessible"
else
  echo -e "  ${RED}✗${NC} NeuroGarden UI not responding"
  exit 1
fi
echo ""

# 3. Check Backend API
echo -e "${YELLOW}[3/6] Checking Backend API (http://localhost:8000)...${NC}"
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
  echo -e "  ${GREEN}✓${NC} Cortex API is healthy"
else
  echo -e "  ${RED}✗${NC} Cortex API not responding"
  exit 1
fi
echo ""

# 4. Check Test Documents
echo -e "${YELLOW}[4/6] Checking Test Documents...${NC}"
if [ -f "test-documents/sample.pdf" ]; then
  echo -e "  ${GREEN}✓${NC} sample.pdf found"
  size=$(du -h test-documents/sample.pdf | cut -f1)
  echo -e "    Size: $size"
else
  echo -e "  ${YELLOW}⚠${NC} sample.pdf not found"
  echo -e "    To download test PDF:"
  echo -e "    ${BLUE}cd test-documents${NC}"
  echo -e "    ${BLUE}wget -O sample.pdf https://arxiv.org/pdf/1706.03762.pdf${NC}"
  echo ""
fi

if [ -f "test-documents/corrupted.pdf" ]; then
  echo -e "  ${GREEN}✓${NC} corrupted.pdf found (for error testing)"
else
  echo -e "  ${YELLOW}⚠${NC} corrupted.pdf not found"
fi
echo ""

# 5. Check Database Connection
echo -e "${YELLOW}[5/6] Checking Database Connections...${NC}"

# PostgreSQL
if docker exec synapse-postgres-1 psql -U cortex -d synapse -c "SELECT 1;" > /dev/null 2>&1; then
  echo -e "  ${GREEN}✓${NC} PostgreSQL connection OK"
  doc_count=$(docker exec synapse-postgres-1 psql -U cortex -d synapse -t -c "SELECT COUNT(*) FROM documents WHERE content_type = 'application/pdf';" 2>/dev/null | tr -d '[:space:]')
  echo -e "    PDF documents in database: ${doc_count:-0}"
else
  echo -e "  ${RED}✗${NC} PostgreSQL connection failed"
fi

# Redis
if docker exec synapse-redis-1 redis-cli -a redis_prod_secure_2025 PING 2>/dev/null | grep -q "PONG"; then
  echo -e "  ${GREEN}✓${NC} Redis connection OK"
else
  echo -e "  ${RED}✗${NC} Redis connection failed"
fi

# Qdrant
if curl -s http://localhost:6337/collections > /dev/null 2>&1; then
  echo -e "  ${GREEN}✓${NC} Qdrant connection OK"
else
  echo -e "  ${RED}✗${NC} Qdrant connection failed"
fi
echo ""

# 6. Ready to Test
echo -e "${YELLOW}[6/6] Manual Testing Instructions${NC}"
echo ""
echo -e "${GREEN}System is ready for PDF upload testing!${NC}"
echo ""
echo -e "Quick Test Steps:"
echo -e "  ${BLUE}1.${NC} Open browser: ${BLUE}http://localhost:5173/upload${NC}"
echo -e "  ${BLUE}2.${NC} Drag and drop ${BLUE}test-documents/sample.pdf${NC}"
echo -e "  ${BLUE}3.${NC} Click \"Upload Files\" button"
echo -e "  ${BLUE}4.${NC} Watch processing stages:"
echo -e "     - 📤 Uploading..."
echo -e "     - 📄 Extracting text..."
echo -e "     - 🧠 Neural processing..."
echo -e "     - ✅ Complete!"
echo -e "  ${BLUE}5.${NC} Verify redirect to Library page"
echo -e "  ${BLUE}6.${NC} Check document appears in library grid"
echo ""

echo -e "${GREEN}Expected Processing Time:${NC}"
echo -e "  Small PDF (1-10 pages):   2-5 seconds"
echo -e "  Medium PDF (50 pages):    5-15 seconds"
echo -e "  Large PDF (100+ pages):   20-45 seconds"
echo ""

echo -e "${BLUE}Detailed Testing Guide:${NC}"
echo -e "  ${BLUE}docs/testing/PDF_UPLOAD_MANUAL_TESTING_GUIDE.md${NC}"
echo ""

echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}Pre-flight checks complete! ✓${NC}"
echo -e "${BLUE}========================================${NC}"
