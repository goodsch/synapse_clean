#!/bin/bash

# PM-Swarm Tmux Session Manager
# Launches swarms in named tmux sessions for full visibility

echo "🧠 Synapse PM-Swarm Tmux Launcher"
echo "================================="

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Function to create tmux session with swarm
create_swarm_session() {
    local session_name=$1
    local swarm_command=$2
    local description=$3
    
    echo -e "\n${CYAN}Creating session: ${session_name}${NC}"
    echo -e "${YELLOW}${description}${NC}"
    
    # Create tmux session and run command
    tmux new-session -d -s "$session_name" "$swarm_command"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Session '${session_name}' created${NC}"
    else
        echo -e "${RED}✗ Failed to create session '${session_name}'${NC}"
    fi
}

# Check if tmux is installed
if ! command -v tmux &> /dev/null; then
    echo "tmux is not installed. Installing..."
    sudo apt-get update && sudo apt-get install -y tmux
fi

# Kill any existing sessions (optional)
echo -e "\n${BLUE}Cleaning up old sessions...${NC}"
tmux kill-session -t pm-main 2>/dev/null
tmux kill-session -t analysis-v1 2>/dev/null
tmux kill-session -t analysis-v2 2>/dev/null
tmux kill-session -t analysis-integrations 2>/dev/null
tmux kill-session -t architecture 2>/dev/null
tmux kill-session -t cortex-dev 2>/dev/null
tmux kill-session -t neurogarden-dev 2>/dev/null

# Create main PM session
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Starting PM-Swarm in Tmux Sessions...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# 1. Main PM Coordinator Session
create_swarm_session "pm-main" \
    "claude --profile claude-code < /home/chris/dev/projects/claude/synapse/PM-SWARM-LAUNCH.md" \
    "Main PM Coordinator - Manages all swarms"

# 2. Legacy Analysis Sessions (one for each reference)
create_swarm_session "analysis-v1" \
    "npx claude-flow@alpha hive-mind spawn 'Analyze ./reference/second-brain Python architecture' --agents 3 --claude" \
    "Analyzing second-brain v1 (Python/FastAPI)"

create_swarm_session "analysis-v2" \
    "npx claude-flow@alpha hive-mind spawn 'Analyze ./reference/second-brain-2.0 improvements' --agents 3 --claude" \
    "Analyzing second-brain v2 (Claude-Flow)"

create_swarm_session "analysis-integrations" \
    "npx claude-flow@alpha hive-mind spawn 'Extract patterns from ./reference/integrations' --agents 2 --claude" \
    "Analyzing integration repositories"

# Display session status
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Active Tmux Sessions:${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"
tmux list-sessions 2>/dev/null || echo "No sessions active"

# Instructions
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ PM-Swarm Launched in Tmux!${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

echo -e "\n${YELLOW}📋 Session Commands:${NC}"
echo -e "  ${CYAN}View PM:${NC}              tmux attach -t pm-main"
echo -e "  ${CYAN}View Analysis v1:${NC}     tmux attach -t analysis-v1"
echo -e "  ${CYAN}View Analysis v2:${NC}     tmux attach -t analysis-v2"
echo -e "  ${CYAN}View Integrations:${NC}    tmux attach -t analysis-integrations"
echo -e "  ${CYAN}List all sessions:${NC}    tmux ls"
echo -e "  ${CYAN}Switch sessions:${NC}      Ctrl+b, s (while in tmux)"
echo -e "  ${CYAN}Detach from session:${NC} Ctrl+b, d"
echo -e "  ${CYAN}Kill session:${NC}         tmux kill-session -t <name>"

echo -e "\n${YELLOW}📊 Monitoring:${NC}"
echo -e "  ${CYAN}Split view:${NC}          ./scripts/pm-tmux-monitor.sh"
echo -e "  ${CYAN}Dashboard:${NC}           npm run pm:dashboard"
echo -e "  ${CYAN}Status:${NC}              npm run pm:status"

echo -e "\n${GREEN}The PM is now managing development across multiple sessions!${NC}"