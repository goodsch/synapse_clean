#!/bin/bash

# Analyze Reference Directories for Synapse PM-Swarm

echo "📚 Analyzing Reference Directories for Legacy Code..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Base directory
BASE_DIR="/home/chris/dev/projects/claude/synapse"
REF_DIR="$BASE_DIR/reference"

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Reference Directories Found:${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Check each reference
check_reference() {
    local name=$1
    local path=$2
    
    if [ -L "$path" ]; then
        # It's a symlink
        local target=$(readlink "$path")
        echo -e "\n${GREEN}✓ $name${NC}"
        echo -e "  Path: $path"
        echo -e "  Target: ${CYAN}$target${NC}"
        
        if [ -d "$path" ]; then
            # Count files and directories
            local file_count=$(find "$path" -type f 2>/dev/null | wc -l)
            local dir_count=$(find "$path" -type d 2>/dev/null | wc -l)
            echo -e "  Files: ${YELLOW}$file_count${NC}"
            echo -e "  Directories: ${YELLOW}$dir_count${NC}"
            
            # Look for key files
            if [ -f "$path/package.json" ]; then
                echo -e "  ${GREEN}✓${NC} Has package.json"
                local name=$(grep -m1 '"name"' "$path/package.json" | cut -d'"' -f4)
                echo -e "    Project: ${CYAN}$name${NC}"
            fi
            
            if [ -f "$path/README.md" ]; then
                echo -e "  ${GREEN}✓${NC} Has README.md"
            fi
            
            if [ -d "$path/src" ]; then
                echo -e "  ${GREEN}✓${NC} Has src/ directory"
            fi
            
            if [ -d "$path/.git" ]; then
                echo -e "  ${GREEN}✓${NC} Is a git repository"
            fi
        else
            echo -e "  ${YELLOW}⚠ Target not accessible${NC}"
        fi
    elif [ -d "$path" ]; then
        # Regular directory
        echo -e "\n${GREEN}✓ $name${NC} (directory)"
        echo -e "  Path: $path"
    else
        echo -e "\n${YELLOW}✗ $name not found${NC}"
    fi
}

# Check references
check_reference "Second Brain v1" "$REF_DIR/second-brain"
check_reference "Second Brain v2.0" "$REF_DIR/second-brain-2.0"
check_reference "Integrations" "$REF_DIR/integrations"

# Store findings in PM memory
echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}Storing Analysis in PM Memory...${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

# Store each reference path
npx claude-flow@alpha memory store "second-brain-v1" "$REF_DIR/second-brain" --namespace "legacy-paths" 2>/dev/null

npx claude-flow@alpha memory store "second-brain-v2" "$REF_DIR/second-brain-2.0" --namespace "legacy-paths" 2>/dev/null

npx claude-flow@alpha memory store "integrations" "$REF_DIR/integrations" --namespace "legacy-paths" 2>/dev/null

echo -e "${GREEN}✓${NC} Paths stored in memory"

# Create analysis summary
SUMMARY=$(cat <<EOF
{
  "analyzed_at": "$(date -Iseconds)",
  "references": {
    "second_brain_v1": {
      "path": "$REF_DIR/second-brain",
      "exists": $([ -d "$REF_DIR/second-brain" ] && echo "true" || echo "false")
    },
    "second_brain_v2": {
      "path": "$REF_DIR/second-brain-2.0",
      "exists": $([ -d "$REF_DIR/second-brain-2.0" ] && echo "true" || echo "false")
    },
    "integrations": {
      "path": "$REF_DIR/integrations",
      "exists": $([ -d "$REF_DIR/integrations" ] && echo "true" || echo "false")
    }
  }
}
EOF
)

npx claude-flow@alpha memory store "summary" "$SUMMARY" --namespace "legacy-analysis" 2>/dev/null

echo -e "${GREEN}✓${NC} Analysis summary stored"

echo -e "\n${CYAN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Reference Analysis Complete!${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

echo -e "\n${YELLOW}Next Steps:${NC}"
echo "1. PM-Swarm will analyze these directories during Phase 1"
echo "2. Run: ${CYAN}npm run pm:init${NC} to start autonomous development"
echo "3. Or spawn analysis swarm: ${CYAN}npm run workflow:legacy${NC}"