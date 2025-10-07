#!/bin/bash

# Demo script to show parallel session setup
# This demonstrates what you would do manually in separate terminals

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
PURPLE='\033[0;35m'
NC='\033[0m'

echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}     Synapse Parallel Development Demo Setup          ${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"

echo -e "\n${YELLOW}📋 Current Task Assignments:${NC}"
echo -e "  ${PURPLE}►${NC} Readest Integration: Neural overlay components"
echo -e "  ${PURPLE}►${NC} UI Development: Visualization components"
echo -e "  ${PURPLE}►${NC} Backend Optimization: Performance improvements"

echo -e "\n${GREEN}To start parallel sessions, open 3 terminals:${NC}"

echo -e "\n${BLUE}Terminal 1 - Readest Integration:${NC}"
echo "cd $(pwd)/worktrees/readest-integration"
echo "export CLAUDE_SESSION_ID='readest-$(date +%Y%m%d)'"
echo "# Start Claude Code here"
echo "# Initial prompt: \"Read CLAUDE.md, check shared memory, work on neural overlays\""

echo -e "\n${BLUE}Terminal 2 - UI Development:${NC}"
echo "cd $(pwd)/worktrees/ui-development"
echo "export CLAUDE_SESSION_ID='ui-$(date +%Y%m%d)'"
echo "# Start Claude Code here"
echo "# Initial prompt: \"Read CLAUDE.md, check shared memory, build visualization components\""

echo -e "\n${BLUE}Terminal 3 - Backend Optimization:${NC}"
echo "cd $(pwd)/worktrees/backend-optimization"
echo "export CLAUDE_SESSION_ID='backend-$(date +%Y%m%d)'"
echo "# Start Claude Code here"
echo "# Initial prompt: \"Read CLAUDE.md, check shared memory, optimize performance\""

echo -e "\n${BLUE}Terminal 4 - Coordination Monitor:${NC}"
echo "cd $(pwd)"
echo "./scripts/coordinate-sessions.sh monitor"

echo -e "\n${YELLOW}Simulating initial coordination messages...${NC}"

# Simulate initial coordination
node scripts/shared-memory-claude.js message all "System" "Parallel development sessions starting"
echo -e "${GREEN}✅ Broadcast system startup message${NC}"

# Update session status
node scripts/shared-memory-claude.js store "sessions/active" '{"readest": true, "ui": true, "backend": true, "main": true}'
echo -e "${GREEN}✅ Updated active session status${NC}"

# Add initial progress entries
echo "[$(date -Iseconds)] [demo] Parallel session demo initialized" >> .shared-memory/context/progress.md
echo -e "${GREEN}✅ Added progress entry${NC}"

echo -e "\n${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✨ Ready for parallel development!${NC}"
echo -e "\n${YELLOW}Key Coordination Commands:${NC}"
echo "  ${PURPLE}►${NC} Send message: ./scripts/coordinate-sessions.sh message \"Subject\" \"Message\""
echo "  ${PURPLE}►${NC} Update task: ./scripts/coordinate-sessions.sh task <id> <status>"
echo "  ${PURPLE}►${NC} Add progress: ./scripts/coordinate-sessions.sh progress \"What you did\""
echo "  ${PURPLE}►${NC} Check status: ./scripts/coordinate-sessions.sh status"
echo "  ${PURPLE}►${NC} Sync all: ./scripts/coordinate-sessions.sh sync"

echo -e "\n${YELLOW}Example Workflow:${NC}"
echo "1. Readest session creates overlay component"
echo "2. Sends: coordinate-sessions.sh message ui \"Overlay API ready\" \"Props: {data, config}\""
echo "3. UI session receives message and builds visualization"
echo "4. Backend session optimizes the data pipeline"
echo "5. All progress tracked in shared memory"

echo -e "\n${GREEN}Open the terminals above to start!${NC}"