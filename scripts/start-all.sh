#!/bin/bash

# Synapse Complete System Startup Script
# Starts all components: Node.js orchestrator, Python neural processor, and services

set -e

echo "🧠 Starting Synapse Neural Coordination System..."
echo "================================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

# Function to check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        return 0
    else
        return 1
    fi
}

# Function to kill process on port
kill_port() {
    local port=$1
    if check_port $port; then
        echo -e "${YELLOW}Port $port is in use. Killing existing process...${NC}"
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
}

# Check and install dependencies
echo "📦 Checking dependencies..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}Node.js is not installed!${NC}"
    exit 1
fi

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}Python 3 is not installed!${NC}"
    exit 1
fi

# Install Node dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing Node.js dependencies..."
    npm install
fi

# Install Python dependencies if needed
if ! python3 -c "import fastapi" 2>/dev/null; then
    echo "📦 Installing Python dependencies..."
    pip3 install fastapi uvicorn aiohttp pydantic python-dotenv
fi

# Clean up old processes
echo "🧹 Cleaning up old processes..."
kill_port 8080  # Main server
kill_port 8001  # Neural API
kill_port 8000  # Cortex
kill_port 5173  # NeuroGarden

# Create log directory
mkdir -p logs

# Start Python Neural API Server
echo -e "${GREEN}🧠 Starting Neural Processing API (Python)...${NC}"
python3 src/neural_api_server.py > logs/neural_api.log 2>&1 &
NEURAL_PID=$!
echo "   Neural API PID: $NEURAL_PID (Port 8001)"

# Wait for Neural API to start
echo "   Waiting for Neural API to be ready..."
for i in {1..30}; do
    if curl -s http://localhost:8001/health > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ Neural API is ready${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "   ${YELLOW}⚠️ Neural API may not be fully ready${NC}"
    fi
    sleep 1
done

# Start main Node.js server
echo -e "${GREEN}🚀 Starting Main Synapse Server (Node.js)...${NC}"
npm start > logs/main_server.log 2>&1 &
MAIN_PID=$!
echo "   Main Server PID: $MAIN_PID (Port 8080)"

# Wait for main server to start
echo "   Waiting for Main Server to be ready..."
for i in {1..30}; do
    if curl -s http://localhost:8080 > /dev/null 2>&1; then
        echo -e "   ${GREEN}✅ Main Server is ready${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "   ${YELLOW}⚠️ Main Server may not be fully ready${NC}"
    fi
    sleep 1
done

# Create PID file for easy shutdown
echo "$NEURAL_PID" > .pids/neural_api.pid
echo "$MAIN_PID" > .pids/main_server.pid
mkdir -p .pids

# Display status
echo ""
echo "================================================"
echo -e "${GREEN}🎉 Synapse System Started Successfully!${NC}"
echo "================================================"
echo ""
echo "📍 Service URLs:"
echo "   Main API:        http://localhost:8080"
echo "   Neural API:      http://localhost:8001"
echo "   Neural API Docs: http://localhost:8001/docs"
echo ""
echo "📊 Health Check Endpoints:"
echo "   Main:   http://localhost:8080/health"
echo "   Neural: http://localhost:8001/health"
echo ""
echo "📝 Logs:"
echo "   Main Server: logs/main_server.log"
echo "   Neural API:  logs/neural_api.log"
echo ""
echo "🛑 To stop all services: ./scripts/stop-all.sh"
echo ""
echo "💡 Tips:"
echo "   - Use 'tail -f logs/*.log' to monitor logs"
echo "   - Check http://localhost:8001/docs for API documentation"
echo "   - Test neural processing: curl -X POST http://localhost:8080/api/neural/process -H 'Content-Type: application/json' -d '{\"text\":\"Hello world\"}'"
echo ""

# Keep script running and show logs
echo "📋 Following logs (Ctrl+C to exit)..."
echo "================================================"
tail -f logs/*.log