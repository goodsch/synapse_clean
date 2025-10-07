#!/bin/bash
#
# Start Synapse Webhook Server
# Epic: WEBHOOK-SERVER
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting Synapse Webhook Server...${NC}"

# Check if we're in the right directory
if [ ! -f "src/cortex/api/webhooks/server.py" ]; then
    echo -e "${RED}Error: Must run from project root${NC}"
    exit 1
fi

# Load environment variables
if [ -f ".env" ]; then
    echo -e "${YELLOW}Loading environment variables from .env${NC}"
    export $(cat .env | grep -v '^#' | xargs)
fi

# Set defaults if not in environment
export WEBHOOK_HOST="${WEBHOOK_HOST:-0.0.0.0}"
export WEBHOOK_PORT="${WEBHOOK_PORT:-8001}"
export DEBUG="${DEBUG:-false}"
export LOG_LEVEL="${LOG_LEVEL:-INFO}"

# Redis settings
export REDIS_HOST="${REDIS_HOST:-localhost}"
export REDIS_PORT="${REDIS_PORT:-6379}"
export REDIS_WEBHOOK_DB="${REDIS_WEBHOOK_DB:-1}"

# Cortex integration
export CORTEX_URL="${CORTEX_URL:-http://localhost:8000}"

# Smart hooks
export HOOKS_PATH="${HOOKS_PATH:-.claude/hooks/synapse-updates.sh}"

# Create logs directory
mkdir -p logs

# Check Redis connection
echo -e "${YELLOW}Checking Redis connection...${NC}"
if command -v redis-cli &> /dev/null; then
    if redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping &> /dev/null; then
        echo -e "${GREEN}Redis connection OK${NC}"
    else
        echo -e "${RED}Warning: Cannot connect to Redis at $REDIS_HOST:$REDIS_PORT${NC}"
        echo -e "${YELLOW}Event queue will not work without Redis${NC}"
    fi
else
    echo -e "${YELLOW}redis-cli not found, skipping connection check${NC}"
fi

# Install dependencies if needed
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}Creating virtual environment...${NC}"
    python3 -m venv venv
fi

echo -e "${YELLOW}Activating virtual environment...${NC}"
source venv/bin/activate

echo -e "${YELLOW}Installing/updating dependencies...${NC}"
pip install -q -r src/cortex/api/webhooks/requirements.txt

# Start the server
echo -e "${GREEN}Starting webhook server on $WEBHOOK_HOST:$WEBHOOK_PORT${NC}"
echo -e "${GREEN}Cortex URL: $CORTEX_URL${NC}"
echo -e "${GREEN}Log level: $LOG_LEVEL${NC}"
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop${NC}"
echo ""

# Run the server
python -m src.cortex.api.webhooks.server
