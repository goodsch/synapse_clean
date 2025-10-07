#!/bin/bash

###############################################################################
# Synapse UI Stack Shutdown Script
# Stops all backend services and the NeuroGarden frontend
###############################################################################

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Synapse UI Stack Shutdown${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Function to stop a service
stop_service() {
  local name=$1
  local pidfile="/tmp/synapse-$name.pid"

  if [ -f "$pidfile" ]; then
    local pid=$(cat "$pidfile")

    if ps -p $pid > /dev/null 2>&1; then
      echo -e "${YELLOW}Stopping $name (PID: $pid)...${NC}"
      kill $pid

      # Wait for process to stop
      local attempts=0
      while ps -p $pid > /dev/null 2>&1 && [ $attempts -lt 10 ]; do
        sleep 1
        attempts=$((attempts + 1))
      done

      if ps -p $pid > /dev/null 2>&1; then
        echo -e "${RED}Force killing $name...${NC}"
        kill -9 $pid
      fi

      echo -e "${GREEN}✓ $name stopped${NC}"
    else
      echo -e "${YELLOW}⚠ $name is not running (stale PID file)${NC}"
    fi

    rm -f "$pidfile"
  else
    echo -e "${YELLOW}⚠ No PID file found for $name${NC}"
  fi
}

# Stop services in reverse order
stop_service "neurogarden"
stop_service "cortex-api"
stop_service "neural-api"

# Clean up log files
echo -e "\n${YELLOW}Cleaning up log files...${NC}"
rm -f /tmp/synapse-*.log

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}All services stopped${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""