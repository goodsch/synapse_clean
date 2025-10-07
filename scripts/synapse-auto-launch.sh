#!/bin/bash

# Synapse Autonomous Development Launcher
# One-command setup and execution of the entire development pipeline

set -e

YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          🧠 SYNAPSE AUTONOMOUS DEVELOPMENT LAUNCHER 🧠        ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Stage 1: Foundation Setup
echo -e "${YELLOW}📋 Stage 1: Foundation Setup${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "${GREEN}→ Initializing SPARC environment...${NC}"
npx claude-flow@alpha init --sparc --auto-permissions --87-tools

echo -e "${GREEN}→ Creating memory namespaces...${NC}"
npx claude-flow@alpha memory namespace create synapse/core
npx claude-flow@alpha memory namespace create synapse/cortex  
npx claude-flow@alpha memory namespace create synapse/neurogarden
npx claude-flow@alpha memory namespace create synapse/analysis
npx claude-flow@alpha memory namespace create synapse/architecture

echo -e "${GREEN}→ Storing project vision...${NC}"
npx claude-flow@alpha memory store "vision" \
  "AI-assisted second brain with Cortex ingestion engine and NeuroGarden reader interface" \
  --namespace "synapse/core"

echo -e "${GREEN}→ Initializing adaptive swarm...${NC}"
npx claude-flow@alpha swarm init --topology adaptive --max-agents 12

# Stage 2: Legacy Analysis
echo ""
echo -e "${YELLOW}📋 Stage 2: Legacy Analysis & Architecture${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "${GREEN}→ Analyzing legacy codebases...${NC}"
npx claude-flow@alpha sparc pipeline \
  "Analyze ./reference/second-brain (Python/FastAPI) and ./reference/second-brain-2.0 (Claude-Flow integration)" \
  --phases "researcher,analyst,architect,documenter" \
  --namespace "synapse/analysis" \
  --output "docs/legacy-analysis" \
  --parallel

echo -e "${GREEN}→ Designing unified architecture...${NC}"
npx claude-flow@alpha sparc run architect \
  "Design unified Synapse architecture: Cortex (ingestion with Calibre/Cognee) + NeuroGarden (UI with Readest/Logseq)" \
  --context-from "synapse/analysis" \
  --save-to "synapse/architecture" \
  --output "docs/architecture"

# Stage 3: Create monitoring dashboard
echo ""
echo -e "${YELLOW}📋 Stage 3: Monitoring Setup${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "${GREEN}→ Creating tmux monitoring dashboard...${NC}"
tmux new-session -d -s synapse-dev

# Main swarm monitor
tmux send-keys -t synapse-dev:0 "npx claude-flow@alpha swarm monitor --live" C-m

# SPARC status window
tmux split-window -h -t synapse-dev:0
tmux send-keys -t synapse-dev:0.1 "npx claude-flow@alpha sparc status --watch" C-m

# Memory monitor
tmux split-window -v -t synapse-dev:0.1
tmux send-keys -t synapse-dev:0.2 "watch -n 5 'npx claude-flow@alpha memory usage --namespace synapse --action list'" C-m

# Development logs window
tmux new-window -t synapse-dev:1 -n "Development"
tmux send-keys -t synapse-dev:1 "tail -f logs/synapse-dev.log 2>/dev/null || echo 'Waiting for logs...'" C-m

# Performance metrics window
tmux new-window -t synapse-dev:2 -n "Metrics"
tmux send-keys -t synapse-dev:2 "npx claude-flow@alpha performance report --format detailed" C-m

# Stage 4: Launch autonomous development
echo ""
echo -e "${YELLOW}📋 Stage 4: Autonomous Development Launch${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "${GREEN}→ Launching Cortex development swarm...${NC}"
npx claude-flow@alpha hive-mind spawn \
  "Build Cortex: Ingestion engine with Calibre/Karakee integration, 15-layer taxonomy, Cognee neural processing, YouTube/podcast transcription, EPUB generation" \
  --agents 6 \
  --queen-type adaptive \
  --worker-types "backend-dev,ml-developer,data-engineer,api-docs,tester,reviewer" \
  --namespace "synapse/cortex" \
  --auto-spawn \
  --github-integration &

CORTEX_PID=$!

echo -e "${GREEN}→ Launching NeuroGarden development swarm...${NC}"
npx claude-flow@alpha hive-mind spawn \
  "Build NeuroGarden: Reader/explorer interface with Readest base, Logseq integration, knowledge graph, annotations, handwriting, AI assistant" \
  --agents 6 \
  --queen-type adaptive \
  --worker-types "frontend-dev,ui-ux-analyzer,mobile-dev,api-docs,tester,reviewer" \
  --namespace "synapse/neurogarden" \
  --auto-spawn \
  --github-integration &

NEUROGARDEN_PID=$!

# Stage 5: Integration coordinator
echo ""
echo -e "${YELLOW}📋 Stage 5: Integration Coordinator${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo -e "${GREEN}→ Launching integration coordinator...${NC}"
npx claude-flow@alpha sparc run orchestrator \
  "Coordinate integration between Cortex and NeuroGarden, manage API contracts, ensure compatibility" \
  --namespace "synapse/integration" \
  --watch-namespaces "synapse/cortex,synapse/neurogarden" \
  --auto-coordinate &

INTEGRATION_PID=$!

# Display status
echo ""
echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║               🚀 SYNAPSE DEVELOPMENT ACTIVE 🚀               ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${GREEN}✅ Foundation initialized${NC}"
echo -e "${GREEN}✅ Legacy analysis running${NC}"
echo -e "${GREEN}✅ Cortex swarm active (PID: $CORTEX_PID)${NC}"
echo -e "${GREEN}✅ NeuroGarden swarm active (PID: $NEUROGARDEN_PID)${NC}"
echo -e "${GREEN}✅ Integration coordinator active (PID: $INTEGRATION_PID)${NC}"
echo -e "${GREEN}✅ Monitoring dashboard created${NC}"
echo ""
echo -e "${YELLOW}📊 Monitor progress:${NC}"
echo -e "   ${BLUE}tmux attach-session -t synapse-dev${NC}"
echo ""
echo -e "${YELLOW}📈 Check status:${NC}"
echo -e "   ${BLUE}npx claude-flow@alpha swarm status${NC}"
echo -e "   ${BLUE}npx claude-flow@alpha sparc status${NC}"
echo ""
echo -e "${YELLOW}💾 View memory:${NC}"
echo -e "   ${BLUE}npx claude-flow@alpha memory usage --namespace synapse --action list${NC}"
echo ""
echo -e "${YELLOW}🛑 Emergency stop:${NC}"
echo -e "   ${BLUE}npx claude-flow@alpha swarm destroy --force${NC}"
echo ""
echo -e "${GREEN}The swarms are now working autonomously on Synapse development.${NC}"
echo -e "${GREEN}Check the tmux dashboard for real-time progress.${NC}"