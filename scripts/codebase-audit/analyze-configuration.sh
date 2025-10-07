#!/bin/bash
# Configuration Analyst - Find unused configs and duplicate settings

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "⚙️  Configuration Analysis"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Find all configuration files
echo ""
echo "Configuration files inventory:"

config_types=("package.json" "tsconfig.json" "babel.config.js" "webpack.config.js"
              "vite.config.js" ".eslintrc*" "jest.config.js" ".prettierrc*"
              "docker-compose.yml" "Dockerfile" ".env*" ".gitignore")

for config in "${config_types[@]}"; do
  count=$(find "$PROJECT_ROOT" -name "$config" -not -path "*/node_modules/*" 2>/dev/null | wc -l)
  if [ $count -gt 0 ]; then
    echo "  $config: $count file(s)"
    if [ $count -gt 1 ]; then
      find "$PROJECT_ROOT" -name "$config" -not -path "*/node_modules/*" 2>/dev/null | sed 's/.*\//    → /'
    fi
  fi
done

# Find .env files
echo ""
echo "Environment files:"
find "$PROJECT_ROOT" -name ".env*" -not -path "*/node_modules/*" -exec ls -lh {} \; | awk '{print $5, $9}'

# Docker configuration
echo ""
echo "Docker files:"
find "$PROJECT_ROOT" -name "Dockerfile*" -o -name "docker-compose*" | grep -v node_modules

# Git configuration
echo ""
echo "Git configuration files:"
find "$PROJECT_ROOT" -name ".git*" -maxdepth 1 -type f

# VS Code settings
echo ""
echo "VS Code configuration:"
if [ -d "$PROJECT_ROOT/.vscode" ]; then
  ls -lh "$PROJECT_ROOT/.vscode/" | awk '{print $5, $9}'
else
  echo "  None found"
fi

# Claude configuration
echo ""
echo "Claude Code configuration:"
if [ -d "$PROJECT_ROOT/.claude" ]; then
  find "$PROJECT_ROOT/.claude" -type f | sed 's/.*\//  - /'
else
  echo "  None found"
fi

# MCP configuration
echo ""
echo "MCP configuration:"
find "$PROJECT_ROOT" -name ".mcp.json" -o -name "mcp.json"

# Task Master configuration
echo ""
echo "Task Master configuration:"
if [ -d "$PROJECT_ROOT/.taskmaster" ]; then
  find "$PROJECT_ROOT/.taskmaster" -name "config.json" -o -name "tasks.json" | sed 's/.*\//  - /'
else
  echo "  None found"
fi

# Python configuration
echo ""
echo "Python configuration:"
for config in "setup.py" "setup.cfg" "pyproject.toml" "requirements.txt" "Pipfile"; do
  if [ -f "$PROJECT_ROOT/$config" ]; then
    echo "  - $config"
  fi
done

# CI/CD configuration
echo ""
echo "CI/CD configuration:"
for dir in ".github" ".gitlab-ci.yml" "Jenkinsfile" ".circleci"; do
  if [ -e "$PROJECT_ROOT/$dir" ]; then
    echo "  - $dir"
  fi
done

echo ""
echo "✅ Configuration Analysis Complete"
