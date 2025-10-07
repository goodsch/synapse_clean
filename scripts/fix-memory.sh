#!/bin/bash

# Fix and Initialize Memory Namespaces for PM-Swarm

echo "🔧 Fixing Memory Namespace Configuration..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Initializing Memory Namespaces with Correct Syntax...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# PM namespaces
echo -e "\n${YELLOW}Creating PM namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "pm-roadmap"
npx claude-flow@alpha memory store "status" "initialized" --namespace "pm-workflows"
npx claude-flow@alpha memory store "status" "initialized" --namespace "pm-decisions"
npx claude-flow@alpha memory store "status" "initialized" --namespace "pm-risks"
npx claude-flow@alpha memory store "status" "initialized" --namespace "pm-metrics"
echo -e "${GREEN}✓ PM namespaces created${NC}"

# Cortex namespaces
echo -e "\n${YELLOW}Creating Cortex namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "cortex-architecture"
npx claude-flow@alpha memory store "status" "initialized" --namespace "cortex-pipeline"
npx claude-flow@alpha memory store "status" "initialized" --namespace "cortex-integrations"
echo -e "${GREEN}✓ Cortex namespaces created${NC}"

# NeuroGarden namespaces
echo -e "\n${YELLOW}Creating NeuroGarden namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "neurogarden-ui"
npx claude-flow@alpha memory store "status" "initialized" --namespace "neurogarden-reader"
npx claude-flow@alpha memory store "status" "initialized" --namespace "neurogarden-explorer"
npx claude-flow@alpha memory store "status" "initialized" --namespace "neurogarden-assistant"
echo -e "${GREEN}✓ NeuroGarden namespaces created${NC}"

# Design namespaces
echo -e "\n${YELLOW}Creating Design namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "design-system"
npx claude-flow@alpha memory store "status" "initialized" --namespace "design-mockups"
echo -e "${GREEN}✓ Design namespaces created${NC}"

# Docs namespaces
echo -e "\n${YELLOW}Creating Docs namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "docs-adr"
npx claude-flow@alpha memory store "status" "initialized" --namespace "docs-status"
echo -e "${GREEN}✓ Docs namespaces created${NC}"

# Legacy namespaces
echo -e "\n${YELLOW}Creating Legacy namespaces...${NC}"
npx claude-flow@alpha memory store "status" "initialized" --namespace "legacy-paths"
npx claude-flow@alpha memory store "status" "initialized" --namespace "legacy-analysis"
npx claude-flow@alpha memory store "status" "initialized" --namespace "legacy-patterns"
echo -e "${GREEN}✓ Legacy namespaces created${NC}"

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Storing Core Project Information...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Store project vision
npx claude-flow@alpha memory store "vision" "AI-assisted second brain with Cortex processing engine and NeuroGarden reader/explorer interface" --namespace "pm-roadmap"
echo -e "${GREEN}✓ Project vision stored${NC}"

# Store architecture decision
npx claude-flow@alpha memory store "architecture" "Two-module system: Cortex (ingestion/processing) + NeuroGarden (reader/explorer/notes)" --namespace "pm-decisions"
echo -e "${GREEN}✓ Architecture decision stored${NC}"

# Store reference paths
npx claude-flow@alpha memory store "second-brain-v1" "./reference/second-brain" --namespace "legacy-paths"
npx claude-flow@alpha memory store "second-brain-v2" "./reference/second-brain-2.0" --namespace "legacy-paths"
npx claude-flow@alpha memory store "integrations" "./reference/integrations" --namespace "legacy-paths"
echo -e "${GREEN}✓ Reference paths stored${NC}"

# Store PM authority matrix
AUTHORITY_MATRIX='{
  "pm_decides": ["swarm_spawning", "resource_allocation", "priority_changes", "milestone_acceptance"],
  "escalate_to_user": ["major_architecture_changes", "external_api_selection", "release_timing"],
  "auto_execute": ["bug_fixes", "test_additions", "documentation_updates", "performance_optimizations"]
}'

npx claude-flow@alpha memory store "authority-matrix" "$AUTHORITY_MATRIX" --namespace "pm-decisions"
echo -e "${GREEN}✓ Authority matrix stored${NC}"

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Verifying Memory Setup...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# List all namespaces
echo -e "\n${YELLOW}Available namespaces:${NC}"
npx claude-flow@alpha memory list

# Check a few key values
echo -e "\n${YELLOW}Verifying key values:${NC}"
npx claude-flow@alpha memory query "vision" --namespace "pm-roadmap"
npx claude-flow@alpha memory query "second-brain-v1" --namespace "legacy-paths"

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Memory Namespaces Fixed and Initialized!${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

echo -e "\n${YELLOW}Next Steps:${NC}"
echo "1. PM-Swarm can now access all namespaces"
echo "2. Run: ${CYAN}npm run pm:status${NC} to verify"
echo "3. Run: ${CYAN}npm run pm:dashboard${NC} to monitor"