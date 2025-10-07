#!/bin/bash

# Synapse PM Initialization Script
# Sets up the autonomous project management hive-mind

echo "🚀 Initializing Synapse Autonomous PM System..."

# Color codes for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Initialize Claude-Flow
echo -e "${BLUE}Step 1: Initializing Claude-Flow...${NC}"
npx claude-flow@alpha init --mode autonomous --config ../config/synapse-pm.yaml

# Step 2: Setup Memory Persistence
echo -e "${BLUE}Step 2: Setting up persistent memory...${NC}"
npx claude-flow@alpha memory init \
  --namespace "synapse-pm" \
  --persistent true \
  --ttl 0

# Create memory namespaces
npx claude-flow@alpha memory store \
  --namespace "synapse/vision" \
  --key "project-goal" \
  --value "Unified knowledge management system with Cortex processing and NeuroGarden interface"

npx claude-flow@alpha memory store \
  --namespace "synapse/decisions" \
  --key "architecture" \
  --value "Microservices with event-driven communication"

npx claude-flow@alpha memory store \
  --namespace "synapse/preferences" \
  --key "testing" \
  --value "TDD with minimum 90% coverage"

# Step 3: Initialize Swarm Topology
echo -e "${BLUE}Step 3: Initializing swarm topology...${NC}"
npx claude-flow@alpha swarm init \
  --topology hierarchical \
  --max-agents 10 \
  --strategy adaptive

# Step 4: Setup Hooks for Automation
echo -e "${BLUE}Step 4: Configuring automation hooks...${NC}"
npx claude-flow@alpha hooks enable --all
npx claude-flow@alpha hooks configure \
  --pre-task "auto-assign-agents" \
  --post-task "update-memory" \
  --on-error "spawn-debug-swarm"

# Step 5: Create PM Agent
echo -e "${BLUE}Step 5: Spawning PM agent...${NC}"
npx claude-flow@alpha agent spawn \
  --type coordinator \
  --name "SynapsePM" \
  --capabilities "project-management,decision-making,swarm-spawning" \
  --autonomous true

# Step 6: Initialize Project Analysis
echo -e "${BLUE}Step 6: Starting initial project analysis...${NC}"
npx claude-flow@alpha task orchestrate \
  --task "Analyze existing Synapse codebase and create unified vision" \
  --strategy adaptive \
  --priority critical \
  --auto-spawn true

# Step 7: Setup Monitoring
echo -e "${BLUE}Step 7: Setting up monitoring dashboard...${NC}"
npx claude-flow@alpha monitor start \
  --interval 60 \
  --dashboard true

# Step 8: Enable Learning
echo -e "${BLUE}Step 8: Enabling neural learning...${NC}"
npx claude-flow@alpha neural init \
  --pattern-recognition true \
  --auto-train true

echo -e "${GREEN}✅ PM System Initialized Successfully!${NC}"
echo ""
echo -e "${YELLOW}The PM is now autonomous. It will:${NC}"
echo "  • Analyze your project"
echo "  • Create a unified vision"
echo "  • Spawn swarms as needed"
echo "  • Report at checkpoints"
echo ""
echo -e "${YELLOW}Your commands:${NC}"
echo "  npx claude-flow pm status     - Check current status"
echo "  npx claude-flow pm approve    - Approve checkpoints"
echo "  npx claude-flow pm feedback   - Provide feedback"
echo "  npx claude-flow pm pause      - Pause operations"
echo ""
echo -e "${GREEN}First checkpoint will occur after analysis phase.${NC}"