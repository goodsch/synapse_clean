#!/bin/bash

# Monitoring Agent - QA & Performance Monitor for Tasks 2 & 6
# Coordinates test execution, performance tracking, and quality gates

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
MONITORING_DIR="$PROJECT_ROOT/tests/monitoring"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Configuration
SLACK_WEBHOOK_STATUS="${SLACK_WEBHOOK_STATUS:-}"
SLACK_WEBHOOK_ALERTS="${SLACK_WEBHOOK_ALERTS:-}"
PLANE_API_URL="${PLANE_API_URL:-http://192.168.86.60:8887}"
PLANE_PROJECT_ID="${PLANE_PROJECT_ID:-67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13}"

# Functions

print_header() {
  echo -e "${CYAN}"
  echo "╔════════════════════════════════════════════════════════╗"
  echo "║        QA & PERFORMANCE MONITORING AGENT              ║"
  echo "║           Tasks 2 & 6 Parallel Execution              ║"
  echo "╚════════════════════════════════════════════════════════╝"
  echo -e "${NC}"
}

post_to_slack() {
  local channel=$1
  local message=$2
  local webhook=$3

  if [ -z "$webhook" ]; then
    echo -e "${YELLOW}⚠️  Slack webhook not configured - skipping notification${NC}"
    return
  fi

  curl -X POST -H 'Content-type: application/json' \
    --data "{\"text\":\"$message\"}" \
    "$webhook" 2>/dev/null || echo -e "${YELLOW}⚠️  Failed to post to Slack${NC}"
}

update_plane_issue() {
  local issue_id=$1
  local comment=$2

  if [ -z "$PLANE_API_KEY" ]; then
    echo -e "${YELLOW}⚠️  Plane API key not configured - skipping update${NC}"
    return
  fi

  echo -e "${BLUE}Updating Plane issue ${issue_id}...${NC}"
  # Implement Plane API call here
  # curl -X POST "${PLANE_API_URL}/api/v1/projects/${PLANE_PROJECT_ID}/issues/${issue_id}/comments" ...
}

run_task2_tests() {
  echo -e "${BLUE}=== Running Task 2 Frontend Tests ===${NC}"
  cd "$PROJECT_ROOT"

  if bash "$MONITORING_DIR/task2-test-suite.sh"; then
    echo -e "${GREEN}✅ Task 2 tests PASSED${NC}"
    return 0
  else
    echo -e "${RED}❌ Task 2 tests FAILED${NC}"
    return 1
  fi
}

run_task6_tests() {
  echo -e "${BLUE}=== Running Task 6 Backend Tests ===${NC}"
  cd "$PROJECT_ROOT"

  if bash "$MONITORING_DIR/task6-test-suite.sh"; then
    echo -e "${GREEN}✅ Task 6 tests PASSED${NC}"
    return 0
  else
    echo -e "${RED}❌ Task 6 tests FAILED${NC}"
    return 1
  fi
}

run_performance_monitoring() {
  echo -e "${BLUE}=== Running Performance Monitoring ===${NC}"
  cd "$PROJECT_ROOT"

  if node "$MONITORING_DIR/qa-monitor.js" check; then
    echo -e "${GREEN}✅ Performance monitoring PASSED${NC}"
    return 0
  else
    echo -e "${RED}❌ Performance monitoring FAILED${NC}"
    return 1
  fi
}

generate_report() {
  local task2_status=$1
  local task6_status=$2
  local perf_status=$3

  echo ""
  echo "╔════════════════════════════════════════════════════════╗"
  echo "║              MONITORING REPORT SUMMARY                 ║"
  echo "╚════════════════════════════════════════════════════════╝"
  echo ""

  echo "Task 2 (Frontend SearchBar):"
  if [ "$task2_status" -eq 0 ]; then
    echo -e "  Status: ${GREEN}✅ PASSED${NC}"
  else
    echo -e "  Status: ${RED}❌ FAILED${NC}"
  fi

  echo ""
  echo "Task 6 (Backend API):"
  if [ "$task6_status" -eq 0 ]; then
    echo -e "  Status: ${GREEN}✅ PASSED${NC}"
  else
    echo -e "  Status: ${RED}❌ FAILED${NC}"
  fi

  echo ""
  echo "Performance Monitoring:"
  if [ "$perf_status" -eq 0 ]; then
    echo -e "  Status: ${GREEN}✅ PASSED${NC}"
  else
    echo -e "  Status: ${RED}❌ FAILED${NC}"
  fi

  echo ""
  echo "Overall Status:"
  if [ "$task2_status" -eq 0 ] && [ "$task6_status" -eq 0 ] && [ "$perf_status" -eq 0 ]; then
    echo -e "  ${GREEN}✅ ALL QUALITY GATES PASSED${NC}"
    echo ""
    return 0
  else
    echo -e "  ${RED}❌ QUALITY GATES FAILED${NC}"
    echo ""
    echo "Action Required:"
    [ "$task2_status" -ne 0 ] && echo "  - Fix Task 2 frontend issues"
    [ "$task6_status" -ne 0 ] && echo "  - Fix Task 6 backend issues"
    [ "$perf_status" -ne 0 ] && echo "  - Address performance bottlenecks"
    echo ""
    return 1
  fi
}

continuous_monitoring() {
  echo -e "${CYAN}Starting continuous monitoring (every 2 hours)...${NC}"
  echo ""

  while true; do
    print_header
    echo "Monitoring cycle started at: $(date)"
    echo ""

    # Run all monitoring tasks
    run_task2_tests
    task2_result=$?

    run_task6_tests
    task6_result=$?

    run_performance_monitoring
    perf_result=$?

    # Generate report
    generate_report $task2_result $task6_result $perf_result
    overall_result=$?

    # Post to Slack
    if [ $overall_result -eq 0 ]; then
      post_to_slack "#synapse-status" \
        "✅ QA Monitoring: All quality gates passed for Tasks 2 & 6" \
        "$SLACK_WEBHOOK_STATUS"
    else
      post_to_slack "#synapse-alerts" \
        "❌ QA Monitoring: Quality gates failed - see reports for details" \
        "$SLACK_WEBHOOK_ALERTS"
    fi

    echo ""
    echo -e "${CYAN}Next check in 2 hours ($(date -d '+2 hours' '+%Y-%m-%d %H:%M:%S'))...${NC}"
    sleep 7200  # 2 hours
  done
}

check_subtask_gate() {
  local task_id=$1
  local subtask_id=$2

  if [ -z "$task_id" ] || [ -z "$subtask_id" ]; then
    echo -e "${RED}Error: Task ID and Subtask ID required${NC}"
    echo "Usage: $0 gate <task_id> <subtask_id>"
    exit 1
  fi

  echo -e "${BLUE}Checking quality gate for Task ${task_id}.${subtask_id}...${NC}"
  echo ""

  cd "$PROJECT_ROOT"

  # Run appropriate test suite based on task
  if [ "$task_id" = "2" ]; then
    run_task2_tests
    test_result=$?
  elif [ "$task_id" = "6" ]; then
    run_task6_tests
    test_result=$?
  else
    echo -e "${RED}Error: Invalid task ID (must be 2 or 6)${NC}"
    exit 1
  fi

  # Run performance monitoring
  run_performance_monitoring
  perf_result=$?

  # Check gate
  if [ $test_result -eq 0 ] && [ $perf_result -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Quality gate PASSED for Task ${task_id}.${subtask_id}${NC}"
    echo "Subtask can be marked complete."
    exit 0
  else
    echo ""
    echo -e "${RED}❌ Quality gate FAILED for Task ${task_id}.${subtask_id}${NC}"
    echo "Fix issues before marking subtask complete."
    exit 1
  fi
}

# Main execution

print_header

case "${1:-}" in
  check)
    echo "Running single monitoring check..."
    echo ""

    run_task2_tests
    task2_result=$?

    run_task6_tests
    task6_result=$?

    run_performance_monitoring
    perf_result=$?

    generate_report $task2_result $task6_result $perf_result
    exit $?
    ;;

  continuous)
    continuous_monitoring
    ;;

  gate)
    check_subtask_gate "${2:-}" "${3:-}"
    ;;

  task2)
    run_task2_tests
    exit $?
    ;;

  task6)
    run_task6_tests
    exit $?
    ;;

  perf)
    run_performance_monitoring
    exit $?
    ;;

  help|--help|-h)
    echo "QA & Performance Monitoring Agent"
    echo ""
    echo "Usage: $0 [command] [options]"
    echo ""
    echo "Commands:"
    echo "  check        - Run single monitoring cycle (all tasks)"
    echo "  continuous   - Run continuous monitoring (every 2 hours)"
    echo "  gate <id> <sub> - Check quality gate for subtask (e.g., gate 2 1)"
    echo "  task2        - Run Task 2 frontend tests only"
    echo "  task6        - Run Task 6 backend tests only"
    echo "  perf         - Run performance monitoring only"
    echo "  help         - Show this help message"
    echo ""
    echo "Environment Variables:"
    echo "  SLACK_WEBHOOK_STATUS  - Slack webhook for status updates"
    echo "  SLACK_WEBHOOK_ALERTS  - Slack webhook for alerts"
    echo "  PLANE_API_KEY         - Plane API key for issue updates"
    echo ""
    exit 0
    ;;

  *)
    echo -e "${RED}Error: Unknown command '${1:-}'${NC}"
    echo "Use '$0 help' for usage information"
    exit 1
    ;;
esac
