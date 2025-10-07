#!/bin/bash
# Synapse Production Deployment Script
# One-command deployment for production environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env"
BACKUP_DIR="./backups"
DATA_DIR="./data/production"

echo -e "${GREEN}🚀 Synapse Production Deployment${NC}"
echo "========================================"

# Pre-deployment checks
echo -e "\n${YELLOW}Running pre-deployment checks...${NC}"

# Check if .env exists
if [ ! -f "$ENV_FILE" ]; then
    echo -e "${RED}❌ Error: .env file not found${NC}"
    echo "Please copy .env.prod to .env and configure with production values"
    exit 1
fi

# Check for default passwords
if grep -q "CHANGE_ME" "$ENV_FILE"; then
    echo -e "${RED}❌ Error: Default passwords found in .env${NC}"
    echo "Please update all CHANGE_ME values with secure passwords"
    exit 1
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}❌ Error: Docker is not running${NC}"
    exit 1
fi

# Check if docker-compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}❌ Error: docker-compose is not installed${NC}"
    exit 1
fi

echo -e "${GREEN}✓ All pre-deployment checks passed${NC}"

# Create necessary directories
echo -e "\n${YELLOW}Creating data directories...${NC}"
mkdir -p "$DATA_DIR"/{postgres,neo4j/data,qdrant,redis}
mkdir -p "$BACKUP_DIR"/{postgres,neo4j,qdrant,redis,cortex}
mkdir -p ./config/{nginx,ssl}
mkdir -p ./logs

echo -e "${GREEN}✓ Directories created${NC}"

# Build images
echo -e "\n${YELLOW}Building Docker images...${NC}"
docker-compose -f "$COMPOSE_FILE" build --no-cache

echo -e "${GREEN}✓ Images built successfully${NC}"

# Pull latest base images
echo -e "\n${YELLOW}Pulling latest base images...${NC}"
docker-compose -f "$COMPOSE_FILE" pull

echo -e "${GREEN}✓ Base images updated${NC}"

# Start services
echo -e "\n${YELLOW}Starting services...${NC}"
docker-compose -f "$COMPOSE_FILE" up -d

echo -e "${GREEN}✓ Services started${NC}"

# Wait for services to be healthy
echo -e "\n${YELLOW}Waiting for services to be healthy...${NC}"

MAX_WAIT=120
WAITED=0

while [ $WAITED -lt $MAX_WAIT ]; do
    if docker-compose -f "$COMPOSE_FILE" ps | grep -q "unhealthy"; then
        echo -n "."
        sleep 5
        WAITED=$((WAITED + 5))
    else
        break
    fi
done

if [ $WAITED -ge $MAX_WAIT ]; then
    echo -e "\n${RED}❌ Error: Services failed to become healthy${NC}"
    echo "Check logs with: docker-compose -f $COMPOSE_FILE logs"
    exit 1
fi

echo -e "\n${GREEN}✓ All services are healthy${NC}"

# Display service status
echo -e "\n${YELLOW}Service Status:${NC}"
docker-compose -f "$COMPOSE_FILE" ps

# Display URLs
echo -e "\n${GREEN}🎉 Deployment Complete!${NC}"
echo "========================================"
echo -e "Frontend: ${GREEN}http://localhost:80${NC}"
echo -e "Cortex API: ${GREEN}http://localhost:8080${NC}"
echo -e "Neo4j Browser: ${GREEN}http://localhost:7474${NC}"
echo -e "Qdrant Dashboard: ${GREEN}http://localhost:6333/dashboard${NC}"
echo ""
echo "Useful commands:"
echo "  - View logs: docker-compose -f $COMPOSE_FILE logs -f [service]"
echo "  - Stop services: docker-compose -f $COMPOSE_FILE down"
echo "  - Backup data: ./scripts/backup-production.sh"
echo "  - Monitor health: docker-compose -f $COMPOSE_FILE ps"
