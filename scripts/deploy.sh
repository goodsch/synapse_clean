#!/bin/bash

# Synapse Production Deployment Script
# Deploys the complete system with Docker Compose

set -e

echo "🚀 Synapse Production Deployment"
echo "=================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    echo -e "${RED}Docker is not installed!${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}Docker Compose is not installed!${NC}"
    exit 1
fi

# Create required directories
echo "📁 Creating directories..."
mkdir -p logs config/ssl config/nginx/conf.d data/{uploads,cache,temp}

# Check environment file
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  No .env file found. Creating from example...${NC}"
    cp .env.example .env
    echo -e "${YELLOW}⚠️  Please update .env with your configuration!${NC}"
fi

# Build Docker images
echo "🔨 Building Docker images..."
docker-compose build --parallel

# Stop existing containers
echo "🛑 Stopping existing containers..."
docker-compose down --remove-orphans || true

# Start services
echo "🚀 Starting services..."
docker-compose up -d

# Wait for health checks
echo "⏳ Waiting for services to be healthy..."
sleep 10

# Check service health
echo "🏥 Checking service health..."

check_service() {
    local service=$1
    local url=$2
    local max_attempts=30
    local attempt=0

    while [ $attempt -lt $max_attempts ]; do
        if curl -sf "$url" > /dev/null 2>&1; then
            echo -e "${GREEN}✅ $service is healthy${NC}"
            return 0
        fi
        attempt=$((attempt + 1))
        sleep 2
    done

    echo -e "${RED}❌ $service failed to start${NC}"
    return 1
}

check_service "PostgreSQL" "tcp://localhost:5432" &
check_service "Redis" "tcp://localhost:6379" &
check_service "Cortex API" "http://localhost:8000/health" &
check_service "NeuroGarden" "http://localhost:5173/" &
check_service "Main API" "http://localhost:3000/health" &

wait

# Display status
echo ""
echo "=================================="
echo -e "${GREEN}🎉 Deployment Complete!${NC}"
echo "=================================="
echo ""
echo "📍 Service URLs:"
echo "   Main API:        http://localhost:3000"
echo "   Neural API:      http://localhost:8001"
echo "   NeuroGarden UI:  http://localhost:5173"
echo "   Nginx Proxy:     http://localhost (if enabled)"
echo ""
echo "📊 Service Status:"
docker-compose ps
echo ""
echo "📝 View logs:"
echo "   docker-compose logs -f [service]"
echo ""
echo "🛑 Stop services:"
echo "   docker-compose down"
echo ""