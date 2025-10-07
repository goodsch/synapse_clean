#!/bin/bash

# Synapse Backend Shutdown Script
# This script gracefully stops all Synapse backend services

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"
LOGS_DIR="$PROJECT_ROOT/logs"

echo -e "${BLUE}🛑 Stopping Synapse Backend Infrastructure${NC}"
echo -e "${BLUE}=======================================${NC}"

# Function to stop process by PID file
stop_service_by_pid() {
    local pid_file=$1
    local service_name=$2
    
    if [ -f "$pid_file" ]; then
        local pid=$(cat "$pid_file")
        
        if kill -0 "$pid" 2>/dev/null; then
            echo -e "${YELLOW}🛑 Stopping $service_name (PID: $pid)...${NC}"
            
            # Send SIGTERM for graceful shutdown
            kill -TERM "$pid"
            
            # Wait up to 10 seconds for graceful shutdown
            local count=0
            while kill -0 "$pid" 2>/dev/null && [ $count -lt 10 ]; do
                sleep 1
                count=$((count + 1))
            done
            
            # Force kill if still running
            if kill -0 "$pid" 2>/dev/null; then
                echo -e "${YELLOW}⚠️  Force stopping $service_name...${NC}"
                kill -KILL "$pid" 2>/dev/null || true
            fi
            
            echo -e "${GREEN}✅ $service_name stopped${NC}"
        else
            echo -e "${YELLOW}⚠️  $service_name was not running${NC}"
        fi
        
        # Remove PID file
        rm -f "$pid_file"
    else
        echo -e "${YELLOW}⚠️  No PID file found for $service_name${NC}"
    fi
}

# Function to stop processes by name
stop_processes_by_name() {
    local process_name=$1
    local service_name=$2
    
    echo -e "${YELLOW}🔍 Looking for $service_name processes...${NC}"
    
    local pids=$(pgrep -f "$process_name" 2>/dev/null || true)
    
    if [ -n "$pids" ]; then
        echo -e "${YELLOW}🛑 Stopping $service_name processes: $pids${NC}"
        
        for pid in $pids; do
            if kill -0 "$pid" 2>/dev/null; then
                kill -TERM "$pid" 2>/dev/null || true
            fi
        done
        
        # Wait for graceful shutdown
        sleep 3
        
        # Force kill any remaining processes
        for pid in $pids; do
            if kill -0 "$pid" 2>/dev/null; then
                kill -KILL "$pid" 2>/dev/null || true
            fi
        done
        
        echo -e "${GREEN}✅ $service_name processes stopped${NC}"
    else
        echo -e "${YELLOW}⚠️  No $service_name processes found${NC}"
    fi
}

# Stop services by PID files
if [ -d "$LOGS_DIR" ]; then
    stop_service_by_pid "$LOGS_DIR/synapse-main.pid" "Synapse Main Server"
    stop_service_by_pid "$LOGS_DIR/cortex.pid" "Cortex Engine"
    stop_service_by_pid "$LOGS_DIR/neurogarden.pid" "NeuroGarden Frontend"
else
    echo -e "${YELLOW}⚠️  Logs directory not found, using process name matching${NC}"
fi

# Stop any remaining processes by name pattern
stop_processes_by_name "src/index.js" "Synapse Main Server"
stop_processes_by_name "cortex.*main.py" "Cortex Engine"
stop_processes_by_name "neurogarden.*npm.*dev" "NeuroGarden Frontend"

# Stop any Node.js processes running from our project directory
echo -e "${YELLOW}🔍 Cleaning up any remaining Node.js processes...${NC}"
pkill -f "$PROJECT_ROOT" 2>/dev/null || true

# Stop Python processes related to Cortex
echo -e "${YELLOW}🔍 Cleaning up any remaining Python processes...${NC}"
pkill -f "cortex.*main.py" 2>/dev/null || true

# Clean up any remaining processes using our ports
echo -e "${YELLOW}🔍 Checking for processes using our ports...${NC}"

for port in 8080 8000 5173; do
    local pid=$(lsof -ti:$port 2>/dev/null || true)
    if [ -n "$pid" ]; then
        echo -e "${YELLOW}🛑 Stopping process using port $port (PID: $pid)${NC}"
        kill -TERM "$pid" 2>/dev/null || true
        sleep 2
        kill -KILL "$pid" 2>/dev/null || true
    fi
done

# Clean up PID files
if [ -d "$LOGS_DIR" ]; then
    rm -f "$LOGS_DIR"/*.pid
fi

# Display final status
echo -e "${BLUE}=======================================${NC}"
echo -e "${GREEN}✅ Synapse Backend Infrastructure stopped${NC}"
echo -e "${BLUE}=======================================${NC}"

# Check if any related processes are still running
remaining_processes=$(pgrep -f "synapse\|cortex\|neurogarden" 2>/dev/null || true)
if [ -n "$remaining_processes" ]; then
    echo -e "${YELLOW}⚠️  Warning: Some related processes may still be running:${NC}"
    ps aux | grep -E "(synapse|cortex|neurogarden)" | grep -v grep || true
    echo -e "${YELLOW}💡 You may need to stop them manually if they're not related to this project${NC}"
else
    echo -e "${GREEN}✅ All Synapse processes have been stopped cleanly${NC}"
fi

echo -e "${BLUE}💡 Use 'scripts/start-backend.sh' to restart services${NC}"