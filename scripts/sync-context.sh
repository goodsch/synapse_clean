#!/bin/bash

# Sync context between parallel Claude Code sessions
# This script should be run from any worktree to sync with shared memory

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Find the main repository root (parent of worktree)
MAIN_REPO=$(git worktree list | head -1 | awk '{print $1}')
SHARED_MEMORY="$MAIN_REPO/.shared-memory"
CURRENT_BRANCH=$(git branch --show-current)
CURRENT_DIR=$(pwd)

echo -e "${BLUE}🔄 Syncing context from shared memory...${NC}"
echo "Main repo: $MAIN_REPO"
echo "Current branch: $CURRENT_BRANCH"
echo ""

# Function to read shared context
read_context() {
    echo -e "${GREEN}📖 Reading shared context...${NC}"
    
    if [ -f "$SHARED_MEMORY/context/current.json" ]; then
        echo "Current project state:"
        jq '.' "$SHARED_MEMORY/context/current.json" 2>/dev/null || cat "$SHARED_MEMORY/context/current.json"
    fi
    
    echo ""
}

# Function to check messages
check_messages() {
    echo -e "${GREEN}📬 Checking messages...${NC}"
    
    if [ -f "$SHARED_MEMORY/communication/messages.json" ]; then
        # Get unread messages for current branch
        UNREAD=$(jq --arg branch "$CURRENT_BRANCH" '.messages[] | select(.read | index($branch) | not)' "$SHARED_MEMORY/communication/messages.json" 2>/dev/null)
        
        if [ -n "$UNREAD" ]; then
            echo -e "${YELLOW}You have unread messages:${NC}"
            echo "$UNREAD" | jq '.'
        else
            echo "No new messages"
        fi
    fi
    
    echo ""
}

# Function to check global todos
check_todos() {
    echo -e "${GREEN}📋 Checking todos...${NC}"
    
    if [ -f "$SHARED_MEMORY/todos/global.json" ]; then
        # Get todos for current worktree
        WORKTREE_NAME=$(basename "$CURRENT_DIR")
        MY_TODOS=$(jq --arg wt "$WORKTREE_NAME" '.todos[] | select(.assignedTo == $wt)' "$SHARED_MEMORY/todos/global.json" 2>/dev/null)
        
        if [ -n "$MY_TODOS" ]; then
            echo "Your assigned todos:"
            echo "$MY_TODOS" | jq '.'
        else
            echo "No todos assigned to this worktree"
        fi
    fi
    
    echo ""
}

# Function to update progress
update_progress() {
    echo -e "${GREEN}📝 Update progress (optional)${NC}"
    echo "Enter progress update (or press Enter to skip):"
    read -r PROGRESS
    
    if [ -n "$PROGRESS" ]; then
        # Append to progress file
        echo "[$(date -Iseconds)] [$CURRENT_BRANCH] $PROGRESS" >> "$SHARED_MEMORY/context/progress.md"
        echo -e "${GREEN}✅ Progress updated${NC}"
    fi
    
    echo ""
}

# Function to send message
send_message() {
    echo -e "${GREEN}💬 Send message to other sessions (optional)${NC}"
    echo "Enter message (or press Enter to skip):"
    read -r MESSAGE
    
    if [ -n "$MESSAGE" ]; then
        # Add message to queue
        TIMESTAMP=$(date -Iseconds)
        MESSAGE_JSON=$(jq -n \
            --arg id "msg-$(date +%s)" \
            --arg from "$CURRENT_BRANCH" \
            --arg to "all" \
            --arg ts "$TIMESTAMP" \
            --arg subject "Update from $CURRENT_BRANCH" \
            --arg content "$MESSAGE" \
            '{id: $id, from: $from, to: $to, timestamp: $ts, subject: $subject, content: $content, read: []}')
        
        # Append to messages file
        jq ".messages += [$MESSAGE_JSON]" "$SHARED_MEMORY/communication/messages.json" > /tmp/messages.json && \
        mv /tmp/messages.json "$SHARED_MEMORY/communication/messages.json"
        
        echo -e "${GREEN}✅ Message sent${NC}"
    fi
    
    echo ""
}

# Main execution
main() {
    read_context
    check_messages
    check_todos
    
    # Interactive options
    echo -e "${BLUE}Would you like to:${NC}"
    echo "1. Update progress"
    echo "2. Send message"
    echo "3. Both"
    echo "4. Skip"
    echo -n "Choice (1-4): "
    read -r CHOICE
    
    case $CHOICE in
        1) update_progress ;;
        2) send_message ;;
        3) update_progress; send_message ;;
        *) echo "Skipping updates" ;;
    esac
    
    echo -e "${GREEN}✅ Context sync complete!${NC}"
}

# Run main function
main