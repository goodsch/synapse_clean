#!/bin/bash

# Synapse Backend Startup Script
# This script starts the entire Synapse backend infrastructure

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project directories
PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"
CORTEX_DIR="$PROJECT_ROOT/src/cortex"
NEUROGARDEN_DIR="$PROJECT_ROOT/src/neurogarden"
LOGS_DIR="$PROJECT_ROOT/logs"

# Ensure logs directory exists
mkdir -p "$LOGS_DIR"

echo -e "${BLUE}🚀 Starting Synapse Backend Infrastructure${NC}"
echo -e "${BLUE}=========================================${NC}"

# Function to check if a port is available
check_port() {
    local port=$1
    local service_name=$2
    
    if netstat -tuln | grep -q ":$port "; then
        echo -e "${YELLOW}⚠️  Port $port is already in use (needed for $service_name)${NC}"
        echo -e "${YELLOW}   Finding alternative port...${NC}"
        
        # Find next available port
        local new_port=$((port + 1))
        while netstat -tuln | grep -q ":$new_port " && [ $new_port -lt $((port + 20)) ]; do
            new_port=$((new_port + 1))
        done
        
        if [ $new_port -lt $((port + 20)) ]; then
            echo -e "${GREEN}✅ Using port $new_port for $service_name${NC}"
            echo $new_port
        else
            echo -e "${RED}❌ Could not find available port for $service_name${NC}"
            exit 1
        fi
    else
        echo -e "${GREEN}✅ Port $port is available for $service_name${NC}"
        echo $port
    fi
}

# Function to wait for service to be ready
wait_for_service() {
    local url=$1
    local service_name=$2
    local max_attempts=30
    local attempt=1
    
    echo -e "${YELLOW}⏳ Waiting for $service_name to be ready...${NC}"
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$url" >/dev/null 2>&1; then
            echo -e "${GREEN}✅ $service_name is ready!${NC}"
            return 0
        fi
        
        echo -n "."
        sleep 2
        attempt=$((attempt + 1))
    done
    
    echo -e "\n${RED}❌ $service_name failed to start within expected time${NC}"
    return 1
}

# Check if Docker is available and databases are running
echo -e "${BLUE}🔍 Checking database services...${NC}"

if command -v docker >/dev/null 2>&1; then
    echo -e "${GREEN}✅ Docker is available${NC}"
    
    # Check if databases are running (optional - they can be external)
    if docker ps --format "table {{.Names}}" | grep -q "postgres\|neo4j\|qdrant\|redis"; then
        echo -e "${GREEN}✅ Some database containers are running${NC}"
    else
        echo -e "${YELLOW}⚠️  No database containers detected (external databases will be used)${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Docker not available (assuming external databases)${NC}"
fi

# Check and configure ports
echo -e "${BLUE}🔍 Checking port availability...${NC}"

SYNAPSE_PORT=$(check_port 8080 "Synapse Main")
CORTEX_PORT=$(check_port 8000 "Cortex Engine")
NEUROGARDEN_PORT=$(check_port 5173 "NeuroGarden Frontend")

# Export environment variables
export SYNAPSE_PORT
export CORTEX_PORT
export NEUROGARDEN_PORT
export NODE_ENV="development"
export DEBUG="true"

# Update .env file with discovered ports
ENV_FILE="$PROJECT_ROOT/.env"
echo -e "${BLUE}📝 Updating environment configuration...${NC}"

# Backup existing .env if it exists
if [ -f "$ENV_FILE" ]; then
    cp "$ENV_FILE" "$ENV_FILE.backup.$(date +%Y%m%d_%H%M%S)"
fi

# Write ports to .env file
cat >> "$ENV_FILE" << EOF

# Backend Infrastructure Ports (Auto-configured)
SYNAPSE_PORT=$SYNAPSE_PORT
CORTEX_PORT=$CORTEX_PORT
NEUROGARDEN_PORT=$NEUROGARDEN_PORT

# Development Settings
NODE_ENV=development
DEBUG=true

# Service URLs
CORTEX_URL=http://localhost:$CORTEX_PORT
NEUROGARDEN_URL=http://localhost:$NEUROGARDEN_PORT

# Database URLs (using defaults - update if different)
POSTGRES_URL=postgresql://cortex:cortex@localhost:5432/synapse
NEO4J_URI=bolt://localhost:7687
QDRANT_URL=http://localhost:6333
REDIS_URL=redis://localhost:6379

EOF

echo -e "${GREEN}✅ Environment configuration updated${NC}"

# Check Python dependencies for Cortex
echo -e "${BLUE}🐍 Checking Cortex (Python) environment...${NC}"

if [ -f "$CORTEX_DIR/venv/bin/activate" ]; then
    echo -e "${GREEN}✅ Virtual environment found${NC}"
    source "$CORTEX_DIR/venv/bin/activate"
else
    echo -e "${YELLOW}⚠️  Virtual environment not found, using system Python${NC}"
fi

if [ -f "$CORTEX_DIR/requirements.txt" ]; then
    echo -e "${BLUE}📦 Installing/updating Python dependencies...${NC}"
    pip install -r "$CORTEX_DIR/requirements.txt" >> "$LOGS_DIR/pip-install.log" 2>&1
    echo -e "${GREEN}✅ Python dependencies updated${NC}"
fi

# Check Node.js dependencies for NeuroGarden
echo -e "${BLUE}📦 Checking NeuroGarden (Node.js) environment...${NC}"

if [ -f "$NEUROGARDEN_DIR/package.json" ]; then
    cd "$NEUROGARDEN_DIR"
    
    if [ ! -d "node_modules" ]; then
        echo -e "${BLUE}📦 Installing Node.js dependencies...${NC}"
        npm install >> "$LOGS_DIR/npm-install.log" 2>&1
        echo -e "${GREEN}✅ Node.js dependencies installed${NC}"
    else
        echo -e "${GREEN}✅ Node.js dependencies already installed${NC}"
    fi
    
    cd "$PROJECT_ROOT"
else
    echo -e "${YELLOW}⚠️  NeuroGarden package.json not found${NC}"
fi

# Start the main Node.js coordination server
echo -e "${BLUE}🚀 Starting Synapse coordination server...${NC}"

cd "$PROJECT_ROOT"

# Start the main server in background
nohup node src/index.js > "$LOGS_DIR/synapse-main.log" 2>&1 &
MAIN_PID=$!

echo -e "${GREEN}✅ Synapse main server started (PID: $MAIN_PID)${NC}"

# Wait for main server to be ready
if wait_for_service "http://localhost:$SYNAPSE_PORT/health" "Synapse Main Server"; then
    echo -e "${GREEN}🎯 Synapse Backend Infrastructure is operational!${NC}"
    echo -e "${BLUE}=========================================${NC}"
    echo -e "${GREEN}🌐 Main Server:      http://localhost:$SYNAPSE_PORT${NC}"
    echo -e "${GREEN}🧠 Cortex Engine:    http://localhost:$CORTEX_PORT${NC}"  
    echo -e "${GREEN}🌱 NeuroGarden:      http://localhost:$NEUROGARDEN_PORT${NC}"
    echo -e "${BLUE}=========================================${NC}"
    echo -e "${YELLOW}📁 Logs directory:   $LOGS_DIR${NC}"
    echo -e "${YELLOW}🔧 Config file:      $ENV_FILE${NC}"
    echo -e "${BLUE}=========================================${NC}"
    
    # Save PIDs for shutdown script
    echo "$MAIN_PID" > "$LOGS_DIR/synapse-main.pid"
    
    echo -e "${GREEN}✅ Backend startup complete!${NC}"
    echo -e "${BLUE}💡 Use 'scripts/stop-backend.sh' to stop services${NC}"
    
else
    echo -e "${RED}❌ Failed to start Synapse backend${NC}"
    
    # Cleanup on failure
    if kill -0 $MAIN_PID 2>/dev/null; then
        kill $MAIN_PID
    fi
    
    exit 1
fi