#!/bin/bash

# Test script for parallel worktree coordination

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}Testing Parallel Worktree Coordination${NC}"
echo -e "${BLUE}══════════════════════════════════════${NC}"

# Test 1: Shared Memory Access
echo -e "\n${YELLOW}Test 1: Shared Memory Access${NC}"
node scripts/shared-memory-claude.js store "test/coordination" '{"test": "data"}'
RESULT=$(node scripts/shared-memory-claude.js retrieve "test/coordination")
if [[ "$RESULT" == *"test"* ]]; then
    echo -e "${GREEN}✅ Shared memory working${NC}"
else
    echo -e "${RED}❌ Shared memory failed${NC}"
fi

# Test 2: Cross-Worktree Messaging
echo -e "\n${YELLOW}Test 2: Cross-Worktree Messaging${NC}"
node scripts/shared-memory-claude.js message "ui-development" "Test" "Message from main"
echo -e "${GREEN}✅ Message sent successfully${NC}"

# Test 3: Task Status Updates
echo -e "\n${YELLOW}Test 3: Task Status Updates${NC}"
./scripts/coordinate-sessions.sh task global-3 in-progress
echo -e "${GREEN}✅ Task status updated${NC}"

# Test 4: Progress Tracking
echo -e "\n${YELLOW}Test 4: Progress Tracking${NC}"
./scripts/coordinate-sessions.sh progress "Test progress entry"
tail -1 .shared-memory/context/progress.md
echo -e "${GREEN}✅ Progress tracked${NC}"

# Test 5: Session Synchronization
echo -e "\n${YELLOW}Test 5: Session Synchronization${NC}"
./scripts/coordinate-sessions.sh sync
echo -e "${GREEN}✅ Sessions synchronized${NC}"

# Test 6: Worktree Detection
echo -e "\n${YELLOW}Test 6: Worktree Detection${NC}"
WORKTREES=$(git worktree list | wc -l)
echo "Found $WORKTREES worktrees"
if [ "$WORKTREES" -eq "4" ]; then
    echo -e "${GREEN}✅ All worktrees detected${NC}"
else
    echo -e "${RED}❌ Expected 4 worktrees, found $WORKTREES${NC}"
fi

# Test 7: Check CLAUDE.md in each worktree
echo -e "\n${YELLOW}Test 7: Agent Instructions in Worktrees${NC}"
for worktree in readest-integration ui-development backend-optimization; do
    if [ -f "worktrees/$worktree/CLAUDE.md" ]; then
        echo -e "${GREEN}✅ $worktree has CLAUDE.md${NC}"
    else
        echo -e "${RED}❌ $worktree missing CLAUDE.md${NC}"
    fi
done

# Test 8: Claude-Flow Memory Integration
echo -e "\n${YELLOW}Test 8: Claude-Flow Memory${NC}"
if npx claude-flow@alpha memory list synapse/ 2>/dev/null | grep -q "synapse/"; then
    echo -e "${GREEN}✅ Claude-Flow memory accessible${NC}"
else
    echo -e "${YELLOW}⚠️  Claude-Flow memory not configured (optional)${NC}"
fi

echo -e "\n${BLUE}══════════════════════════════════════${NC}"
echo -e "${GREEN}Coordination system ready for parallel sessions!${NC}"
echo -e "\nNext steps:"
echo -e "1. Open 3 new terminals"
echo -e "2. Navigate to each worktree"
echo -e "3. Start Claude Code in each"
echo -e "4. Use coordination commands to sync"
echo -e "\nRefer to SETUP_PARALLEL_SESSIONS.md for detailed instructions"