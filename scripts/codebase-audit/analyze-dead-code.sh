#!/bin/bash
# Dead Code Analysis - Find unused symbols and orphaned files

PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

echo "🔍 Dead Code Analysis"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Find potentially unused JavaScript files
echo ""
echo "JavaScript files not imported anywhere:"
cd "$PROJECT_ROOT"
for file in $(find src -name "*.js" -not -path "*/node_modules/*" -not -path "*/dist/*" -not -path "*/build/*"); do
  filename=$(basename "$file" .js)
  # Check if file is referenced in other files
  grep_count=$(grep -r "import.*$filename" src --include="*.js" --include="*.vue" 2>/dev/null | wc -l)
  require_count=$(grep -r "require.*$filename" src --include="*.js" 2>/dev/null | wc -l)
  total=$((grep_count + require_count))
  if [ $total -eq 0 ]; then
    echo "$file (no imports found)"
  fi
done

# Find unused Vue components
echo ""
echo "Vue components not referenced:"
for file in $(find src -name "*.vue" -not -path "*/node_modules/*"); do
  filename=$(basename "$file" .vue)
  # Check if component is imported
  grep_count=$(grep -r "$filename" src --include="*.js" --include="*.vue" --include="*.ts" 2>/dev/null | grep -v "^$file:" | wc -l)
  if [ $grep_count -eq 0 ]; then
    echo "$file (not referenced)"
  fi
done

# Find test files without corresponding source
echo ""
echo "Test files with no corresponding source:"
for test_file in $(find src -name "*.test.js" -o -name "*.spec.js" 2>/dev/null); do
  source_file="${test_file%.test.js}.js"
  source_file="${source_file%.spec.js}.js"
  if [ ! -f "$source_file" ]; then
    echo "$test_file → missing $source_file"
  fi
done

# Unused Python modules
echo ""
echo "Python files with zero imports:"
for file in $(find src -name "*.py" -not -path "*/__pycache__/*" -not -path "*/venv/*" 2>/dev/null); do
  filename=$(basename "$file" .py)
  if [ "$filename" != "__init__" ]; then
    import_count=$(grep -r "from.*$filename import\|import.*$filename" src --include="*.py" 2>/dev/null | grep -v "^$file:" | wc -l)
    if [ $import_count -eq 0 ]; then
      echo "$file (no imports)"
    fi
  fi
done

echo ""
echo "✅ Dead Code Analysis Complete"
