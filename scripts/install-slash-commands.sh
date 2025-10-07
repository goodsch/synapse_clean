#!/bin/bash
# Synapse Custom Slash Commands Installation Script
# Version: 1.0.0
# Purpose: Install and verify custom slash commands for Claude Code

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project root
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMMANDS_DIR="${PROJECT_ROOT}/.claude/commands/synapse"

echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Synapse Custom Slash Commands Installation${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

# Function to print success
print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

# Function to print warning
print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Function to print error
print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Function to print info
print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

# Step 1: Verify directory structure
print_info "Verifying directory structure..."

if [ ! -d "${COMMANDS_DIR}" ]; then
    print_warning "Commands directory not found. Creating..."
    mkdir -p "${COMMANDS_DIR}"
    print_success "Created ${COMMANDS_DIR}"
else
    print_success "Commands directory exists"
fi

# Step 2: Verify command files
echo ""
print_info "Verifying command files..."

EXPECTED_COMMANDS=("analyze" "test" "context" "workflow")
MISSING_COMMANDS=()

for cmd in "${EXPECTED_COMMANDS[@]}"; do
    if [ -f "${COMMANDS_DIR}/${cmd}.json" ]; then
        print_success "Command file found: ${cmd}.json"
    else
        MISSING_COMMANDS+=("${cmd}")
        print_error "Command file missing: ${cmd}.json"
    fi
done

if [ ${#MISSING_COMMANDS[@]} -gt 0 ]; then
    echo ""
    print_error "Missing command files detected!"
    print_info "Expected location: ${COMMANDS_DIR}"
    print_info "Missing files:"
    for cmd in "${MISSING_COMMANDS[@]}"; do
        echo "  - ${cmd}.json"
    done
    echo ""
    print_info "Please ensure all command files are present."
    exit 1
fi

# Step 3: Validate JSON syntax
echo ""
print_info "Validating JSON syntax..."

HAS_JQ=false
if command -v jq &> /dev/null; then
    HAS_JQ=true
    print_success "jq found - will validate JSON"
else
    print_warning "jq not found - skipping JSON validation"
    print_info "Install jq for JSON validation: sudo apt-get install jq"
fi

if [ "$HAS_JQ" = true ]; then
    for cmd in "${EXPECTED_COMMANDS[@]}"; do
        if jq empty "${COMMANDS_DIR}/${cmd}.json" 2>/dev/null; then
            print_success "Valid JSON: ${cmd}.json"
        else
            print_error "Invalid JSON: ${cmd}.json"
            exit 1
        fi
    done
fi

# Step 4: Verify README
echo ""
print_info "Checking documentation..."

if [ -f "${COMMANDS_DIR}/README.md" ]; then
    print_success "README.md found"
else
    print_warning "README.md not found in commands directory"
fi

if [ -f "${PROJECT_ROOT}/docs/workflow-optimization/custom-slash-commands.md" ]; then
    print_success "Main documentation found"
else
    print_warning "Main documentation not found"
fi

# Step 5: Make scripts executable
echo ""
print_info "Setting script permissions..."

SCRIPT_FILES=(
    "${PROJECT_ROOT}/scripts/session-closure-agent.js"
    "${PROJECT_ROOT}/scripts/install-slash-commands.sh"
)

for script in "${SCRIPT_FILES[@]}"; do
    if [ -f "$script" ]; then
        chmod +x "$script"
        print_success "Made executable: $(basename $script)"
    fi
done

# Step 6: Check MCP servers
echo ""
print_info "Checking MCP server requirements..."

# Check if Claude CLI is available
if command -v claude &> /dev/null; then
    print_success "Claude CLI found"

    # Check MCP servers
    print_info "Checking required MCP servers..."

    # Try to list MCP servers (this might not work in all environments)
    if claude mcp list &> /dev/null; then
        print_success "MCP servers accessible"
    else
        print_warning "Unable to verify MCP servers"
        print_info "You may need to configure MCP servers manually"
    fi
else
    print_warning "Claude CLI not found"
    print_info "Commands will still be installed but may require Claude CLI"
fi

# Step 7: Display command summary
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Installation Summary${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

echo "📁 Commands Directory: ${COMMANDS_DIR}"
echo ""
echo "✅ Installed Commands:"
for cmd in "${EXPECTED_COMMANDS[@]}"; do
    echo "   - /synapse:${cmd}"
done
echo ""

# Step 8: Usage examples
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Quick Start${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

echo "Try these commands in Claude Code:"
echo ""
echo "  # Analyze cortex component"
echo "  /synapse:analyze cortex"
echo ""
echo "  # Run tests with coverage"
echo "  /synapse:test neurogarden --coverage"
echo ""
echo "  # Reload project context"
echo "  /synapse:context"
echo ""
echo "  # Start TDD workflow"
echo "  /synapse:workflow tdd \"Add feature X\" --ticket SYNAP-65"
echo ""

# Step 9: Additional setup instructions
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Additional Setup${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

echo "📋 Required MCP Servers:"
echo "   - Serena (code intelligence)"
echo "   - Plane (project management)"
echo "   - Slack Block MCP (team communication)"
echo "   - Claude Flow (coordination)"
echo ""

echo "🔧 Setup MCP servers (if needed):"
echo "   claude mcp add serena npx @serena/mcp"
echo "   claude mcp add plane npx @plane/mcp"
echo "   claude mcp add slack-block-mcp npx slack-block-mcp"
echo "   claude mcp add claude-flow npx claude-flow@alpha mcp start"
echo ""

echo "📚 Documentation:"
echo "   - Commands: ${COMMANDS_DIR}/README.md"
echo "   - Full Guide: docs/workflow-optimization/custom-slash-commands.md"
echo "   - Project Docs: PROJECT_CONTEXT.md, CLAUDE.md"
echo ""

# Step 10: Verification test
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Verification${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

print_info "Running verification checks..."

# Count command files
COMMAND_COUNT=$(find "${COMMANDS_DIR}" -name "*.json" | wc -l)
print_success "Found ${COMMAND_COUNT} command files"

# Check documentation
DOC_COUNT=0
[ -f "${COMMANDS_DIR}/README.md" ] && ((DOC_COUNT++))
[ -f "${PROJECT_ROOT}/docs/workflow-optimization/custom-slash-commands.md" ] && ((DOC_COUNT++))
print_success "Found ${DOC_COUNT}/2 documentation files"

# Final status
echo ""
if [ ${#MISSING_COMMANDS[@]} -eq 0 ]; then
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Installation Complete!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo "All custom slash commands are installed and ready to use."
    echo ""
    echo "Next steps:"
    echo "  1. Open Claude Code"
    echo "  2. Try: /synapse:context"
    echo "  3. Review: ${COMMANDS_DIR}/README.md"
    echo ""
    exit 0
else
    echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${YELLOW}  ⚠ Installation Incomplete${NC}"
    echo -e "${YELLOW}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo "Some command files are missing. Please check the documentation."
    echo ""
    exit 1
fi
