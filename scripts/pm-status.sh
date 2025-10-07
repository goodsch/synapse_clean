#!/bin/bash

# PM Status Check Script

echo "📊 PM-Swarm Status Report"
echo "========================="

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Check swarm status
echo -e "\n${CYAN}🐝 Active Swarms:${NC}"
npx claude-flow@alpha hive-mind status 2>/dev/null || echo "  No active swarms"

# Check memory namespaces
echo -e "\n${CYAN}💾 Memory Status:${NC}"
NAMESPACE_COUNT=$(npx claude-flow@alpha memory list 2>/dev/null | grep -c "entries)" || echo "0")
echo -e "  Total namespaces: ${GREEN}${NAMESPACE_COUNT}${NC}"

# Check key project values
echo -e "\n${CYAN}📋 Project Configuration:${NC}"
VISION=$(npx claude-flow@alpha memory query "vision" --namespace "pm-roadmap" 2>/dev/null | grep "Value:" | cut -d':' -f2- || echo "Not set")
echo -e "  Vision: ${YELLOW}${VISION}${NC}"

# Check reference paths
echo -e "\n${CYAN}📚 Reference Paths:${NC}"
V1_PATH=$(npx claude-flow@alpha memory query "second-brain-v1" --namespace "legacy-paths" 2>/dev/null | grep "Value:" | cut -d':' -f2- || echo "Not set")
V2_PATH=$(npx claude-flow@alpha memory query "second-brain-v2" --namespace "legacy-paths" 2>/dev/null | grep "Value:" | cut -d':' -f2- || echo "Not set")
echo -e "  v1: ${GREEN}${V1_PATH}${NC}"
echo -e "  v2: ${GREEN}${V2_PATH}${NC}"

# Check workflow status
echo -e "\n${CYAN}🔄 Workflow Status:${NC}"
npx claude-flow@alpha workflow status 2>/dev/null || echo "  No active workflows"

# Check hooks status
echo -e "\n${CYAN}🪝 Hooks Configuration:${NC}"
npx claude-flow@alpha hooks list 2>/dev/null | head -10 || echo "  Hooks not configured"

echo -e "\n${CYAN}═════════════════════════${NC}"
echo -e "${GREEN}PM-Swarm is initialized and ready${NC}"
echo -e "${CYAN}═════════════════════════${NC}"