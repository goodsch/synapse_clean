#!/bin/bash
# Comprehensive Codebase Audit Script
# Coordinates discovery, analysis, and reporting phases

set -e

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
AUDIT_DIR="/home/chris/dev/projects/claude/synapse/.audit-reports"
PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "🔍 Starting Comprehensive Codebase Audit - $TIMESTAMP"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Phase 1: Discovery - File System Analysis
echo ""
echo "📁 PHASE 1: DISCOVERY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Directory structure
echo "Analyzing directory structure..."
find "$PROJECT_ROOT" -type d | wc -l | xargs echo "Total directories:"
find "$PROJECT_ROOT" -type f | wc -l | xargs echo "Total files:"

# File type distribution
echo ""
echo "File type distribution:"
find "$PROJECT_ROOT" -type f | sed 's/.*\.//' | sort | uniq -c | sort -rn | head -20

# Large files (>1MB)
echo ""
echo "Large files (>1MB):"
find "$PROJECT_ROOT" -type f -size +1M -exec ls -lh {} \; | awk '{print $5, $9}' | sort -hr | head -20

# Empty directories
echo ""
echo "Empty directories:"
find "$PROJECT_ROOT" -type d -empty

# Node modules duplication
echo ""
echo "node_modules locations:"
find "$PROJECT_ROOT" -type d -name "node_modules" -not -path "*/node_modules/*"

# Python cache directories
echo ""
echo "__pycache__ locations:"
find "$PROJECT_ROOT" -type d -name "__pycache__"

# Documentation files
echo ""
echo "Markdown files count:"
find "$PROJECT_ROOT" -type f -name "*.md" | wc -l

# Disk usage by directory
echo ""
echo "Top 15 largest directories:"
du -sh "$PROJECT_ROOT"/* 2>/dev/null | sort -hr | head -15

# Git repository size
echo ""
echo "Git repository size:"
du -sh "$PROJECT_ROOT/.git" 2>/dev/null || echo "Not a git repository"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Phase 1 Complete - Discovery data collected"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
