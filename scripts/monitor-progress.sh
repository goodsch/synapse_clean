#!/bin/bash

# Synapse Progress Monitoring Script
# Real-time monitoring dashboard for the Synapse neural coordination system

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# Configuration
REFRESH_INTERVAL=5
MAX_LOG_LINES=20
SYNAPSE_ROOT="/home/chris/dev/projects/claude/synapse"

# Terminal handling
cleanup_terminal() {
    tput cnorm  # Show cursor
    clear
    echo "Monitoring stopped."
    exit 0
}

trap cleanup_terminal EXIT TERM INT

# Hide cursor for cleaner display
tput civis

# Get terminal dimensions
get_terminal_size() {
    ROWS=$(tput lines)
    COLS=$(tput cols)
}

# Draw separator line
draw_separator() {
    local char=${1:-"═"}
    printf "${BLUE}"
    printf "%*s\n" $COLS | tr ' ' "$char"
    printf "${NC}"
}

# Draw header
draw_header() {
    clear
    get_terminal_size
    
    echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BOLD}${CYAN}║${NC}${BOLD}            SYNAPSE NEURAL COORDINATION MONITOR            ${CYAN}║${NC}"
    echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${BLUE}Refresh: ${REFRESH_INTERVAL}s | Time: $(date '+%H:%M:%S') | Terminal: ${COLS}x${ROWS}${NC}"
    draw_separator "─"
}

# Check service status
check_service() {
    local url=$1
    local timeout=2
    
    if curl -m $timeout -s "$url/health" >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Get service info
get_service_info() {
    local url=$1
    local timeout=2
    
    curl -m $timeout -s "$url/status" 2>/dev/null || echo "{}"
}

# Format uptime
format_uptime() {
    local uptime_ms=$1
    local uptime_s=$((uptime_ms / 1000))
    local hours=$((uptime_s / 3600))
    local minutes=$(((uptime_s % 3600) / 60))
    local seconds=$((uptime_s % 60))
    
    printf "%02d:%02d:%02d" $hours $minutes $seconds
}

# Format memory usage
format_memory() {
    local bytes=$1
    local mb=$((bytes / 1024 / 1024))
    echo "${mb}MB"
}

# Draw system overview
draw_system_overview() {
    echo -e "${BOLD}${GREEN}SYSTEM OVERVIEW${NC}"
    draw_separator "─"
    
    # Check each service
    local orchestrator_status="DOWN"
    local cortex_status="DOWN"
    local neurogarden_status="DOWN"
    
    if check_service "http://localhost:3000"; then
        orchestrator_status="UP"
    fi
    
    if check_service "http://localhost:3001"; then
        cortex_status="UP"
    fi
    
    if check_service "http://localhost:3002"; then
        neurogarden_status="UP"
    fi
    
    # Display status
    printf "%-20s" "Orchestrator:"
    if [ "$orchestrator_status" = "UP" ]; then
        echo -e "${GREEN}●${NC} Running on port 3000"
    else
        echo -e "${RED}●${NC} Not running"
    fi
    
    printf "%-20s" "Cortex:"
    if [ "$cortex_status" = "UP" ]; then
        echo -e "${GREEN}●${NC} Running on port 3001"
    else
        echo -e "${RED}●${NC} Not running"
    fi
    
    printf "%-20s" "NeuroGarden:"
    if [ "$neurogarden_status" = "UP" ]; then
        echo -e "${GREEN}●${NC} Running on port 3002"
    else
        echo -e "${RED}●${NC} Not running"
    fi
    
    echo ""
}

# Draw service details
draw_service_details() {
    echo -e "${BOLD}${CYAN}SERVICE DETAILS${NC}"
    draw_separator "─"
    
    # Orchestrator details
    if check_service "http://localhost:3000"; then
        local info=$(get_service_info "http://localhost:3000")
        
        echo -e "${YELLOW}Orchestrator:${NC}"
        if command -v jq >/dev/null 2>&1; then
            local status=$(echo "$info" | jq -r '.orchestrator.status // "unknown"')
            local uptime=$(echo "$info" | jq -r '.orchestrator.uptime // 0')
            local session=$(echo "$info" | jq -r '.orchestrator.sessionId // "unknown"' | cut -c1-8)
            local services=$(echo "$info" | jq -r '.orchestrator.servicesCount // 0')
            
            printf "  Status: %s | Uptime: %s | Session: %s | Services: %s\n" \
                "$status" "$(format_uptime $uptime)" "$session" "$services"
        else
            echo "  Status: Running (jq not available for detailed info)"
        fi
        echo ""
    fi
    
    # Cortex details
    if check_service "http://localhost:3001"; then
        local info=$(get_service_info "http://localhost:3001")
        
        echo -e "${YELLOW}Cortex (Neural Coordination):${NC}"
        if command -v jq >/dev/null 2>&1; then
            local status=$(echo "$info" | jq -r '.status // "unknown"')
            local uptime=$(echo "$info" | jq -r '.uptime // 0')
            local networks=$(echo "$info" | jq -r '.components.neuralNetworks.active // 0')
            local agents=$(echo "$info" | jq -r '.components.agents.active // 0')
            local sessions=$(echo "$info" | jq -r '.components.coordination.sessions // 0')
            
            printf "  Status: %s | Uptime: %s\n" "$status" "$(format_uptime $uptime)"
            printf "  Networks: %s | Agents: %s | Sessions: %s\n" "$networks" "$agents" "$sessions"
        else
            echo "  Status: Running"
        fi
        echo ""
    fi
    
    # NeuroGarden details
    if check_service "http://localhost:3002"; then
        local info=$(get_service_info "http://localhost:3002")
        
        echo -e "${YELLOW}NeuroGarden (Neural Processing):${NC}"
        if command -v jq >/dev/null 2>&1; then
            local status=$(echo "$info" | jq -r '.status // "unknown"')
            local uptime=$(echo "$info" | jq -r '.uptime // 0')
            local models=$(echo "$info" | jq -r '.components.neuralModels.total // 0')
            local training=$(echo "$info" | jq -r '.components.trainingJobs.running // 0')
            local patterns=$(echo "$info" | jq -r '.components.patterns.learned // 0')
            
            printf "  Status: %s | Uptime: %s\n" "$status" "$(format_uptime $uptime)"
            printf "  Models: %s | Training: %s | Patterns: %s\n" "$models" "$training" "$patterns"
        else
            echo "  Status: Running"
        fi
        echo ""
    fi
}

# Draw performance metrics
draw_performance_metrics() {
    echo -e "${BOLD}${MAGENTA}PERFORMANCE METRICS${NC}"
    draw_separator "─"
    
    # System resources
    local cpu_usage="N/A"
    local mem_usage="N/A"
    local load_avg="N/A"
    
    # Get CPU usage (if available)
    if command -v top >/dev/null 2>&1; then
        cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | sed 's/%us,//' || echo "N/A")
    fi
    
    # Get memory usage
    if command -v free >/dev/null 2>&1; then
        local mem_info=$(free -m | awk 'NR==2{printf "%.1f%%", $3*100/$2}' || echo "N/A")
        mem_usage="$mem_info"
    fi
    
    # Get load average
    if [ -f /proc/loadavg ]; then
        load_avg=$(cat /proc/loadavg | awk '{print $1}')
    fi
    
    printf "%-15s %s\n" "CPU Usage:" "$cpu_usage"
    printf "%-15s %s\n" "Memory Usage:" "$mem_usage"
    printf "%-15s %s\n" "Load Average:" "$load_avg"
    
    # Node.js processes
    local node_processes=$(pgrep -f "node.*synapse\|node.*cortex\|node.*neurogarden" | wc -l || echo "0")
    printf "%-15s %s\n" "Node Processes:" "$node_processes"
    
    echo ""
}

# Draw recent logs
draw_recent_logs() {
    echo -e "${BOLD}${GREEN}RECENT ACTIVITY${NC}"
    draw_separator "─"
    
    local log_files=("$SYNAPSE_ROOT/logs/synapse.log" "$SYNAPSE_ROOT/logs/cortex.log" "$SYNAPSE_ROOT/logs/neurogarden.log")
    local found_logs=0
    
    for log_file in "${log_files[@]}"; do
        if [ -f "$log_file" ]; then
            found_logs=1
            local log_name=$(basename "$log_file" .log)
            echo -e "${YELLOW}${log_name}:${NC}"
            
            # Show last few lines with timestamp filtering
            tail -n 5 "$log_file" 2>/dev/null | while IFS= read -r line; do
                echo "  $line"
            done
            echo ""
        fi
    done
    
    if [ $found_logs -eq 0 ]; then
        echo "No log files found in $SYNAPSE_ROOT/logs/"
        echo "Logs will appear here once the system starts generating them."
        echo ""
    fi
}

# Draw Claude Flow integration status
draw_claude_flow_status() {
    echo -e "${BOLD}${CYAN}CLAUDE FLOW INTEGRATION${NC}"
    draw_separator "─"
    
    # Check if Claude Flow is available
    if command -v npx >/dev/null 2>&1; then
        # Try to get swarm status
        local swarm_status="Unknown"
        if timeout 3 npx claude-flow@alpha swarm status >/dev/null 2>&1; then
            swarm_status="Active"
        else
            swarm_status="Inactive"
        fi
        
        printf "%-20s %s\n" "Claude Flow:" "Available"
        printf "%-20s %s\n" "Swarm Status:" "$swarm_status"
        
        # Try to get memory status
        if timeout 3 npx claude-flow@alpha memory list synapse/ >/dev/null 2>&1; then
            local memory_entries=$(timeout 3 npx claude-flow@alpha memory list synapse/ 2>/dev/null | wc -l || echo "0")
            printf "%-20s %s\n" "Memory Entries:" "$memory_entries"
        fi
    else
        echo "npx not available - Claude Flow integration disabled"
    fi
    
    echo ""
}

# Draw help
draw_help() {
    echo -e "${BOLD}${CYAN}CONTROLS${NC}"
    draw_separator "─"
    echo "  q, Q, Ctrl+C  - Quit monitoring"
    echo "  r, R          - Refresh now"
    echo "  h, H          - Toggle help"
    echo "  +             - Increase refresh rate"
    echo "  -             - Decrease refresh rate"
    echo ""
}

# Interactive monitoring
interactive_monitor() {
    local show_help=false
    
    while true; do
        draw_header
        draw_system_overview
        draw_service_details
        draw_performance_metrics
        draw_claude_flow_status
        draw_recent_logs
        
        if [ "$show_help" = true ]; then
            draw_help
        else
            echo -e "${BLUE}Press 'h' for help, 'q' to quit${NC}"
        fi
        
        # Wait for input or timeout
        if read -t $REFRESH_INTERVAL -n 1 -s key 2>/dev/null; then
            case "$key" in
                'q'|'Q')
                    break
                    ;;
                'r'|'R')
                    continue
                    ;;
                'h'|'H')
                    show_help=$([ "$show_help" = true ] && echo false || echo true)
                    ;;
                '+')
                    REFRESH_INTERVAL=$((REFRESH_INTERVAL > 1 ? REFRESH_INTERVAL - 1 : 1))
                    ;;
                '-')
                    REFRESH_INTERVAL=$((REFRESH_INTERVAL + 1))
                    ;;
            esac
        fi
    done
}

# One-time status check
status_check() {
    draw_header
    draw_system_overview
    draw_service_details
    draw_performance_metrics
}

# Show logs
show_logs() {
    local service=${1:-"all"}
    
    case "$service" in
        "orchestrator"|"synapse")
            if [ -f "$SYNAPSE_ROOT/logs/synapse.log" ]; then
                tail -f "$SYNAPSE_ROOT/logs/synapse.log"
            else
                echo "Synapse log file not found"
            fi
            ;;
        "cortex")
            if [ -f "$SYNAPSE_ROOT/logs/cortex.log" ]; then
                tail -f "$SYNAPSE_ROOT/logs/cortex.log"
            else
                echo "Cortex log file not found"
            fi
            ;;
        "neurogarden")
            if [ -f "$SYNAPSE_ROOT/logs/neurogarden.log" ]; then
                tail -f "$SYNAPSE_ROOT/logs/neurogarden.log"
            else
                echo "NeuroGarden log file not found"
            fi
            ;;
        "all"|*)
            if ls "$SYNAPSE_ROOT"/logs/*.log >/dev/null 2>&1; then
                tail -f "$SYNAPSE_ROOT"/logs/*.log
            else
                echo "No log files found in $SYNAPSE_ROOT/logs/"
            fi
            ;;
    esac
}

# Main function
main() {
    cd "$SYNAPSE_ROOT"
    
    case "${1:-monitor}" in
        "monitor"|"")
            interactive_monitor
            ;;
        "status")
            status_check
            ;;
        "logs")
            show_logs "${2:-all}"
            ;;
        "help"|"--help"|"-h")
            echo "Usage: $0 [command] [options]"
            echo ""
            echo "Commands:"
            echo "  monitor  - Interactive monitoring dashboard (default)"
            echo "  status   - One-time status check"
            echo "  logs     - Show logs (optional: orchestrator|cortex|neurogarden|all)"
            echo "  help     - Show this help"
            echo ""
            echo "Interactive controls:"
            echo "  q, Q, Ctrl+C  - Quit"
            echo "  r, R          - Refresh"
            echo "  h, H          - Toggle help"
            echo "  +/-           - Adjust refresh rate"
            echo ""
            ;;
        *)
            echo "Unknown command: $1"
            echo "Use '$0 help' for usage information."
            exit 1
            ;;
    esac
}

# Run main function
main "$@"