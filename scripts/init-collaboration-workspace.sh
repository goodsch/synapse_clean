#!/bin/bash

# Synapse Collaboration Workspace Initialization Script
# This script sets up the complete collaborative development environment

set -e  # Exit on any error

echo "🚀 Initializing Synapse Collaborative Development Workspace..."

# Color codes for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 16+ first."
        exit 1
    fi
    
    local node_version=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$node_version" -lt 16 ]; then
        print_error "Node.js version 16+ required. Current version: $(node -v)"
        exit 1
    fi
    print_success "Node.js $(node -v) ✓"
    
    # Check Python
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is not installed. Please install Python 3.11+ first."
        exit 1
    fi
    print_success "Python $(python3 --version) ✓"
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_warning "Docker not found. Some features may not work."
    else
        print_success "Docker $(docker --version) ✓"
    fi
    
    # Check tmux
    if ! command -v tmux &> /dev/null; then
        print_warning "tmux not found. Installing tmux is recommended for monitoring dashboard."
        echo "Install with: sudo apt install tmux (Ubuntu/Debian) or brew install tmux (macOS)"
    else
        print_success "tmux $(tmux -V) ✓"
    fi
}

# Initialize directory structure
init_directories() {
    print_status "Creating directory structure..."
    
    # Create all required directories
    mkdir -p docs/status/{daily,weekly,milestones,retrospectives}
    mkdir -p docs/{adr,meetings}
    mkdir -p scripts/templates
    mkdir -p logs
    mkdir -p .workspace
    
    print_success "Directory structure created ✓"
}

# Install npm dependencies
install_dependencies() {
    print_status "Installing project dependencies..."
    
    if [ -f "package.json" ]; then
        npm install
        print_success "npm dependencies installed ✓"
    else
        print_warning "No package.json found. Skipping npm install."
    fi
}

# Initialize git hooks (if in git repo)
init_git_hooks() {
    if [ -d ".git" ]; then
        print_status "Setting up git hooks..."
        
        # Create pre-commit hook for quality checks
        cat > .git/hooks/pre-commit << 'EOF'
#!/bin/bash
# Pre-commit hook for Synapse project
echo "Running pre-commit quality checks..."

# Run linting if available
if command -v npm &> /dev/null && [ -f "package.json" ]; then
    if npm run lint --silent 2>/dev/null; then
        echo "✓ Linting passed"
    else
        echo "✗ Linting failed. Please fix issues before committing."
        exit 1
    fi
fi

# Run tests if available  
if command -v npm &> /dev/null && [ -f "package.json" ]; then
    if npm test --silent 2>/dev/null; then
        echo "✓ Tests passed"
    else
        echo "✗ Tests failed. Please fix issues before committing."
        exit 1
    fi
fi

echo "Pre-commit checks completed successfully."
EOF
        chmod +x .git/hooks/pre-commit
        print_success "Git hooks configured ✓"
    else
        print_warning "Not a git repository. Skipping git hooks setup."
    fi
}

# Create initial status file
create_initial_status() {
    print_status "Creating initial project status..."
    
    local date=$(date +%Y-%m-%d)
    local status_file="docs/status/daily/${date}-workspace-init.md"
    
    cat > "$status_file" << EOF
# Workspace Initialization - ${date}

## Setup Completed ✅
- [x] Prerequisites verified
- [x] Directory structure created
- [x] Dependencies installed
- [x] Git hooks configured (if applicable)
- [x] Collaboration workspace initialized

## Environment Details
- **Node.js Version**: $(node -v)
- **Python Version**: $(python3 --version 2>/dev/null || echo "Not available")
- **Docker Status**: $(docker --version 2>/dev/null || echo "Not installed")
- **tmux Status**: $(tmux -V 2>/dev/null || echo "Not installed")

## Next Steps
1. Review collaboration documentation in docs/
2. Start development environment: \`npm run workflow:start\`
3. Open monitoring dashboard: \`npm run sparc:monitor\`
4. Begin first development session

## Workspace Structure Created
\`\`\`
docs/
├── status/
│   ├── daily/          # Daily progress reports
│   ├── weekly/         # Weekly summaries
│   ├── milestones/     # Milestone tracking
│   └── retrospectives/ # Learning insights
├── adr/               # Architecture Decision Records
└── meetings/          # Session notes

scripts/
├── templates/         # Document templates
└── init-collaboration-workspace.sh

logs/                  # System and development logs
.workspace/           # Workspace configuration
\`\`\`

**Status**: Workspace ready for collaborative development
**Next Session**: Ready to begin development work
EOF
    
    print_success "Initial status file created: $status_file ✓"
}

# Create workspace configuration
create_workspace_config() {
    print_status "Creating workspace configuration..."
    
    cat > .workspace/config.json << EOF
{
  "workspace": {
    "name": "synapse",
    "version": "1.0.0",
    "initialized": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "collaboration_mode": "human-ai-hybrid"
  },
  "monitoring": {
    "dashboard_enabled": true,
    "real_time_tracking": true,
    "performance_monitoring": true,
    "quality_gates": true
  },
  "agents": {
    "auto_spawn": true,
    "max_concurrent": 8,
    "default_topology": "hierarchical",
    "specialization_enabled": true
  },
  "communication": {
    "structured_input": true,
    "automated_reporting": true,
    "escalation_enabled": true,
    "memory_persistence": true
  },
  "quality": {
    "min_test_coverage": 90,
    "code_quality_gates": true,
    "performance_benchmarks": true,
    "security_scanning": true
  }
}
EOF
    
    print_success "Workspace configuration created ✓"
}

# Test basic functionality
test_basic_functionality() {
    print_status "Testing basic functionality..."
    
    # Test npm scripts if available
    if [ -f "package.json" ]; then
        # Test if workflow commands exist
        if npm run --silent 2>&1 | grep -q "workflow:start"; then
            print_success "Workflow commands available ✓"
        else
            print_warning "Workflow commands not found in package.json"
        fi
        
        # Test if monitoring commands exist
        if npm run --silent 2>&1 | grep -q "sparc:monitor"; then
            print_success "Monitoring commands available ✓"
        else
            print_warning "Monitoring commands not found in package.json"
        fi
    fi
    
    print_success "Basic functionality test completed ✓"
}

# Main execution
main() {
    echo "════════════════════════════════════════════════════════"
    echo "  Synapse Collaborative Development Workspace Setup"
    echo "════════════════════════════════════════════════════════"
    echo ""
    
    check_prerequisites
    echo ""
    
    init_directories
    install_dependencies
    init_git_hooks
    create_initial_status
    create_workspace_config
    test_basic_functionality
    
    echo ""
    echo "════════════════════════════════════════════════════════"
    print_success "🎉 Workspace initialization completed successfully!"
    echo "════════════════════════════════════════════════════════"
    echo ""
    echo "📚 Next Steps:"
    echo "   1. Review documentation: docs/README-collaboration.md"
    echo "   2. Start development: npm run workflow:start"
    echo "   3. Open dashboard: npm run sparc:monitor"
    echo "   4. Begin collaboration!"
    echo ""
    echo "📖 Key Resources:"
    echo "   • Collaboration Guide: docs/collaborative-development-workflow.md"
    echo "   • Communication Protocols: docs/communication-protocols.md"
    echo "   • Project Tracking: docs/project-tracking-system.md"
    echo ""
    echo "🚀 Ready to build Synapse together!"
}

# Run main function
main "$@"