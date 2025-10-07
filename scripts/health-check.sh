#!/bin/bash
# Enhanced Health Check with Session Health Monitoring
# Extends claude-health-check.sh with session-specific metrics

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Directories
CLAUDE_DIR="${HOME}/.claude"
PROJECT_DIR="${PWD}"
SESSIONS_DIR="${PROJECT_DIR}/.sessions"
HISTORY_FILE="${CLAUDE_DIR}/history.jsonl"

# Thresholds
MAX_RETRY_RATE=10  # 10% max retry rate
CONTEXT_WARNING_THRESHOLD=128000  # 80% of 160k tokens
SESSION_STALE_DAYS=7
RETRY_WINDOW_SECONDS=5

# Counters
TOTAL=0
PASSED=0
FAILED=0
WARNINGS=0

# Flags
SESSION_ONLY=false
VERBOSE=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --session-only)
            SESSION_ONLY=true
            shift
            ;;
        --verbose|-v)
            VERBOSE=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --session-only    Check only session health metrics"
            echo "  --verbose, -v     Show detailed information"
            echo "  --help, -h        Show this help message"
            echo ""
            echo "Exit codes:"
            echo "  0 - All checks passed"
            echo "  1 - Warnings detected"
            echo "  2 - Critical failures detected"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Check function
check() {
    TOTAL=$((TOTAL + 1))
    if eval "$2" > /dev/null 2>&1; then
        PASSED=$((PASSED + 1))
        echo -e "${GREEN}✓${NC} $1"
        return 0
    else
        FAILED=$((FAILED + 1))
        echo -e "${RED}✗${NC} $1"
        return 1
    fi
}

# Warning function
warn() {
    WARNINGS=$((WARNINGS + 1))
    echo -e "${YELLOW}⚠${NC} $1"
}

# Info function
info() {
    if [ "$VERBOSE" = true ]; then
        echo -e "${BLUE}ℹ${NC} $1"
    fi
}

# Calculate retry rate from history
calculate_retry_rate() {
    if [ ! -f "$HISTORY_FILE" ]; then
        echo "0"
        return
    fi

    # Get last 100 commands from history
    local commands=$(tail -100 "$HISTORY_FILE" 2>/dev/null | \
        jq -r 'select(.type == "command") | .timestamp + "|" + .command' 2>/dev/null)

    if [ -z "$commands" ]; then
        echo "0"
        return
    fi

    local total_commands=0
    local retry_count=0
    local prev_timestamp=""
    local prev_command=""

    while IFS='|' read -r timestamp command; do
        total_commands=$((total_commands + 1))

        if [ -n "$prev_command" ] && [ "$prev_command" = "$command" ]; then
            # Calculate time difference
            local time_diff=$((timestamp - prev_timestamp))
            if [ $time_diff -le $RETRY_WINDOW_SECONDS ]; then
                retry_count=$((retry_count + 1))
            fi
        fi

        prev_timestamp=$timestamp
        prev_command=$command
    done <<< "$commands"

    if [ $total_commands -eq 0 ]; then
        echo "0"
    else
        echo $(( (retry_count * 100) / total_commands ))
    fi
}

# Estimate context size from history
estimate_context_size() {
    if [ ! -f "$HISTORY_FILE" ]; then
        echo "0"
        return
    fi

    # Estimate tokens: ~4 chars per token average
    local history_size=$(wc -c < "$HISTORY_FILE" 2>/dev/null || echo "0")
    local estimated_tokens=$((history_size / 4))

    echo "$estimated_tokens"
}

# Check session staleness
check_session_staleness() {
    if [ ! -d "$SESSIONS_DIR" ]; then
        echo "0"
        return
    fi

    local stale_count=0
    local current_time=$(date +%s)
    local stale_threshold=$((SESSION_STALE_DAYS * 86400))

    for session_file in "$SESSIONS_DIR"/*; do
        if [ -f "$session_file" ]; then
            local file_time=$(stat -c %Y "$session_file" 2>/dev/null || echo "0")
            local age=$((current_time - file_time))

            if [ $age -gt $stale_threshold ]; then
                stale_count=$((stale_count + 1))
            fi
        fi
    done

    echo "$stale_count"
}

# Count active sessions
count_active_sessions() {
    if [ ! -d "$SESSIONS_DIR" ]; then
        echo "0"
        return
    fi

    find "$SESSIONS_DIR" -type f 2>/dev/null | wc -l
}

# Check session health
check_session_health() {
    echo -e "\n${BLUE}Session Health Monitoring${NC}"
    echo "======================================"

    # Command retry rate
    local retry_rate=$(calculate_retry_rate)
    echo -n "Command Retry Rate: "
    if [ "$retry_rate" -le "$MAX_RETRY_RATE" ]; then
        echo -e "${GREEN}${retry_rate}%${NC} (threshold: ${MAX_RETRY_RATE}%)"
    else
        echo -e "${RED}${retry_rate}%${NC} (threshold: ${MAX_RETRY_RATE}%)"
        warn "High retry rate detected. This may indicate workflow issues."
        info "Check for duplicate commands in recent history"
    fi

    # Context size estimation
    local context_size=$(estimate_context_size)
    local context_percent=$((context_size * 100 / 160000))
    echo -n "Estimated Context Usage: "
    if [ "$context_size" -lt "$CONTEXT_WARNING_THRESHOLD" ]; then
        echo -e "${GREEN}${context_size} tokens (${context_percent}%)${NC}"
    else
        echo -e "${YELLOW}${context_size} tokens (${context_percent}%)${NC}"
        warn "Approaching context limit. Consider using /clear command."
        info "Current usage: ${context_size} / 160000 tokens"
    fi

    # Active sessions
    local active_sessions=$(count_active_sessions)
    echo -e "Active Sessions: ${BLUE}${active_sessions}${NC}"
    if [ "$active_sessions" -eq 0 ]; then
        mkdir -p "$SESSIONS_DIR"
        info "Created sessions directory at $SESSIONS_DIR"
    fi

    # Stale sessions
    local stale_sessions=$(check_session_staleness)
    echo -n "Stale Sessions (>${SESSION_STALE_DAYS} days): "
    if [ "$stale_sessions" -eq 0 ]; then
        echo -e "${GREEN}${stale_sessions}${NC}"
    else
        echo -e "${YELLOW}${stale_sessions}${NC}"
        warn "Found ${stale_sessions} stale session(s). Consider cleanup."
        info "Remove stale sessions: rm ${SESSIONS_DIR}/* (after reviewing)"
    fi

    # History file health
    if [ -f "$HISTORY_FILE" ]; then
        local history_lines=$(wc -l < "$HISTORY_FILE")
        echo -e "History Entries: ${BLUE}${history_lines}${NC}"

        # Check for recent activity
        local recent_entries=$(tail -10 "$HISTORY_FILE" 2>/dev/null | wc -l)
        if [ "$recent_entries" -gt 0 ]; then
            check "Recent session activity" "[ $recent_entries -gt 0 ]"
        else
            warn "No recent session activity detected"
        fi
    else
        warn "History file not found at $HISTORY_FILE"
    fi

    # Session state integrity
    if [ -d "$SESSIONS_DIR" ]; then
        check "Sessions directory exists" "[ -d '$SESSIONS_DIR' ]"
        check "Sessions directory writable" "[ -w '$SESSIONS_DIR' ]"
    else
        warn "Sessions directory not found. Creating..."
        mkdir -p "$SESSIONS_DIR"
        check "Sessions directory created" "[ -d '$SESSIONS_DIR' ]"
    fi
}

# Check basic system health
check_system_health() {
    echo -e "\n${BLUE}System Health${NC}"
    echo "======================================"

    # Configuration files
    check "Claude config.json" "[ -f '$CLAUDE_DIR/config.json' ]"
    check "Claude settings.json" "[ -f '$CLAUDE_DIR/settings.json' ]"

    # Hooks
    if [ -d "$CLAUDE_DIR/hooks" ]; then
        check "Hooks directory" "[ -d '$CLAUDE_DIR/hooks' ]"

        # Check for common hooks
        if [ -f "$CLAUDE_DIR/hooks/slack-notify.sh" ]; then
            check "slack-notify.sh executable" "[ -x '$CLAUDE_DIR/hooks/slack-notify.sh' ]"
        fi
    fi

    # Environment file
    if [ -f "$PROJECT_DIR/.env" ]; then
        check ".env file exists" "[ -f '$PROJECT_DIR/.env' ]"
        check ".env permissions (600)" "[ $(stat -c %a '$PROJECT_DIR/.env' 2>/dev/null) = '600' ]"
    else
        info "No .env file found (optional)"
    fi

    # Disk space
    local disk_free=$(df -BG "$PROJECT_DIR" | awk 'NR==2 {print $4}' | sed 's/G//')
    echo -n "Disk Space: "
    if [ "$disk_free" -gt 1 ]; then
        echo -e "${GREEN}${disk_free}GB free${NC}"
    else
        echo -e "${RED}${disk_free}GB free${NC}"
        warn "Low disk space. Consider cleanup."
    fi

    # Memory
    if command -v free >/dev/null 2>&1; then
        local mem_available=$(free -g | awk 'NR==2 {print $7}')
        echo -n "Available Memory: "
        if [ "$mem_available" -gt 2 ]; then
            echo -e "${GREEN}${mem_available}GB${NC}"
        else
            echo -e "${YELLOW}${mem_available}GB${NC}"
            info "Low memory may affect performance"
        fi
    fi
}

# Main execution
main() {
    echo -e "${BLUE}╔════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║   Enhanced Health Check v1.0          ║${NC}"
    echo -e "${BLUE}║   Session Health Monitoring            ║${NC}"
    echo -e "${BLUE}╚════════════════════════════════════════╝${NC}"

    if [ "$SESSION_ONLY" = true ]; then
        check_session_health
    else
        check_system_health
        check_session_health
    fi

    # Summary
    echo -e "\n${BLUE}Summary${NC}"
    echo "======================================"

    local total_checks=$((PASSED + FAILED))
    local success_rate=0
    if [ $total_checks -gt 0 ]; then
        success_rate=$(( (PASSED * 100) / total_checks ))
    fi

    echo -e "Checks Passed: ${GREEN}${PASSED}${NC}"
    echo -e "Checks Failed: ${RED}${FAILED}${NC}"
    echo -e "Warnings: ${YELLOW}${WARNINGS}${NC}"
    echo -e "Success Rate: ${BLUE}${success_rate}%${NC}"

    # Health score calculation
    local health_score=$success_rate
    if [ $WARNINGS -gt 0 ]; then
        health_score=$((health_score - (WARNINGS * 5)))
        [ $health_score -lt 0 ] && health_score=0
    fi

    echo ""
    echo -n "Overall Health Score: "
    if [ $health_score -ge 80 ]; then
        echo -e "${GREEN}${health_score}/100${NC} ✓"
    elif [ $health_score -ge 60 ]; then
        echo -e "${YELLOW}${health_score}/100${NC} ⚠"
    else
        echo -e "${RED}${health_score}/100${NC} ✗"
    fi

    # Exit code logic
    if [ $FAILED -gt 0 ]; then
        exit 2
    elif [ $WARNINGS -gt 0 ]; then
        exit 1
    else
        exit 0
    fi
}

# Run main function
main
