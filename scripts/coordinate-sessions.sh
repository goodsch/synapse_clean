#!/bin/bash

# Session Coordination Script for Parallel Claude Code Development
# This script helps coordinate work across multiple worktree sessions

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
PURPLE='\033[0;35m'
NC='\033[0m'

# Get main repo path
MAIN_REPO=$(git worktree list | head -1 | awk '{print $1}')
SHARED_MEMORY="$MAIN_REPO/.shared-memory"

# Function to display session status
show_status() {
    echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}          Synapse Parallel Development Status          ${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
    echo ""
    
    # Show worktrees
    echo -e "${GREEN}📁 Active Worktrees:${NC}"
    git worktree list | while read -r line; do
        path=$(echo "$line" | awk '{print $1}')
        branch=$(echo "$line" | awk '{print $3}' | tr -d '[]')
        if [[ "$path" == "$MAIN_REPO" ]]; then
            echo -e "  ${PURPLE}►${NC} Main: $path ${YELLOW}[$branch]${NC}"
        else
            worktree_name=$(basename "$path")
            echo -e "  ${PURPLE}►${NC} $worktree_name: ${YELLOW}[$branch]${NC}"
        fi
    done
    echo ""
    
    # Show todos
    echo -e "${GREEN}📋 Task Assignments:${NC}"
    if [ -f "$SHARED_MEMORY/todos/global.json" ]; then
        jq -r '.todos[] | "  • [\(.status)] \(.task) → \(.assignedTo)"' "$SHARED_MEMORY/todos/global.json"
    fi
    echo ""
    
    # Show recent progress
    echo -e "${GREEN}📊 Recent Progress:${NC}"
    if [ -f "$SHARED_MEMORY/context/progress.md" ]; then
        tail -5 "$SHARED_MEMORY/context/progress.md" | sed 's/^/  /'
    else
        echo "  No progress updates yet"
    fi
    echo ""
}

# Function to broadcast message
broadcast_message() {
    local subject="$1"
    local message="$2"
    
    echo -e "${YELLOW}Broadcasting message to all sessions...${NC}"
    node "$MAIN_REPO/scripts/shared-memory-claude.js" message all "$subject" "$message"
    echo -e "${GREEN}✅ Message sent${NC}"
}

# Function to update task status
update_task() {
    local task_id="$1"
    local status="$2"
    
    echo -e "${YELLOW}Updating task $task_id to $status...${NC}"
    # Update the JSON file
    jq --arg id "$task_id" --arg status "$status" \
        '.todos = [.todos[] | if .id == $id then .status = $status else . end]' \
        "$SHARED_MEMORY/todos/global.json" > /tmp/todos.json && \
    mv /tmp/todos.json "$SHARED_MEMORY/todos/global.json"
    echo -e "${GREEN}✅ Task updated${NC}"
}

# Function to add progress entry
add_progress() {
    local branch="$1"
    local message="$2"
    
    echo "[$(date -Iseconds)] [$branch] $message" >> "$SHARED_MEMORY/context/progress.md"
    echo -e "${GREEN}✅ Progress recorded${NC}"
}

# Function to sync all sessions
sync_all() {
    echo -e "${YELLOW}Syncing all sessions...${NC}"
    
    # Update timestamp in current.json
    jq '.lastUpdated = now | todate' "$SHARED_MEMORY/context/current.json" > /tmp/current.json && \
    mv /tmp/current.json "$SHARED_MEMORY/context/current.json"
    
    # Sync with Claude-Flow memory
    node "$MAIN_REPO/scripts/shared-memory-claude.js" sync
    
    echo -e "${GREEN}✅ All sessions synced${NC}"
}

# Function to show session instructions
show_instructions() {
    local worktree="$1"
    
    case "$worktree" in
        readest)
            echo -e "${PURPLE}Readest Integration Session:${NC}"
            echo "  cd $MAIN_REPO/worktrees/readest-integration"
            echo "  export CLAUDE_SESSION_ID='readest-$(date +%Y%m%d)'"
            echo "  node ../../scripts/shared-memory-claude.js init"
            echo ""
            echo "  ${YELLOW}Focus: Enhance Readest with neural overlays${NC}"
            ;;
        ui)
            echo -e "${PURPLE}UI Development Session:${NC}"
            echo "  cd $MAIN_REPO/worktrees/ui-development"
            echo "  export CLAUDE_SESSION_ID='ui-$(date +%Y%m%d)'"
            echo "  node ../../scripts/shared-memory-claude.js init"
            echo ""
            echo "  ${YELLOW}Focus: Build visualization components${NC}"
            ;;
        backend)
            echo -e "${PURPLE}Backend Optimization Session:${NC}"
            echo "  cd $MAIN_REPO/worktrees/backend-optimization"
            echo "  export CLAUDE_SESSION_ID='backend-$(date +%Y%m%d)'"
            echo "  node ../../scripts/shared-memory-claude.js init"
            echo ""
            echo "  ${YELLOW}Focus: Optimize performance and APIs${NC}"
            ;;
        main)
            echo -e "${PURPLE}Main Development Session:${NC}"
            echo "  cd $MAIN_REPO"
            echo "  export CLAUDE_SESSION_ID='main-$(date +%Y%m%d)'"
            echo "  node scripts/shared-memory-claude.js init"
            echo ""
            echo "  ${YELLOW}Focus: Core features and integration${NC}"
            ;;
        all)
            show_instructions main
            show_instructions readest
            show_instructions ui
            show_instructions backend
            ;;
    esac
}

# Function to check messages
check_messages() {
    echo -e "${GREEN}📬 Checking for messages...${NC}"
    node "$MAIN_REPO/scripts/shared-memory-claude.js" messages
}

# Main menu
main() {
    if [ $# -eq 0 ]; then
        show_status
        echo -e "${BLUE}Commands:${NC}"
        echo "  status              - Show current status"
        echo "  message <subj> <msg> - Broadcast message"
        echo "  task <id> <status>  - Update task status"
        echo "  progress <msg>      - Add progress entry"
        echo "  sync                - Sync all sessions"
        echo "  setup <session>     - Show setup instructions"
        echo "  messages            - Check messages"
        echo "  monitor             - Live monitoring mode"
        echo ""
        echo "Sessions: main, readest, ui, backend, all"
        exit 0
    fi
    
    case "$1" in
        status)
            show_status
            ;;
        message)
            if [ $# -lt 3 ]; then
                echo "Usage: coordinate-sessions message <subject> <message>"
                exit 1
            fi
            broadcast_message "$2" "$3"
            ;;
        task)
            if [ $# -lt 3 ]; then
                echo "Usage: coordinate-sessions task <id> <status>"
                exit 1
            fi
            update_task "$2" "$3"
            ;;
        progress)
            if [ $# -lt 2 ]; then
                echo "Usage: coordinate-sessions progress <message>"
                exit 1
            fi
            branch=$(git branch --show-current)
            add_progress "$branch" "$2"
            ;;
        sync)
            sync_all
            ;;
        setup)
            show_instructions "${2:-all}"
            ;;
        messages)
            check_messages
            ;;
        monitor)
            echo -e "${YELLOW}Starting live monitor (Ctrl+C to exit)...${NC}"
            watch -n 2 "$0 status"
            ;;
        *)
            echo "Unknown command: $1"
            echo "Run without arguments to see help"
            exit 1
            ;;
    esac
}

main "$@"