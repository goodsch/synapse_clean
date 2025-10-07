#!/bin/bash
# Quick launcher for comprehensive audit

cd /home/chris/dev/projects/claude/synapse

# Make all scripts executable
chmod +x scripts/codebase-audit/*.sh
chmod +x scripts/codebase-audit/*.js

# Run orchestrator
exec bash scripts/codebase-audit/orchestrate-audit.sh
