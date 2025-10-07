#!/bin/bash

###############################################################################
# Synapse UI Stack Startup Script
# Starts all backend services and the NeuroGarden frontend
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project root directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Synapse UI Stack Startup${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Function to check if a port is in use
check_port() {
  local port=$1
  if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
    return 0
  else
    return 1
  fi
}

# Function to wait for service to be ready
wait_for_service() {
  local url=$1
  local name=$2
  local max_attempts=30
  local attempt=0

  echo -e "${YELLOW}Waiting for $name to be ready...${NC}"

  while [ $attempt -lt $max_attempts ]; do
    if curl -s "$url" >/dev/null 2>&1; then
      echo -e "${GREEN}✓ $name is ready!${NC}"
      return 0
    fi

    attempt=$((attempt + 1))
    echo -n "."
    sleep 1
  done

  echo -e "\n${RED}✗ $name failed to start within ${max_attempts} seconds${NC}"
  return 1
}

# Function to start a service
start_service() {
  local name=$1
  local port=$2
  local command=$3
  local workdir=$4

  echo -e "\n${BLUE}Starting $name on port $port...${NC}"

  if check_port $port; then
    echo -e "${YELLOW}⚠ Port $port is already in use. $name may already be running.${NC}"
    return 0
  fi

  cd "$workdir"

  # Start service in background
  eval "$command" > "/tmp/synapse-$name.log" 2>&1 &
  local pid=$!

  echo "$pid" > "/tmp/synapse-$name.pid"
  echo -e "${GREEN}✓ $name started (PID: $pid)${NC}"
  echo -e "  Log: /tmp/synapse-$name.log"

  cd "$PROJECT_ROOT"
}

###############################################################################
# Step 1: Check Prerequisites
###############################################################################

echo -e "${BLUE}Step 1: Checking prerequisites...${NC}"

# Check Node.js
if ! command -v node &> /dev/null; then
  echo -e "${RED}✗ Node.js is not installed${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js $(node --version)${NC}"

# Check Python
if ! command -v python3 &> /dev/null; then
  echo -e "${RED}✗ Python 3 is not installed${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Python $(python3 --version)${NC}"

# Check npm
if ! command -v npm &> /dev/null; then
  echo -e "${RED}✗ npm is not installed${NC}"
  exit 1
fi
echo -e "${GREEN}✓ npm $(npm --version)${NC}"

###############################################################################
# Step 2: Start Neural API (Python FastAPI - Port 8001)
###############################################################################

echo -e "\n${BLUE}Step 2: Starting Neural API (FastAPI)...${NC}"

NEURAL_API_DIR="$PROJECT_ROOT/src/api"

if [ ! -f "$NEURAL_API_DIR/main.py" ]; then
  echo -e "${RED}✗ Neural API main.py not found at $NEURAL_API_DIR${NC}"
  exit 1
fi

# Install Python dependencies if needed
if [ ! -d "$PROJECT_ROOT/venv" ]; then
  echo -e "${YELLOW}Creating Python virtual environment...${NC}"
  python3 -m venv "$PROJECT_ROOT/venv"
fi

echo -e "${YELLOW}Activating virtual environment and installing dependencies...${NC}"
source "$PROJECT_ROOT/venv/bin/activate"

if [ -f "$PROJECT_ROOT/requirements.txt" ]; then
  pip install -q -r "$PROJECT_ROOT/requirements.txt"
fi

# Start Neural API
start_service "neural-api" 8001 \
  "uvicorn main:app --host 0.0.0.0 --port 8001 --reload" \
  "$NEURAL_API_DIR"

# Wait for Neural API to be ready
wait_for_service "http://localhost:8001/health" "Neural API"

###############################################################################
# Step 3: Start Cortex API (Node.js Express - Port 8080)
###############################################################################

echo -e "\n${BLUE}Step 3: Starting Cortex API (Express)...${NC}"

CORTEX_API_DIR="$PROJECT_ROOT/src/cortex/api"

if [ ! -f "$CORTEX_API_DIR/server.js" ]; then
  echo -e "${RED}✗ Cortex API server.js not found at $CORTEX_API_DIR${NC}"
  exit 1
fi

# Install Node dependencies if needed
if [ ! -d "$CORTEX_API_DIR/node_modules" ]; then
  echo -e "${YELLOW}Installing Node.js dependencies for Cortex API...${NC}"
  cd "$CORTEX_API_DIR"
  npm install
  cd "$PROJECT_ROOT"
fi

# Start Cortex API
start_service "cortex-api" 8080 \
  "node server.js" \
  "$CORTEX_API_DIR"

# Wait for Cortex API to be ready
wait_for_service "http://localhost:8080/health" "Cortex API"

###############################################################################
# Step 4: Start NeuroGarden Frontend (Vite - Port 5173)
###############################################################################

echo -e "\n${BLUE}Step 4: Starting NeuroGarden Frontend (Vite)...${NC}"

NEUROGARDEN_DIR="$PROJECT_ROOT/src/neurogarden"

if [ ! -f "$NEUROGARDEN_DIR/package.json" ]; then
  echo -e "${RED}✗ NeuroGarden package.json not found at $NEUROGARDEN_DIR${NC}"
  exit 1
fi

# Install Node dependencies if needed
if [ ! -d "$NEUROGARDEN_DIR/node_modules" ]; then
  echo -e "${YELLOW}Installing Node.js dependencies for NeuroGarden...${NC}"
  cd "$NEUROGARDEN_DIR"
  npm install
  cd "$PROJECT_ROOT"
fi

# Start NeuroGarden
start_service "neurogarden" 5173 \
  "npm run dev" \
  "$NEUROGARDEN_DIR"

# Wait for NeuroGarden to be ready
sleep 3
if check_port 5173; then
  echo -e "${GREEN}✓ NeuroGarden is ready!${NC}"
else
  echo -e "${YELLOW}⚠ NeuroGarden may still be starting up...${NC}"
fi

###############################################################################
# Summary
###############################################################################

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}Synapse UI Stack Started Successfully!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}Services:${NC}"
echo -e "  ${GREEN}✓${NC} Neural API (FastAPI):    ${BLUE}http://localhost:8001${NC}"
echo -e "    - Health: http://localhost:8001/health"
echo -e "    - Docs:   http://localhost:8001/docs"
echo -e ""
echo -e "  ${GREEN}✓${NC} Cortex API (Express):   ${BLUE}http://localhost:8080${NC}"
echo -e "    - Health: http://localhost:8080/health"
echo -e "    - API:    http://localhost:8080/api"
echo -e ""
echo -e "  ${GREEN}✓${NC} NeuroGarden (Vite):     ${BLUE}http://localhost:5173${NC}"
echo -e ""
echo -e "${YELLOW}Process IDs:${NC}"
[ -f /tmp/synapse-neural-api.pid ] && echo -e "  Neural API:  $(cat /tmp/synapse-neural-api.pid)"
[ -f /tmp/synapse-cortex-api.pid ] && echo -e "  Cortex API:  $(cat /tmp/synapse-cortex-api.pid)"
[ -f /tmp/synapse-neurogarden.pid ] && echo -e "  NeuroGarden: $(cat /tmp/synapse-neurogarden.pid)"
echo -e ""
echo -e "${YELLOW}Logs:${NC}"
echo -e "  tail -f /tmp/synapse-neural-api.log"
echo -e "  tail -f /tmp/synapse-cortex-api.log"
echo -e "  tail -f /tmp/synapse-neurogarden.log"
echo -e ""
echo -e "${YELLOW}To stop all services:${NC}"
echo -e "  ./scripts/stop-ui-stack.sh"
echo -e ""