#!/bin/bash
# Audit Orchestrator - Execute all analysis phases and generate reports

set -e

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
AUDIT_DIR="/home/chris/dev/projects/claude/synapse/.audit-reports"
SCRIPT_DIR="/home/chris/dev/projects/claude/synapse/scripts/codebase-audit"
PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"

# Create output files
RAW_OUTPUT="$AUDIT_DIR/audit-raw-$TIMESTAMP.txt"
JSON_OUTPUT="$AUDIT_DIR/audit-$TIMESTAMP.json"
CLEANUP_PLAN="$AUDIT_DIR/cleanup-plan-$TIMESTAMP.md"
SUMMARY="$AUDIT_DIR/summary-$TIMESTAMP.md"

echo "🚀 Codebase Audit Orchestrator"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Timestamp: $TIMESTAMP"
echo "Output directory: $AUDIT_DIR"
echo ""

# Make scripts executable
chmod +x "$SCRIPT_DIR"/*.sh

# Execute all analysis phases in parallel and aggregate output
{
  echo "════════════════════════════════════════════════════════"
  echo "COMPREHENSIVE CODEBASE AUDIT - $TIMESTAMP"
  echo "════════════════════════════════════════════════════════"
  echo ""

  # Phase 1: Discovery
  bash "$SCRIPT_DIR/comprehensive-audit.sh"
  echo ""

  # Phase 2: Parallel Deep Analysis (6 agents)
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "📊 PHASE 2: DEEP ANALYSIS (6 Parallel Agents)"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""

  # Agent 1: Dead Code Detective
  bash "$SCRIPT_DIR/analyze-dead-code.sh" &
  PID1=$!

  # Agent 2: Redundancy Hunter
  bash "$SCRIPT_DIR/find-redundancy.sh" &
  PID2=$!

  # Agent 3: Dependency Auditor
  bash "$SCRIPT_DIR/audit-dependencies.sh" &
  PID3=$!

  # Agent 4: Documentation Curator
  bash "$SCRIPT_DIR/analyze-documentation.sh" &
  PID4=$!

  # Agent 5: Configuration Analyst
  bash "$SCRIPT_DIR/analyze-configuration.sh" &
  PID5=$!

  # Wait for all parallel agents
  wait $PID1
  wait $PID2
  wait $PID3
  wait $PID4
  wait $PID5

  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "✅ All analysis agents completed"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

} | tee "$RAW_OUTPUT"

echo ""
echo "📄 Raw audit output saved to: $RAW_OUTPUT"

# Generate JSON report
echo ""
echo "📊 Generating structured JSON report..."
node "$SCRIPT_DIR/generate-audit-json.js" "$RAW_OUTPUT" "$JSON_OUTPUT"

# Generate cleanup plan
echo "📋 Generating cleanup plan..."
node "$SCRIPT_DIR/generate-cleanup-plan.js" "$JSON_OUTPUT" "$CLEANUP_PLAN"

# Generate summary
echo "📝 Generating executive summary..."
node "$SCRIPT_DIR/generate-summary.js" "$JSON_OUTPUT" "$SUMMARY"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ AUDIT COMPLETE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📦 Deliverables:"
echo "  1. Raw Output:    $RAW_OUTPUT"
echo "  2. JSON Report:   $JSON_OUTPUT"
echo "  3. Cleanup Plan:  $CLEANUP_PLAN"
echo "  4. Summary:       $SUMMARY"
echo ""
echo "🔍 Next Steps:"
echo "  1. Review summary:        cat $SUMMARY"
echo "  2. Review cleanup plan:   cat $CLEANUP_PLAN"
echo "  3. Execute cleanup:       Follow P1 recommendations in cleanup plan"
echo ""
