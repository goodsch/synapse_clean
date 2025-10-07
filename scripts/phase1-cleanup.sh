#!/bin/bash
# Phase 1 Cleanup Script - Synapse Codebase Audit
# Estimated time: 15-20 minutes
# Estimated savings: 0.15-0.3 GB
# Risk level: Low (all regenerable files)

set -e  # Exit on error

cd /home/chris/dev/projects/claude/synapse

echo "🧹 Synapse Codebase Cleanup - Phase 1"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Estimated time: 15-20 minutes"
echo "Estimated savings: 0.15-0.3 GB"
echo "Risk level: ✅ Low (all files regenerable)"
echo ""

# Checkpoint
echo "📸 Creating Git checkpoint..."
git add -A 2>/dev/null || true
git commit -m "Checkpoint before Phase 1 cleanup" 2>/dev/null || echo "Nothing to commit"
echo ""

# Get baseline size
echo "📏 Measuring repository size..."
BEFORE=$(du -sh . 2>/dev/null | awk '{print $1}')
BEFORE_BYTES=$(du -sb . 2>/dev/null | awk '{print $1}')
echo "   Repository size before cleanup: $BEFORE"
echo ""

# Task 1: Delete __pycache__
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1️⃣  Deleting Python cache directories..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
PYCACHE_COUNT=$(find . -type d -name "__pycache__" 2>/dev/null | wc -l)
if [ $PYCACHE_COUNT -gt 0 ]; then
  echo "   Found $PYCACHE_COUNT __pycache__ directories:"
  find . -type d -name "__pycache__" 2>/dev/null | head -10 | sed 's/^/     /'
  if [ $PYCACHE_COUNT -gt 10 ]; then
    echo "     ... and $((PYCACHE_COUNT - 10)) more"
  fi
  echo ""
  echo "   Deleting..."
  find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
  echo "   ✅ Deleted $PYCACHE_COUNT __pycache__ directories"
else
  echo "   ✅ No __pycache__ directories found (already clean)"
fi
echo ""

# Task 2: Analyze node_modules
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "2️⃣  Analyzing node_modules locations..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
NODEMOD_LOCATIONS=$(find . -type d -name "node_modules" -not -path "*/node_modules/*" 2>/dev/null | sort)
NODEMOD_COUNT=$(echo "$NODEMOD_LOCATIONS" | grep -c "node_modules" || echo "0")

if [ $NODEMOD_COUNT -gt 0 ]; then
  echo "   Found $NODEMOD_COUNT node_modules directories:"
  echo "$NODEMOD_LOCATIONS" | sed 's/^/     /'
  echo ""

  # Calculate sizes
  echo "   Calculating sizes..."
  while IFS= read -r dir; do
    if [ -d "$dir" ]; then
      size=$(du -sh "$dir" 2>/dev/null | awk '{print $1}')
      echo "     $dir → $size"
    fi
  done <<< "$NODEMOD_LOCATIONS"
  echo ""

  if [ $NODEMOD_COUNT -eq 2 ]; then
    echo "   ✅ Count is healthy (2 expected: root + neurogarden)"
    echo "   ℹ️  No action needed"
  elif [ $NODEMOD_COUNT -gt 2 ]; then
    echo "   ⚠️  More than 2 found - manual review recommended"
    echo ""
    echo "   Expected locations:"
    echo "     • ./node_modules (root dependencies)"
    echo "     • ./src/neurogarden/node_modules (frontend)"
    echo ""
    echo "   Unexpected locations should be investigated:"
    while IFS= read -r dir; do
      if [[ ! "$dir" =~ ^\.\/node_modules$ ]] && [[ ! "$dir" =~ ^\.\/src\/neurogarden\/node_modules$ ]]; then
        echo "     ⚠️  $dir"
        echo "        To delete: rm -rf $dir"
        echo "        To verify: cat $(dirname $dir)/package.json"
      fi
    done <<< "$NODEMOD_LOCATIONS"
    echo ""
    echo "   📋 Manual action required - review and delete duplicates"
  elif [ $NODEMOD_COUNT -eq 1 ]; then
    echo "   ⚠️  Only 1 found - NeuroGarden may need: cd src/neurogarden && npm install"
  fi
else
  echo "   ⚠️  No node_modules found - run: npm install"
fi
echo ""

# Task 3: Archive markdown files
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "3️⃣  Archiving root markdown files..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Create archive directories
mkdir -p docs/archive/session-summaries
mkdir -p docs/archive/temp-reports

# Count files before
MD_BEFORE=$(find . -maxdepth 1 -name "*.md" 2>/dev/null | wc -l)
echo "   Root markdown files before: $MD_BEFORE"

if [ $MD_BEFORE -gt 0 ]; then
  echo "   Current root .md files:"
  find . -maxdepth 1 -name "*.md" 2>/dev/null | sort | sed 's/^/     /'
  echo ""
fi

# Archive old session summaries (>7 days old)
SESSION_COUNT=$(find . -maxdepth 1 -name "SESSION_SUMMARY*.md" -mtime +7 2>/dev/null | wc -l)
if [ $SESSION_COUNT -gt 0 ]; then
  echo "   Archiving $SESSION_COUNT old session summaries (>7 days)..."
  find . -maxdepth 1 -name "SESSION_SUMMARY*.md" -mtime +7 \
    -exec mv {} docs/archive/session-summaries/ \; 2>/dev/null || true
fi

# Archive temp report files
TEMP_REPORT_COUNT=0
for pattern in "LIBRARY_UI*.md" "PDF_TEST*.md" "*_REPORT*.md"; do
  count=$(find . -maxdepth 1 -name "$pattern" 2>/dev/null | wc -l)
  if [ $count -gt 0 ]; then
    TEMP_REPORT_COUNT=$((TEMP_REPORT_COUNT + count))
    find . -maxdepth 1 -name "$pattern" \
      -exec mv {} docs/archive/temp-reports/ \; 2>/dev/null || true
  fi
done

if [ $TEMP_REPORT_COUNT -gt 0 ]; then
  echo "   Archived $TEMP_REPORT_COUNT temporary report files"
fi

# Count files after
MD_AFTER=$(find . -maxdepth 1 -name "*.md" 2>/dev/null | wc -l)
MD_ARCHIVED=$((MD_BEFORE - MD_AFTER))

echo "   Root markdown files after: $MD_AFTER"
echo "   Total archived: $MD_ARCHIVED files"

if [ $MD_AFTER -lt 15 ]; then
  echo "   ✅ Root markdown count is healthy (<15 files)"
else
  echo "   ⚠️  Still have many root .md files - consider further cleanup"
fi
echo ""

# Task 4: Test build
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "4️⃣  Testing build..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "   Running: npm run build"
if npm run build > /tmp/phase1-build.log 2>&1; then
  echo "   ✅ Build successful"
else
  echo "   ❌ Build failed - see /tmp/phase1-build.log"
  echo "   Rolling back..."
  git reset --hard HEAD
  exit 1
fi
echo ""

# Get final size
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Calculating savings..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
AFTER=$(du -sh . 2>/dev/null | awk '{print $1}')
AFTER_BYTES=$(du -sb . 2>/dev/null | awk '{print $1}')
SAVED_BYTES=$((BEFORE_BYTES - AFTER_BYTES))
SAVED_GB=$(echo "scale=2; $SAVED_BYTES / 1073741824" | bc)

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Phase 1 Cleanup Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📊 Results Summary:"
echo "   Repository size before: $BEFORE"
echo "   Repository size after:  $AFTER"
if [ $SAVED_BYTES -gt 0 ]; then
  echo "   Disk space saved:       ${SAVED_GB} GB ($SAVED_BYTES bytes)"
else
  echo "   Disk space saved:       Minimal (cache was already clean)"
fi
echo ""
echo "   Python cache deleted:   $PYCACHE_COUNT directories"
echo "   Markdown files archived: $MD_ARCHIVED files"
echo "   node_modules instances: $NODEMOD_COUNT"
echo ""
echo "🔍 Next Steps:"
echo "   1. Review node_modules count above"
if [ $NODEMOD_COUNT -gt 2 ]; then
  echo "      ⚠️  Manual cleanup needed for extra node_modules"
fi
echo "   2. Run tests: npm test"
echo "   3. Verify services: npm run health"
echo "   4. Commit cleanup:"
echo "      git add -A"
echo "      git commit -m 'Phase 1 cleanup: Remove cache, archive sessions'"
echo "   5. Review Phase 2 plan: .audit-reports/cleanup-plan-20251002.md"
echo ""
echo "📂 Archived files location:"
echo "   • Session summaries: docs/archive/session-summaries/"
echo "   • Temp reports:      docs/archive/temp-reports/"
echo ""
echo "📋 Audit reports:"
echo "   • Summary:           .audit-reports/summary-20251002.md"
echo "   • Detailed audit:    .audit-reports/audit-20251002-comprehensive.md"
echo "   • Cleanup plan:      .audit-reports/cleanup-plan-20251002.md"
echo ""
echo "🎉 Celebrate in #synapse-wins Slack channel!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
