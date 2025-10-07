#!/bin/bash
# MCP Optimizer Agent
# Analyzes tasks and enables only required MCPs to save tokens

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
MCP_CONFIG="$PROJECT_ROOT/.mcp.json"
MCP_BACKUP="$PROJECT_ROOT/.mcp.json.backup"
PROFILES_DIR="$PROJECT_ROOT/.mcp-profiles"
ANALYSIS_FILE="/tmp/mcp-analysis-$$.json"

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Token costs per MCP (approximate)
declare -A MCP_TOKENS=(
    ["serena"]=8500
    ["plane"]=34782
    ["slack-block-mcp"]=23145
    ["claude-flow"]=3200
    ["ruv-swarm"]=4100
    ["context7"]=1709
    ["playwright"]=13666
    ["sequential-thinking"]=3200
    ["task-master-ai"]=2800
)

# MCP keywords mapping
declare -A MCP_KEYWORDS=(
    ["serena"]="code navigate symbol method class function refactor surgical edit"
    ["plane"]="project issue track task management plane synap"
    ["slack-block-mcp"]="slack communication notify update team channel message"
    ["claude-flow"]="swarm agent coordinate orchestrate workflow"
    ["ruv-swarm"]="swarm coordination topology mesh hierarchy"
    ["context7"]="documentation library api reference docs"
    ["playwright"]="browser test ui frontend automation selenium"
    ["sequential-thinking"]="complex reasoning algorithm logic decision multi-step"
    ["task-master-ai"]="taskmaster todo checklist prd"
)

# MCP dependencies
declare -A MCP_DEPENDENCIES=(
    ["claude-flow"]=""
    ["ruv-swarm"]="claude-flow"
    ["plane"]=""
    ["slack-block-mcp"]=""
    ["serena"]=""
    ["playwright"]=""
    ["sequential-thinking"]=""
    ["task-master-ai"]=""
    ["context7"]=""
)

# Task type to MCP mapping
declare -A TASK_TYPE_MCPS=(
    ["backend"]="serena context7"
    ["frontend"]="serena playwright context7"
    ["neural"]="serena sequential-thinking"
    ["database"]="serena"
    ["testing"]="serena playwright"
    ["communication"]="plane slack-block-mcp"
    ["planning"]="plane task-master-ai sequential-thinking"
    ["documentation"]="context7 serena"
    ["minimal"]="context7"
)

# Usage
usage() {
    cat <<EOF
${BLUE}MCP Optimizer Agent${NC}
Analyzes tasks and enables only required MCPs to save tokens

${GREEN}Usage:${NC}
  $(basename "$0") "task description"           # Analyze task and optimize MCPs
  $(basename "$0") --profile <name>             # Load predefined profile
  $(basename "$0") --analyze "task"             # Analyze only, don't change config
  $(basename "$0") --list-profiles              # List available profiles
  $(basename "$0") --current                    # Show current MCP configuration
  $(basename "$0") --restore                    # Restore previous configuration
  $(basename "$0") --reset                      # Reset to full configuration

${GREEN}Profiles:${NC}
  minimal       - context7 only (~2k tokens)
  backend       - serena, context7 (~10k tokens)
  frontend      - serena, playwright, context7 (~24k tokens)
  neural        - serena, sequential-thinking, context7 (~13k tokens)
  database      - serena, context7 (~10k tokens)
  communication - plane, slack-block-mcp (~58k tokens)
  planning      - plane, task-master-ai, sequential-thinking (~41k tokens)
  full          - all MCPs (~85k tokens)

${GREEN}Examples:${NC}
  $(basename "$0") "Fix neural decay calculation in pathway manager"
  $(basename "$0") --profile backend
  $(basename "$0") --analyze "Add Slack notifications to API"

${YELLOW}Note:${NC} Changes require Claude Code restart to take effect.
EOF
}

# Log functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Backup current configuration
backup_config() {
    if [ -f "$MCP_CONFIG" ]; then
        cp "$MCP_CONFIG" "$MCP_BACKUP"
        log_info "Backed up current configuration to $MCP_BACKUP"
    fi
}

# Restore previous configuration
restore_config() {
    if [ -f "$MCP_BACKUP" ]; then
        cp "$MCP_BACKUP" "$MCP_CONFIG"
        log_success "Restored previous configuration"
    else
        log_error "No backup configuration found"
        exit 1
    fi
}

# Analyze task description for required MCPs
analyze_task() {
    local task_description="$1"
    local task_lower=$(echo "$task_description" | tr '[:upper:]' '[:lower:]')
    local required_mcps=()
    local scores=()

    log_info "Analyzing task: $task_description"

    # Score each MCP based on keyword matches
    for mcp in "${!MCP_KEYWORDS[@]}"; do
        local keywords="${MCP_KEYWORDS[$mcp]}"
        local score=0

        for keyword in $keywords; do
            if echo "$task_lower" | grep -q "$keyword"; then
                ((score+=1))
            fi
        done

        if [ $score -gt 0 ]; then
            required_mcps+=("$mcp")
            scores+=("$score")
            log_info "  $mcp: score $score"
        fi
    done

    # Always include context7 (lightweight, always useful)
    if [[ ! " ${required_mcps[@]} " =~ " context7 " ]]; then
        required_mcps+=("context7")
        scores+=(0)
    fi

    # Resolve dependencies
    local final_mcps=()
    for mcp in "${required_mcps[@]}"; do
        final_mcps+=("$mcp")
        local deps="${MCP_DEPENDENCIES[$mcp]}"
        if [ -n "$deps" ]; then
            for dep in $deps; do
                if [[ ! " ${final_mcps[@]} " =~ " $dep " ]]; then
                    final_mcps+=("$dep")
                    log_info "  Added dependency: $dep (required by $mcp)"
                fi
            done
        fi
    done

    # Calculate token savings
    local total_tokens=0
    local enabled_tokens=0
    for mcp in "${!MCP_TOKENS[@]}"; do
        total_tokens=$((total_tokens + ${MCP_TOKENS[$mcp]}))
    done
    for mcp in "${final_mcps[@]}"; do
        enabled_tokens=$((enabled_tokens + ${MCP_TOKENS[$mcp]}))
    done
    local saved_tokens=$((total_tokens - enabled_tokens))
    local saved_percent=$((saved_tokens * 100 / total_tokens))

    # Output analysis
    cat > "$ANALYSIS_FILE" <<EOFANALYSIS
{
  "required_mcps": [$(printf '"%s",' "${final_mcps[@]}" | sed 's/,$//')],
  "enabled_tokens": $enabled_tokens,
  "total_tokens": $total_tokens,
  "saved_tokens": $saved_tokens,
  "saved_percent": $saved_percent
}
EOFANALYSIS

    log_success "Analysis complete"
    log_info "Required MCPs: ${final_mcps[*]}"
    log_info "Token usage: $enabled_tokens / $total_tokens (${saved_percent}% savings)"

    echo "${final_mcps[@]}"
}

# Generate MCP configuration
generate_config() {
    local mcps=("$@")

    log_info "Generating MCP configuration..."

    # Read template or create minimal structure
    cat > "$MCP_CONFIG" <<'EOF'
{
  "mcpServers": {
EOF

    local first=true
    for mcp in "${mcps[@]}"; do
        if [ "$first" = false ]; then
            echo "," >> "$MCP_CONFIG"
        fi
        first=false

        case "$mcp" in
            "serena")
                cat >> "$MCP_CONFIG" <<'EOF'
    "serena": {
      "command": "npx",
      "args": ["-y", "@plutus-solutions/serena-mcp"]
    }
EOF
                ;;
            "plane")
                cat >> "$MCP_CONFIG" <<'EOF'
    "plane": {
      "command": "docker",
      "args": [
        "run",
        "--rm",
        "-i",
        "--network=host",
        "-e", "PLANE_API_URL=http://192.168.86.60:8887",
        "-e", "PLANE_API_KEY=plane_api_9d5d-a419a0cb0ee0",
        "-e", "PLANE_WORKSPACE_SLUG=synapse",
        "ghcr.io/jaykchen/plane-mcp:latest"
      ]
    }
EOF
                ;;
            "slack-block-mcp")
                cat >> "$MCP_CONFIG" <<'EOF'
    "slack-block-mcp": {
      "command": "npx",
      "args": ["-y", "@openagent/mcp-slack-block"],
      "env": {
        "SLACK_BOT_TOKEN": "YOUR_SLACK_BOT_TOKEN",
        "SLACK_APP_TOKEN": "YOUR_SLACK_APP_TOKEN"
      }
    }
EOF
                ;;
            "claude-flow")
                cat >> "$MCP_CONFIG" <<'EOF'
    "claude-flow": {
      "command": "npx",
      "args": ["claude-flow@alpha", "mcp", "start"]
    }
EOF
                ;;
            "ruv-swarm")
                cat >> "$MCP_CONFIG" <<'EOF'
    "ruv-swarm": {
      "command": "npx",
      "args": ["ruv-swarm", "mcp", "start"]
    }
EOF
                ;;
            "context7")
                cat >> "$MCP_CONFIG" <<'EOF'
    "context7": {
      "command": "npx",
      "args": ["-y", "@upshift-dev/context7-mcp@latest"]
    }
EOF
                ;;
            "playwright")
                cat >> "$MCP_CONFIG" <<'EOF'
    "playwright": {
      "command": "npx",
      "args": ["-y", "@executeautomation/playwright-mcp-server"]
    }
EOF
                ;;
            "sequential-thinking")
                cat >> "$MCP_CONFIG" <<'EOF'
    "sequential-thinking": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-sequential-thinking"]
    }
EOF
                ;;
            "task-master-ai")
                cat >> "$MCP_CONFIG" <<'EOF'
    "task-master-ai": {
      "command": "npx",
      "args": ["-y", "task-master-ai"],
      "env": {
        "ANTHROPIC_API_KEY": "${ANTHROPIC_API_KEY}",
        "PERPLEXITY_API_KEY": "${PERPLEXITY_API_KEY}"
      }
    }
EOF
                ;;
        esac
    done

    cat >> "$MCP_CONFIG" <<'EOF'

  }
}
EOF

    log_success "Generated configuration with ${#mcps[@]} MCP(s)"
}

# Load profile
load_profile() {
    local profile_name="$1"
    local profile_file="$PROFILES_DIR/${profile_name}.json"

    if [ ! -f "$profile_file" ]; then
        log_error "Profile not found: $profile_name"
        log_info "Available profiles: $(ls -1 "$PROFILES_DIR" | sed 's/.json$//' | tr '\n' ' ')"
        exit 1
    fi

    backup_config
    cp "$profile_file" "$MCP_CONFIG"
    log_success "Loaded profile: $profile_name"

    # Show token usage
    local mcps=$(jq -r '.mcpServers | keys[]' "$MCP_CONFIG")
    local total_tokens=0
    for mcp in $mcps; do
        total_tokens=$((total_tokens + ${MCP_TOKENS[$mcp]:-0}))
    done
    log_info "Approximate token usage: ${total_tokens}"
}

# List profiles
list_profiles() {
    log_info "Available MCP profiles:"
    echo ""
    for profile in "$PROFILES_DIR"/*.json; do
        local name=$(basename "$profile" .json)
        local mcps=$(jq -r '.mcpServers | keys | join(", ")' "$profile")
        local tokens=0
        for mcp in $(jq -r '.mcpServers | keys[]' "$profile"); do
            tokens=$((tokens + ${MCP_TOKENS[$mcp]:-0}))
        done
        printf "  ${GREEN}%-15s${NC} %s (~%dk tokens)\n" "$name" "$mcps" "$((tokens/1000))"
    done
}

# Show current configuration
show_current() {
    if [ ! -f "$MCP_CONFIG" ]; then
        log_error "No MCP configuration found"
        exit 1
    fi

    log_info "Current MCP configuration:"
    local mcps=$(jq -r '.mcpServers | keys[]' "$MCP_CONFIG")
    local total_tokens=0

    for mcp in $mcps; do
        local tokens=${MCP_TOKENS[$mcp]:-0}
        total_tokens=$((total_tokens + tokens))
        printf "  ${GREEN}%-20s${NC} %6d tokens\n" "$mcp" "$tokens"
    done

    echo ""
    log_info "Total: ~${total_tokens} tokens"
}

# Main logic
main() {
    if [ $# -eq 0 ]; then
        usage
        exit 0
    fi

    case "$1" in
        --help|-h)
            usage
            exit 0
            ;;
        --profile|-p)
            if [ -z "$2" ]; then
                log_error "Profile name required"
                exit 1
            fi
            load_profile "$2"
            log_warning "Restart Claude Code for changes to take effect"
            ;;
        --analyze|-a)
            if [ -z "$2" ]; then
                log_error "Task description required"
                exit 1
            fi
            analyze_task "$2"
            cat "$ANALYSIS_FILE" | jq '.'
            ;;
        --list-profiles|-l)
            list_profiles
            ;;
        --current|-c)
            show_current
            ;;
        --restore|-r)
            restore_config
            log_warning "Restart Claude Code for changes to take effect"
            ;;
        --reset)
            backup_config
            load_profile "full"
            log_warning "Restart Claude Code for changes to take effect"
            ;;
        *)
            # Task description provided
            backup_config
            local mcps=($(analyze_task "$1"))
            generate_config "${mcps[@]}"

            # Show analysis
            echo ""
            log_success "Configuration optimized!"
            cat "$ANALYSIS_FILE" | jq '.'
            echo ""
            log_warning "Restart Claude Code for changes to take effect"
            log_info "To restore previous config: $(basename "$0") --restore"
            ;;
    esac
}

main "$@"
