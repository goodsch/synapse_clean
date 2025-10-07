#!/bin/bash
# Documentation Curator - Find outdated and redundant markdown files

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "📚 Documentation Analysis"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Count markdown files
echo ""
echo "Markdown file statistics:"
total_md=$(find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" | wc -l)
echo "  Total markdown files: $total_md"

# Categorize markdown files
echo ""
echo "Markdown files by location:"
for dir in "docs" "src" "."; do
  if [ -d "$PROJECT_ROOT/$dir" ]; then
    count=$(find "$PROJECT_ROOT/$dir" -maxdepth 1 -name "*.md" 2>/dev/null | wc -l)
    if [ $count -gt 0 ]; then
      echo "  $dir/: $count files"
      find "$PROJECT_ROOT/$dir" -maxdepth 1 -name "*.md" 2>/dev/null | sed 's/.*\//    - /'
    fi
  fi
done

# Find root markdown files
echo ""
echo "Root-level markdown files (potential bloat):"
find "$PROJECT_ROOT" -maxdepth 1 -name "*.md" -exec ls -lh {} \; | awk '{print $5, $9}' | sort -hr

# Find duplicate README files
echo ""
echo "README variations:"
find "$PROJECT_ROOT" -iname "readme*" -not -path "*/node_modules/*" -not -path "*/.git/*"

# Find empty markdown files
echo ""
echo "Empty markdown files:"
find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" -size 0

# Find very small markdown files (< 100 bytes, likely stubs)
echo ""
echo "Very small markdown files (< 100 bytes):"
find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" -size -100c -exec ls -lh {} \; | awk '{print $5, $9}'

# Find large markdown files (> 50KB)
echo ""
echo "Large markdown files (> 50KB):"
find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" -size +50k -exec ls -lh {} \; | awk '{print $5, $9}' | sort -hr

# Find markdown files not modified in 6+ months
echo ""
echo "Potentially outdated markdown files (>180 days old):"
find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" -mtime +180 -exec ls -lh {} \; | awk '{print $5, $9}' | head -20

# Check for documentation duplication
echo ""
echo "Similar documentation titles (potential duplication):"
find "$PROJECT_ROOT" -name "*.md" -not -path "*/node_modules/*" -exec basename {} \; | \
  tr '[:upper:]' '[:lower:]' | \
  sed 's/-/ /g' | \
  sort | uniq -c | sort -rn | awk '$1 > 1'

# Session summary files
echo ""
echo "Session summary files:"
find "$PROJECT_ROOT" -name "SESSION_SUMMARY*.md" -o -name "session-*.md" | wc -l | xargs echo "Count:"
find "$PROJECT_ROOT" -name "SESSION_SUMMARY*.md" -o -name "session-*.md" | head -10

echo ""
echo "✅ Documentation Analysis Complete"
