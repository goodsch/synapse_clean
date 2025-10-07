#!/bin/bash

# Synapse PM-Swarm Enhanced Initialization
# Full autonomous project management with authority

echo "🧠 Initializing Synapse PM-Swarm with Full Authority..."

# Color codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Step 1: Initialize Claude-Flow in hive-mind mode
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 1: Initializing Claude-Flow Hive-Mind...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha init --force \
  --project-name "Synapse" \
  --hive-mind \
  --mode autonomous \
  --config ../config/synapse-pm-enhanced.yaml

npx claude-flow@alpha mcp setup --auto-permissions --87-tools

# Step 2: Create Memory Namespaces
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 2: Creating Memory Namespaces...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Initialize memory namespaces by storing initial values
# PM namespace
npx claude-flow@alpha memory store "initialized" "true" --namespace "pm-roadmap"
npx claude-flow@alpha memory store "initialized" "true" --namespace "pm-workflows"
npx claude-flow@alpha memory store "initialized" "true" --namespace "pm-decisions"
npx claude-flow@alpha memory store "initialized" "true" --namespace "pm-risks"
npx claude-flow@alpha memory store "initialized" "true" --namespace "pm-metrics"

# Cortex namespace
npx claude-flow@alpha memory store "initialized" "true" --namespace "cortex-architecture"
npx claude-flow@alpha memory store "initialized" "true" --namespace "cortex-pipeline"
npx claude-flow@alpha memory store "initialized" "true" --namespace "cortex-integrations"

# NeuroGarden namespace
npx claude-flow@alpha memory store "initialized" "true" --namespace "neurogarden-ui"
npx claude-flow@alpha memory store "initialized" "true" --namespace "neurogarden-reader"
npx claude-flow@alpha memory store "initialized" "true" --namespace "neurogarden-explorer"
npx claude-flow@alpha memory store "initialized" "true" --namespace "neurogarden-assistant"

# Design namespace
npx claude-flow@alpha memory store "initialized" "true" --namespace "design-system"
npx claude-flow@alpha memory store "initialized" "true" --namespace "design-mockups"

# Docs namespace
npx claude-flow@alpha memory store "initialized" "true" --namespace "docs-adr"
npx claude-flow@alpha memory store "initialized" "true" --namespace "docs-status"

# Store initial project vision
npx claude-flow@alpha memory store "vision" "AI-assisted second brain with Cortex processing engine and NeuroGarden reader/explorer interface" --namespace "pm-roadmap"

npx claude-flow@alpha memory store "architecture" "Two-module system: Cortex (ingestion/processing) + NeuroGarden (reader/explorer/notes)" --namespace "pm-decisions"

# Step 3: Spawn PM-Swarm with Full Authority
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 3: Spawning PM-Swarm with Authority Roles...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha hive-mind spawn "PM-Swarm" \
  --agents 5 \
  --namespace pm \
  --roles "PM-Lead:queen,Claude-Flow-Expert:specialist,Tech-Architect:specialist,QA-Agent:specialist,Docs-Agent:specialist"

# Step 4: Configure Hooks for Automation
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 4: Configuring Automation Hooks...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Session management hooks
npx claude-flow@alpha hooks configure \
  --pre-task "restore-memory,validate-prerequisites" \
  --post-task "generate-summary,persist-memory,update-metrics" \
  --session-end "create-summary,persist-state,schedule-next" \
  --on-error "spawn-debug,alert-pm"

# Enable all automation
npx claude-flow@alpha hooks enable --all

# Step 5: Create Initial Workflows
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 5: Creating SPARC-Based Workflows...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Legacy Analysis Workflow
cat > /tmp/legacy-analysis-workflow.json << 'EOF'
{
  "name": "legacy-analysis",
  "description": "Analyze previous Synapse iterations",
  "sparc_phases": {
    "specification": {
      "tasks": ["identify_codebases", "list_features", "document_patterns"],
      "gates": ["codebases_found", "features_catalogued"]
    },
    "pseudocode": {
      "tasks": ["extract_algorithms", "map_data_flow"],
      "gates": ["algorithms_documented"]
    },
    "architecture": {
      "tasks": ["identify_components", "map_integrations"],
      "gates": ["architecture_extracted"]
    },
    "refinement": {
      "tasks": ["select_reusable_parts", "modernize_patterns"],
      "gates": ["components_validated"]
    },
    "completion": {
      "tasks": ["generate_report", "persist_findings"],
      "gates": ["report_complete"]
    }
  }
}
EOF

npx claude-flow@alpha workflow create \
  --file /tmp/legacy-analysis-workflow.json \
  --namespace pm/workflows

# Architecture Design Workflow
cat > /tmp/architecture-workflow.json << 'EOF'
{
  "name": "architecture-design",
  "description": "Design unified Synapse architecture",
  "sparc_phases": {
    "specification": {
      "tasks": ["define_requirements", "create_user_stories"],
      "gates": ["requirements_complete", "stories_approved"]
    },
    "pseudocode": {
      "tasks": ["design_interfaces", "define_data_contracts"],
      "gates": ["interfaces_defined"]
    },
    "architecture": {
      "tasks": ["create_system_design", "define_modules", "plan_integrations"],
      "gates": ["design_approved"]
    },
    "refinement": {
      "tasks": ["create_prototypes", "validate_design"],
      "gates": ["prototypes_working"]
    },
    "completion": {
      "tasks": ["finalize_architecture", "create_documentation"],
      "gates": ["architecture_documented"]
    }
  }
}
EOF

npx claude-flow@alpha workflow create \
  --file /tmp/architecture-workflow.json \
  --namespace pm/workflows

# Step 6: Setup Reference Paths
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 6: Configuring Reference Directories...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Store reference paths in PM memory
npx claude-flow@alpha memory store "second-brain-v1" "./reference/second-brain" --namespace "legacy-paths"

npx claude-flow@alpha memory store "second-brain-v2" "./reference/second-brain-2.0" --namespace "legacy-paths"

npx claude-flow@alpha memory store "integrations" "./reference/integrations" --namespace "legacy-paths"

echo -e "  ${GREEN}✓${NC} Reference paths configured"

# Step 7: Initialize First Phase - Legacy Analysis
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 7: Starting Phase 1 - Legacy Analysis...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha workflow execute \
  --name "legacy-analysis" \
  --auto-spawn-swarms true \
  --persist-results true \
  --context "Analyze reference directories: ./reference/second-brain (v1), ./reference/second-brain-2.0 (v2), and ./reference/integrations"

# Step 7: Setup Monitoring Dashboard
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 7: Setting up PM Dashboard...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha monitor start \
  --interval 30 \
  --dashboard true \
  --metrics "swarm-activity,memory-usage,task-progress,quality-gates"

# Step 8: Enable Neural Learning
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 8: Enabling Neural Pattern Learning...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha neural init \
  --pattern-recognition true \
  --auto-train true \
  --patterns "coordination,optimization,prediction"

# Step 9: Create PM Authority Matrix
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Step 9: Establishing PM Authority Matrix...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

npx claude-flow@alpha memory store "authority-matrix" '{
    "pm_decides": ["swarm_spawning", "resource_allocation", "priority_changes", "milestone_acceptance"],
    "escalate_to_user": ["major_architecture_changes", "external_api_selection", "release_timing"],
    "auto_execute": ["bug_fixes", "test_additions", "documentation_updates", "performance_optimizations"]
  }'

# Step 10: Display Status
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ PM-Swarm Initialized with Full Authority!${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

echo -e "\n${YELLOW}The PM-Swarm now has full authority to:${NC}"
echo "  • Analyze legacy codebases autonomously"
echo "  • Create and execute development workflows"
echo "  • Spawn specialized swarms as needed"
echo "  • Make technical decisions within scope"
echo "  • Enforce quality gates and standards"
echo "  • Manage the entire development lifecycle"

echo -e "\n${YELLOW}The PM will only contact you for:${NC}"
echo "  • Vision approval (after analysis)"
echo "  • Architecture review (after design)"
echo "  • Feature demos (at milestones)"
echo "  • Critical decisions (API choices, etc.)"
echo "  • Release approval (when ready)"

echo -e "\n${YELLOW}Your commands:${NC}"
echo "  npm run pm:status     - Check PM-Swarm activity"
echo "  npm run pm:report     - View detailed progress"
echo "  npm run pm:approve    - Approve pending checkpoints"
echo "  npm run pm:feedback   - Provide guidance"
echo "  npm run pm:dashboard  - Open monitoring dashboard"

echo -e "\n${GREEN}Phase 1 (Legacy Analysis) is now running...${NC}"
echo -e "${CYAN}First checkpoint will occur in ~30 minutes.${NC}"