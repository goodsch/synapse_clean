#!/bin/bash
#
# Start Synapse Event Processor
# Epic: WEBHOOK-SERVER
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting Synapse Event Processor...${NC}"

# Check if we're in the right directory
if [ ! -f "src/cortex/api/webhooks/event_processor.py" ]; then
    echo -e "${RED}Error: Must run from project root${NC}"
    exit 1
fi

# Load environment variables
if [ -f ".env" ]; then
    echo -e "${YELLOW}Loading environment variables from .env${NC}"
    export $(cat .env | grep -v '^#' | xargs)
fi

# Set defaults
export LOG_LEVEL="${LOG_LEVEL:-INFO}"
export WEBHOOK_WORKERS="${WEBHOOK_WORKERS:-4}"
export REDIS_HOST="${REDIS_HOST:-localhost}"
export REDIS_PORT="${REDIS_PORT:-6379}"
export REDIS_WEBHOOK_DB="${REDIS_WEBHOOK_DB:-1}"
export CORTEX_URL="${CORTEX_URL:-http://localhost:8000}"
export HOOKS_PATH="${HOOKS_PATH:-.claude/hooks/synapse-updates.sh}"

# Create logs directory
mkdir -p logs

# Activate virtual environment
if [ -d "venv" ]; then
    source venv/bin/activate
fi

echo -e "${GREEN}Starting event processor with $WEBHOOK_WORKERS workers${NC}"
echo -e "${GREEN}Cortex URL: $CORTEX_URL${NC}"
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop${NC}"
echo ""

# Run the processor
python -c "
import asyncio
import logging
from src.cortex.api.webhooks.event_processor import EventProcessor
from src.cortex.api.webhooks.config import load_config, get_logging_config

# Setup logging
logging.config.dictConfig(get_logging_config())

# Load config and start processor
config = load_config()
processor = EventProcessor(config)

try:
    asyncio.run(processor.start())
except KeyboardInterrupt:
    print('\nStopping event processor...')
    asyncio.run(processor.stop())
"
