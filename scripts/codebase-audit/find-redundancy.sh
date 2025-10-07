#!/bin/bash
# Redundancy Hunter - Find duplicate files and similar code patterns

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "🔄 Redundancy Analysis"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Find duplicate filenames (same name, different paths)
echo ""
echo "Duplicate filenames (different locations):"
find "$PROJECT_ROOT" -type f -not -path "*/node_modules/*" -not -path "*/.git/*" -printf '%f %p\n' | \
  sort | awk '{
    if (prev == $1) {
      if (!printed[prev]) {
        print files[prev]
        printed[prev] = 1
      }
      print $0
    }
    prev = $1
    files[$1] = $0
  }' | head -50

# Find duplicate package.json files
echo ""
echo "Multiple package.json files:"
find "$PROJECT_ROOT" -name "package.json" -not -path "*/node_modules/*"

# Find duplicate README files
echo ""
echo "Multiple README files:"
find "$PROJECT_ROOT" -iname "readme*" -not -path "*/node_modules/*"

# Find duplicate .env files
echo ""
echo "Multiple environment files:"
find "$PROJECT_ROOT" -name ".env*" -not -path "*/node_modules/*"

# Find duplicate configuration files
echo ""
echo "Duplicate configuration files:"
for config in "jest.config.js" "babel.config.js" "webpack.config.js" "vite.config.js" ".eslintrc" "tsconfig.json"; do
  count=$(find "$PROJECT_ROOT" -name "$config" -not -path "*/node_modules/*" 2>/dev/null | wc -l)
  if [ $count -gt 1 ]; then
    echo "$config ($count copies):"
    find "$PROJECT_ROOT" -name "$config" -not -path "*/node_modules/*"
  fi
done

# Similar named components (potential duplication)
echo ""
echo "Similar component names (potential duplication):"
find "$PROJECT_ROOT/src" -name "*.vue" -not -path "*/node_modules/*" 2>/dev/null | \
  xargs -I {} basename {} .vue | \
  sort | uniq -c | sort -rn | awk '$1 > 1 {print}'

# Multiple CLAUDE.md files
echo ""
echo "Multiple CLAUDE.md files:"
find "$PROJECT_ROOT" -name "CLAUDE.md"

echo ""
echo "✅ Redundancy Analysis Complete"
