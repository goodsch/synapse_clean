#!/bin/bash

# Setup External Directory Access for PM-Swarm

echo "🔗 Setting up external directory access for PM-Swarm..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Create .env from example if not exists
if [ ! -f .env ]; then
    cp .env.example .env
    echo -e "${GREEN}Created .env file from template${NC}"
fi

# Load environment variables
source .env

# Verify external directories exist
echo -e "\n${BLUE}Verifying external directories...${NC}"

check_directory() {
    if [ -d "$1" ]; then
        echo -e "  ✓ $2: ${GREEN}$1${NC}"
        return 0
    else
        echo -e "  ✗ $2: ${YELLOW}$1 (not found)${NC}"
        return 1
    fi
}

# Check legacy codebases
check_directory "$SYNAPSE_V1_PATH" "Synapse v1"
check_directory "$SYNAPSE_V2_PATH" "Synapse v2"

# Check integration paths
check_directory "$CALIBRE_LIBRARY" "Calibre Library"
check_directory "$LOGSEQ_GRAPHS" "Logseq Graphs"

# Store paths in PM memory
echo -e "\n${BLUE}Storing paths in PM memory...${NC}"

# Store legacy paths
npx claude-flow@alpha memory store \
    --namespace "pm/external-paths" \
    --key "legacy_v1" \
    --value "$SYNAPSE_V1_PATH"

npx claude-flow@alpha memory store \
    --namespace "pm/external-paths" \
    --key "legacy_v2" \
    --value "$SYNAPSE_V2_PATH"

# Store integration paths
npx claude-flow@alpha memory store \
    --namespace "cortex/integrations" \
    --key "calibre_library" \
    --value "$CALIBRE_LIBRARY"

npx claude-flow@alpha memory store \
    --namespace "neurogarden/integrations" \
    --key "logseq_graphs" \
    --value "$LOGSEQ_GRAPHS"

# Create symbolic links for easy access
echo -e "\n${BLUE}Creating symbolic links...${NC}"

mkdir -p external-refs

# Link to previous iterations (if they exist)
if [ -d "$SYNAPSE_V1_PATH" ]; then
    ln -sfn "$SYNAPSE_V1_PATH" external-refs/synapse-v1
    echo -e "  ✓ Linked synapse-v1"
fi

if [ -d "$SYNAPSE_V2_PATH" ]; then
    ln -sfn "$SYNAPSE_V2_PATH" external-refs/synapse-v2
    echo -e "  ✓ Linked synapse-v2"
fi

# Create output directories
echo -e "\n${BLUE}Creating output directories...${NC}"
mkdir -p "$SYNAPSE_OUTPUT/processed"
mkdir -p "$SYNAPSE_OUTPUT/exports"
mkdir -p "$SYNAPSE_BACKUPS"

echo -e "\n${GREEN}✅ External access configured!${NC}"
echo -e "\n${YELLOW}The PM-Swarm can now access:${NC}"
echo "  • Previous codebases in external-refs/"
echo "  • Calibre library at $CALIBRE_LIBRARY"
echo "  • Logseq graphs at $LOGSEQ_GRAPHS"
echo "  • Output directory at $SYNAPSE_OUTPUT"

echo -e "\n${YELLOW}To grant additional access:${NC}"
echo "  1. Edit .env file with new paths"
echo "  2. Run: npm run setup:external"
echo "  3. PM will automatically discover new paths"