#!/bin/bash

# Synapse Implementation Monitor
# Real-time monitoring of the implementation swarm

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         🧠 SYNAPSE IMPLEMENTATION MONITOR 🧠                 ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Create or attach to tmux session
if tmux has-session -t synapse-impl 2>/dev/null; then
    echo -e "${YELLOW}Attaching to existing session...${NC}"
else
    echo -e "${GREEN}Creating new monitoring session...${NC}"
    
    # Create session with swarm status
    tmux new-session -d -s synapse-impl -n "Swarm"
    tmux send-keys -t synapse-impl:0 "watch -n 5 'npx claude-flow@alpha hive-mind status | head -50'" C-m
    
    # Memory monitor window
    tmux new-window -t synapse-impl:1 -n "Memory"
    tmux send-keys -t synapse-impl:1 "watch -n 10 'npx claude-flow@alpha memory query implementation --namespace synapse'" C-m
    
    # Cortex development window
    tmux new-window -t synapse-impl:2 -n "Cortex"
    tmux send-keys -t synapse-impl:2 "cd src/cortex && ls -la" C-m
    
    # NeuroGarden development window
    tmux new-window -t synapse-impl:3 -n "NeuroGarden"
    tmux send-keys -t synapse-impl:3 "cd src/neurogarden && ls -la" C-m
    
    # Logs window
    tmux new-window -t synapse-impl:4 -n "Logs"
    tmux send-keys -t synapse-impl:4 "tail -f /tmp/claude-flow*.log 2>/dev/null || echo 'Waiting for logs...'" C-m
fi

echo ""
echo -e "${GREEN}✅ Monitoring session ready${NC}"
echo ""
echo -e "${YELLOW}📊 Attach to monitor:${NC}"
echo -e "   ${BLUE}tmux attach-session -t synapse-impl${NC}"
echo ""
echo -e "${YELLOW}📋 Windows available:${NC}"
echo -e "   0: Swarm Status"
echo -e "   1: Memory Monitor"
echo -e "   2: Cortex Development"
echo -e "   3: NeuroGarden Development"
echo -e "   4: Logs"
echo ""
echo -e "${YELLOW}💡 Navigation:${NC}"
echo -e "   Ctrl+B, [0-4] - Switch windows"
echo -e "   Ctrl+B, D - Detach session"
echo ""

# Attach to session
tmux attach-session -t synapse-impl