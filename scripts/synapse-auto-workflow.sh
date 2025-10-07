#!/bin/bash

# Synapse Automated Workflow Implementation
# Uses Claude-Flow native features for autonomous SPARC pipeline execution

set -euo pipefail

# Configuration
SYNAPSE_ROOT="/home/chris/dev/projects/claude/synapse"
SESSION_ID="synapse-auto-$(date +%s)"
TMUX_SESSION="synapse-workflow"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

# Initialize Claude-Flow with optimal configuration
init_claude_flow() {
    log "Initializing Claude-Flow for Synapse automation..."
    
    # Initialize swarm with mesh topology for maximum coordination
    npx claude-flow@alpha swarm init --topology mesh --max-agents 12 --strategy adaptive
    
    # Set up memory namespaces for coordination
    npx claude-flow@alpha memory namespace create synapse/core
    npx claude-flow@alpha memory namespace create synapse/sparc
    npx claude-flow@alpha memory namespace create synapse/progress
    npx claude-flow@alpha memory namespace create synapse/artifacts
    
    # Store session configuration
    npx claude-flow@alpha memory store synapse/core/session-id "$SESSION_ID"
    npx claude-flow@alpha memory store synapse/core/project-root "$SYNAPSE_ROOT"
    npx claude-flow@alpha memory store synapse/core/start-time "$(date -Iseconds)"
    
    log "Claude-Flow initialized with session ID: $SESSION_ID"
}

# Configure auto-spawn triggers based on file patterns
setup_auto_spawn() {
    log "Setting up auto-spawn triggers..."
    
    # Load auto-spawn rules
    npx claude-flow@alpha hooks register --file "$SYNAPSE_ROOT/hooks/auto-spawn-rules.js"
    
    # Enable automatic agent spawning
    npx claude-flow@alpha config set auto-spawn.enabled true
    npx claude-flow@alpha config set auto-spawn.max-concurrent 8
    npx claude-flow@alpha config set auto-spawn.complexity-threshold 0.7
    
    log "Auto-spawn triggers configured"
}

# Set up GitHub integration
setup_github_integration() {
    log "Configuring GitHub integration..."
    
    # Initialize GitHub swarm if repository detected
    if [ -d ".git" ]; then
        npx claude-flow@alpha github swarm --init --auto-pr --auto-issue
        npx claude-flow@alpha memory store synapse/core/git-enabled true
        log "GitHub integration enabled"
    else
        warn "No Git repository detected, GitHub integration skipped"
        npx claude-flow@alpha memory store synapse/core/git-enabled false
    fi
}

# Execute SPARC pipeline phases
execute_sparc_pipeline() {
    log "Starting SPARC pipeline execution..."
    
    local phases=(
        "specification"
        "pseudocode" 
        "architecture"
        "refinement"
        "implementation"
        "testing"
        "completion"
    )
    
    for phase in "${phases[@]}"; do
        log "Executing SPARC phase: $phase"
        
        # Store current phase in memory
        npx claude-flow@alpha memory store synapse/sparc/current-phase "$phase"
        npx claude-flow@alpha memory store synapse/sparc/phase-start-time "$(date -Iseconds)"
        
        # Execute phase using SPARC configuration
        if npx claude-flow@alpha sparc run "$phase" --config "$SYNAPSE_ROOT/config/sparc-phases.yaml" --autonomous; then
            npx claude-flow@alpha memory store synapse/sparc/phase-status "$phase:completed"
            npx claude-flow@alpha memory store synapse/sparc/phase-end-time "$(date -Iseconds)"
            log "Phase $phase completed successfully"
        else
            error "Phase $phase failed"
        fi
        
        # Brief pause for coordination
        sleep 2
    done
    
    log "SPARC pipeline execution completed"
}

# Set up tmux monitoring session
setup_tmux_monitoring() {
    log "Setting up tmux monitoring session..."
    
    # Kill existing session if it exists
    tmux kill-session -t "$TMUX_SESSION" 2>/dev/null || true
    
    # Create new session
    tmux new-session -d -s "$TMUX_SESSION" -c "$SYNAPSE_ROOT"
    
    # Window 1: Main workflow
    tmux rename-window -t "$TMUX_SESSION:0" "Main"
    
    # Window 2: Swarm monitoring
    tmux new-window -t "$TMUX_SESSION" -n "Swarm"
    tmux send-keys -t "$TMUX_SESSION:Swarm" "$SYNAPSE_ROOT/scripts/monitor-progress.sh" C-m
    
    # Window 3: Memory monitoring
    tmux new-window -t "$TMUX_SESSION" -n "Memory"
    tmux send-keys -t "$TMUX_SESSION:Memory" "watch -n 5 'npx claude-flow@alpha memory list synapse/progress'" C-m
    
    # Window 4: Performance metrics
    tmux new-window -t "$TMUX_SESSION" -n "Metrics"
    tmux send-keys -t "$TMUX_SESSION:Metrics" "watch -n 10 'npx claude-flow@alpha performance report'" C-m
    
    # Window 5: Logs
    tmux new-window -t "$TMUX_SESSION" -n "Logs"
    tmux send-keys -t "$TMUX_SESSION:Logs" "tail -f ~/.claude-flow/logs/synapse-*.log" C-m
    
    # Return to main window
    tmux select-window -t "$TMUX_SESSION:Main"
    
    log "tmux monitoring session '$TMUX_SESSION' created"
    log "Attach with: tmux attach-session -t $TMUX_SESSION"
}

# Monitor and report progress
monitor_progress() {
    log "Starting progress monitoring..."
    
    while true; do
        # Check if all phases are complete
        local completed_phases=$(npx claude-flow@alpha memory search synapse/sparc "phase-status:*:completed" | wc -l)
        
        if [ "$completed_phases" -eq 7 ]; then
            log "All SPARC phases completed successfully!"
            break
        fi
        
        # Update progress metrics
        npx claude-flow@alpha memory store synapse/progress/completed-phases "$completed_phases"
        npx claude-flow@alpha memory store synapse/progress/last-update "$(date -Iseconds)"
        
        sleep 30
    done
}

# Generate final report
generate_final_report() {
    log "Generating final automation report..."
    
    local start_time=$(npx claude-flow@alpha memory retrieve synapse/core/start-time)
    local end_time=$(date -Iseconds)
    
    # Calculate duration
    local duration=$(( $(date -d "$end_time" +%s) - $(date -d "$start_time" +%s) ))
    
    # Store final metrics
    npx claude-flow@alpha memory store synapse/core/end-time "$end_time"
    npx claude-flow@alpha memory store synapse/core/total-duration "$duration"
    npx claude-flow@alpha memory store synapse/core/status "completed"
    
    # Generate performance report
    npx claude-flow@alpha performance report --format detailed > "$SYNAPSE_ROOT/automation-report.txt"
    
    log "Automation completed in ${duration}s. Report saved to automation-report.txt"
}

# Cleanup function
cleanup() {
    log "Cleaning up automation session..."
    npx claude-flow@alpha session end --export-metrics true
    npx claude-flow@alpha swarm destroy
}

# Main execution flow
main() {
    log "Starting Synapse Automated Workflow"
    log "Session ID: $SESSION_ID"
    log "Project Root: $SYNAPSE_ROOT"
    
    # Change to project directory
    cd "$SYNAPSE_ROOT"
    
    # Set up trap for cleanup
    trap cleanup EXIT
    
    # Execute automation steps
    init_claude_flow
    setup_auto_spawn
    setup_github_integration
    setup_tmux_monitoring
    
    # Run in background and monitor
    {
        execute_sparc_pipeline
        generate_final_report
    } &
    
    local workflow_pid=$!
    
    # Monitor progress
    monitor_progress
    
    # Wait for workflow completion
    wait $workflow_pid
    
    log "Synapse automation workflow completed successfully!"
}

# Command line options
case "${1:-run}" in
    "run")
        main
        ;;
    "monitor")
        tmux attach-session -t "$TMUX_SESSION" 2>/dev/null || {
            warn "No active tmux session found"
            "$SYNAPSE_ROOT/scripts/monitor-progress.sh"
        }
        ;;
    "status")
        npx claude-flow@alpha memory list synapse/progress
        ;;
    "cleanup")
        cleanup
        ;;
    "help")
        echo "Usage: $0 [run|monitor|status|cleanup|help]"
        echo "  run     - Start automated workflow (default)"
        echo "  monitor - Attach to monitoring session"
        echo "  status  - Show current progress"
        echo "  cleanup - Clean up automation session"
        echo "  help    - Show this help"
        ;;
    *)
        error "Unknown command: $1. Use 'help' for usage."
        ;;
esac