#!/bin/bash
# Synapse Service Manager
# Comprehensive service management with health checks and monitoring

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

# Configuration
MAIN_PORT=8080
NEURAL_API_PORT=8001
CORTEX_PORT=8000
NEUROGARDEN_PORT=5173

# Service definitions
declare -A SERVICES=(
    ["main"]="Main Coordinator:8080:node:src/index.js"
    ["neural-api"]="Neural API:8001:python:src/neural_api_server.py"
    ["cortex"]="Cortex:8000:node:src/cortex/server.js"
    ["neurogarden"]="NeuroGarden:5173:vite:src/neurogarden"
)

# Check if port is in use
check_port() {
    local port=$1
    lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1
    return $?
}

# Get process on port
get_process_on_port() {
    local port=$1
    lsof -Pi :$port -sTCP:LISTEN -t 2>/dev/null | head -1
}

# Health check endpoint
health_check() {
    local service=$1
    local port=$2

    case $service in
        main)
            curl -sf http://localhost:$port/health >/dev/null 2>&1
            ;;
        neural-api)
            curl -sf http://localhost:$port/health >/dev/null 2>&1
            ;;
        cortex)
            curl -sf http://localhost:$port/health >/dev/null 2>&1
            ;;
        neurogarden)
            curl -sf http://localhost:$port/ >/dev/null 2>&1
            ;;
        *)
            return 1
            ;;
    esac
    return $?
}

# Start service with PM2
start_service() {
    local service=$1
    local info="${SERVICES[$service]}"
    IFS=':' read -r name port type path <<< "$info"

    echo -e "${BLUE}Starting $name on port $port...${NC}"

    # Check if already running
    if check_port $port; then
        echo -e "${YELLOW}Port $port is already in use${NC}"
        return 0
    fi

    case $type in
        node)
            pm2 start "$path" --name "synapse-$service" -- --port=$port
            ;;
        python)
            pm2 start python3 --name "synapse-$service" --interpreter none -- "$path"
            ;;
        vite)
            cd "$path"
            pm2 start "npm run dev" --name "synapse-$service"
            cd "$PROJECT_ROOT"
            ;;
    esac

    # Wait for service to be ready
    echo -n "   Waiting for service to be ready"
    for i in {1..30}; do
        sleep 1
        echo -n "."
        if health_check "$service" "$port"; then
            echo -e " ${GREEN}✅${NC}"
            return 0
        fi
    done

    echo -e " ${RED}❌ Failed to start${NC}"
    return 1
}

# Stop service
stop_service() {
    local service=$1
    local info="${SERVICES[$service]}"
    IFS=':' read -r name port type path <<< "$info"

    echo -e "${BLUE}Stopping $name...${NC}"
    pm2 stop "synapse-$service" 2>/dev/null || true
    pm2 delete "synapse-$service" 2>/dev/null || true

    # Force kill if still running
    if check_port $port; then
        local pid=$(get_process_on_port $port)
        if [ ! -z "$pid" ]; then
            kill -9 $pid 2>/dev/null || true
        fi
    fi

    echo -e "${GREEN}✅ Stopped${NC}"
}

# Restart service
restart_service() {
    local service=$1
    stop_service "$service"
    sleep 2
    start_service "$service"
}

# Show service status
show_status() {
    echo -e "\n${BLUE}═══════════════════════════════════════════${NC}"
    echo -e "${BLUE}   Synapse Service Status${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════${NC}\n"

    for service in "${!SERVICES[@]}"; do
        local info="${SERVICES[$service]}"
        IFS=':' read -r name port type path <<< "$info"

        printf "%-20s " "$name"

        if check_port $port; then
            if health_check "$service" "$port"; then
                echo -e "${GREEN}● RUNNING${NC} (port $port, PID $(get_process_on_port $port))"
            else
                echo -e "${YELLOW}● DEGRADED${NC} (port $port, health check failed)"
            fi
        else
            echo -e "${RED}● STOPPED${NC}"
        fi
    done

    echo -e "\n${BLUE}PM2 Process List:${NC}"
    pm2 list 2>/dev/null | grep synapse || echo "  No PM2 processes running"

    echo -e "\n${BLUE}Quick Commands:${NC}"
    echo "  $0 start [service]    - Start service(s)"
    echo "  $0 stop [service]     - Stop service(s)"
    echo "  $0 restart [service]  - Restart service(s)"
    echo "  $0 logs [service]     - View logs"
    echo "  $0 health             - Detailed health check"
    echo ""
}

# Detailed health check
detailed_health() {
    echo -e "\n${BLUE}═══════════════════════════════════════════${NC}"
    echo -e "${BLUE}   Detailed Health Check${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════${NC}\n"

    # Main Coordinator
    echo -e "${BLUE}Main Coordinator (Port $MAIN_PORT):${NC}"
    if curl -sf http://localhost:$MAIN_PORT/health | python3 -m json.tool 2>/dev/null; then
        echo -e "${GREEN}✅ Healthy${NC}"
    else
        echo -e "${RED}❌ Unhealthy${NC}"
    fi
    echo ""

    # Neural API
    echo -e "${BLUE}Neural API (Port $NEURAL_API_PORT):${NC}"
    if curl -sf http://localhost:$NEURAL_API_PORT/health | python3 -m json.tool 2>/dev/null; then
        echo -e "${GREEN}✅ Healthy${NC}"
    else
        echo -e "${RED}❌ Unhealthy${NC}"
    fi
    echo ""

    # NeuroGarden
    echo -e "${BLUE}NeuroGarden (Port $NEUROGARDEN_PORT):${NC}"
    if curl -sf http://localhost:$NEUROGARDEN_PORT/ >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Healthy${NC}"
    else
        echo -e "${RED}❌ Unhealthy${NC}"
    fi
    echo ""
}

# View logs
show_logs() {
    local service=$1
    if [ -z "$service" ]; then
        pm2 logs
    else
        pm2 logs "synapse-$service"
    fi
}

# Start all services
start_all() {
    echo -e "${GREEN}🚀 Starting all Synapse services...${NC}\n"

    # Start in dependency order
    start_service "neural-api"
    sleep 2
    start_service "main"
    sleep 2
    start_service "neurogarden"

    echo -e "\n${GREEN}✅ All services started${NC}\n"
    show_status
}

# Stop all services
stop_all() {
    echo -e "${YELLOW}🛑 Stopping all Synapse services...${NC}\n"

    for service in "${!SERVICES[@]}"; do
        stop_service "$service"
    done

    echo -e "\n${GREEN}✅ All services stopped${NC}"
}

# Main command handler
case "${1:-status}" in
    start)
        if [ -z "$2" ]; then
            start_all
        else
            start_service "$2"
            show_status
        fi
        ;;

    stop)
        if [ -z "$2" ]; then
            stop_all
        else
            stop_service "$2"
        fi
        ;;

    restart)
        if [ -z "$2" ]; then
            stop_all
            sleep 2
            start_all
        else
            restart_service "$2"
            show_status
        fi
        ;;

    status)
        show_status
        ;;

    health)
        detailed_health
        ;;

    logs)
        show_logs "$2"
        ;;

    *)
        echo "Usage: $0 {start|stop|restart|status|health|logs} [service]"
        echo ""
        echo "Services: main, neural-api, cortex, neurogarden"
        echo ""
        exit 1
        ;;
esac