#!/bin/bash

# Synapse System Shutdown Script
# Stops all running components gracefully

echo "🛑 Stopping Synapse System..."
echo "================================"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Function to kill process on port
kill_port() {
    local port=$1
    local name=$2
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        echo -e "${YELLOW}Stopping $name (port $port)...${NC}"
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
        echo -e "${GREEN}✅ $name stopped${NC}"
    else
        echo "   $name not running"
    fi
}

# Kill by PID files if they exist
if [ -f ".pids/neural_api.pid" ]; then
    PID=$(cat .pids/neural_api.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo "Stopping Neural API (PID: $PID)..."
        kill -9 $PID 2>/dev/null || true
    fi
    rm -f .pids/neural_api.pid
fi

if [ -f ".pids/main_server.pid" ]; then
    PID=$(cat .pids/main_server.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo "Stopping Main Server (PID: $PID)..."
        kill -9 $PID 2>/dev/null || true
    fi
    rm -f .pids/main_server.pid
fi

# Kill by ports as backup
kill_port 8080 "Main Server"
kill_port 8001 "Neural API"
kill_port 8000 "Cortex"
kill_port 5173 "NeuroGarden"

echo ""
echo -e "${GREEN}✅ All services stopped${NC}"
echo ""