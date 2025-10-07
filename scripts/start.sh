#!/bin/bash

# Synapse Startup Script
# Starts the complete Synapse neural coordination system

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SYNAPSE_ROOT="/home/chris/dev/projects/claude/synapse"
NODE_ENV="${NODE_ENV:-development}"
WAIT_TIMEOUT=30

log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        error "Node.js is not installed. Please install Node.js >= 16.0.0"
    fi
    
    # Check Node.js version
    NODE_VERSION=$(node -v | sed 's/v//')
    REQUIRED_VERSION="16.0.0"
    if ! npx semver -r ">=$REQUIRED_VERSION" "$NODE_VERSION" &> /dev/null; then
        error "Node.js version $NODE_VERSION is not supported. Please install Node.js >= $REQUIRED_VERSION"
    fi
    
    # Check npm
    if ! command -v npm &> /dev/null; then
        error "npm is not installed"
    fi
    
    log "Prerequisites check passed ✓"
}

# Setup environment
setup_environment() {
    log "Setting up environment..."
    
    cd "$SYNAPSE_ROOT"
    
    # Create necessary directories
    mkdir -p logs data tmp
    
    # Copy environment file if it doesn't exist
    if [ ! -f ".env" ] && [ -f "env.example" ]; then
        cp env.example .env
        warn "Created .env file from env.example. Please review and update configuration."
    fi
    
    # Install dependencies if needed
    if [ ! -d "node_modules" ] || [ ! -f "node_modules/.package-lock.json" ]; then
        log "Installing dependencies..."
        npm install
    fi
    
    log "Environment setup complete ✓"
}

# Check if port is available
check_port() {
    local port=$1
    local service=$2
    
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        warn "Port $port is already in use. $service may not start properly."
        return 1
    fi
    return 0
}

# Wait for service to be ready
wait_for_service() {
    local url=$1
    local service_name=$2
    local timeout=$3
    
    log "Waiting for $service_name to be ready..."
    
    local count=0
    while [ $count -lt $timeout ]; do
        if curl -s "$url/health" >/dev/null 2>&1; then
            log "$service_name is ready ✓"
            return 0
        fi
        
        sleep 1
        count=$((count + 1))
    done
    
    error "$service_name failed to start within ${timeout}s"
}

# Start Synapse system
start_synapse() {
    log "Starting Synapse Neural Coordination System..."
    
    # Check port availability
    check_port 3000 "Synapse Orchestrator"
    check_port 3001 "Cortex Module"
    check_port 3002 "NeuroGarden Module"
    
    # Set environment
    export NODE_ENV="$NODE_ENV"
    export SYNAPSE_ROOT="$SYNAPSE_ROOT"
    
    # Start the main orchestrator
    log "Starting Synapse orchestrator on port 3000..."
    node src/index.js &
    ORCHESTRATOR_PID=$!
    
    # Wait for orchestrator to be ready
    wait_for_service "http://localhost:3000" "Synapse Orchestrator" $WAIT_TIMEOUT
    
    log "✅ Synapse system started successfully!"
    log ""
    log "🌐 Access points:"
    log "  • Orchestrator: http://localhost:3000"
    log "  • Cortex:       http://localhost:3001"
    log "  • NeuroGarden:  http://localhost:3002"
    log ""
    log "📊 Status endpoints:"
    log "  • Health:       http://localhost:3000/health"
    log "  • Status:       http://localhost:3000/status"
    log ""
    log "🔧 Management:"
    log "  • Stop:         Ctrl+C or kill $ORCHESTRATOR_PID"
    log "  • Logs:         tail -f logs/*.log"
    log "  • Monitor:      npm run sparc:monitor"
    log ""
    
    # Store PID for management
    echo $ORCHESTRATOR_PID > tmp/synapse.pid
    
    # Wait for orchestrator process
    wait $ORCHESTRATOR_PID
}

# Stop Synapse system
stop_synapse() {
    log "Stopping Synapse system..."
    
    if [ -f tmp/synapse.pid ]; then
        local pid=$(cat tmp/synapse.pid)
        if kill -0 "$pid" 2>/dev/null; then
            log "Stopping orchestrator (PID: $pid)..."
            kill -TERM "$pid"
            
            # Wait for graceful shutdown
            local count=0
            while kill -0 "$pid" 2>/dev/null && [ $count -lt 10 ]; do
                sleep 1
                count=$((count + 1))
            done
            
            # Force kill if still running
            if kill -0 "$pid" 2>/dev/null; then
                warn "Force stopping orchestrator..."
                kill -KILL "$pid"
            fi
        fi
        
        rm -f tmp/synapse.pid
    fi
    
    # Kill any remaining Node.js processes on our ports
    for port in 3000 3001 3002; do
        local pid=$(lsof -ti:$port 2>/dev/null || true)
        if [ -n "$pid" ]; then
            log "Stopping process on port $port (PID: $pid)..."
            kill -TERM "$pid" 2>/dev/null || true
        fi
    done
    
    log "Synapse system stopped ✓"
}

# Show status
show_status() {
    log "Synapse System Status:"
    log ""
    
    # Check orchestrator
    if curl -s "http://localhost:3000/health" >/dev/null 2>&1; then
        echo -e "  ${GREEN}● Orchestrator${NC} - Running on port 3000"
        
        # Get detailed status
        local status=$(curl -s "http://localhost:3000/status" 2>/dev/null || echo "{}")
        if command -v jq >/dev/null 2>&1; then
            echo "    $(echo "$status" | jq -r '.orchestrator.status // "unknown"')"
            echo "    Uptime: $(echo "$status" | jq -r '.orchestrator.uptime // 0 | . / 1000 | floor')s"
        fi
    else
        echo -e "  ${RED}● Orchestrator${NC} - Not running"
    fi
    
    # Check Cortex
    if curl -s "http://localhost:3001/health" >/dev/null 2>&1; then
        echo -e "  ${GREEN}● Cortex${NC} - Running on port 3001"
    else
        echo -e "  ${RED}● Cortex${NC} - Not running"
    fi
    
    # Check NeuroGarden
    if curl -s "http://localhost:3002/health" >/dev/null 2>&1; then
        echo -e "  ${GREEN}● NeuroGarden${NC} - Running on port 3002"
    else
        echo -e "  ${RED}● NeuroGarden${NC} - Not running"
    fi
    
    log ""
}

# Handle cleanup on exit
cleanup() {
    if [ "${1:-}" != "manual" ]; then
        log "Received shutdown signal, stopping Synapse..."
        stop_synapse
    fi
}

trap cleanup EXIT TERM INT

# Main execution
main() {
    case "${1:-start}" in
        "start")
            check_prerequisites
            setup_environment
            start_synapse
            ;;
        "stop")
            stop_synapse
            ;;
        "restart")
            stop_synapse
            sleep 2
            check_prerequisites
            setup_environment
            start_synapse
            ;;
        "status")
            show_status
            ;;
        "setup")
            check_prerequisites
            setup_environment
            log "Setup complete. Run '$0 start' to start Synapse."
            ;;
        "help"|"--help"|"-h")
            echo "Usage: $0 [command]"
            echo ""
            echo "Commands:"
            echo "  start    - Start Synapse system (default)"
            echo "  stop     - Stop Synapse system"
            echo "  restart  - Restart Synapse system"
            echo "  status   - Show system status"
            echo "  setup    - Setup environment and dependencies"
            echo "  help     - Show this help"
            echo ""
            ;;
        *)
            error "Unknown command: $1. Use '$0 help' for usage."
            ;;
    esac
}

# Run main function
main "$@"