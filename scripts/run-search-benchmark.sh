#!/bin/bash

###############################################################################
# Fuse.js Search Performance Benchmark Runner
#
# Runs comprehensive performance benchmarks and generates reports
###############################################################################

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
REPORTS_DIR="$PROJECT_ROOT/reports"
BENCHMARK_SCRIPT="$PROJECT_ROOT/tests/performance/fuse-search-benchmark.js"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to check if fuse.js is installed
check_dependencies() {
    print_info "Checking dependencies..."

    if ! npm list fuse.js > /dev/null 2>&1; then
        print_warning "fuse.js not found. Installing..."
        npm install fuse.js --save
        print_success "fuse.js installed"
    else
        print_success "Dependencies OK"
    fi
}

# Function to ensure reports directory exists
setup_reports_dir() {
    if [ ! -d "$REPORTS_DIR" ]; then
        mkdir -p "$REPORTS_DIR"
        print_info "Created reports directory: $REPORTS_DIR"
    fi
}

# Function to run the benchmark
run_benchmark() {
    print_info "Running Fuse.js performance benchmark..."
    echo ""

    node "$BENCHMARK_SCRIPT"

    if [ $? -eq 0 ]; then
        print_success "Benchmark completed successfully"
        return 0
    else
        print_error "Benchmark failed"
        return 1
    fi
}

# Function to display report summary
show_summary() {
    local report_file="$REPORTS_DIR/fuse-search-benchmark-report.json"

    if [ -f "$report_file" ]; then
        print_info "Report Summary:"
        echo ""

        # Extract summary using node
        node -e "
const fs = require('fs');
const report = JSON.parse(fs.readFileSync('$report_file', 'utf8'));

console.log('📊 Performance Summary\\n');
console.log('Timestamp:', report.timestamp);
console.log('Node Version:', report.metadata.nodeVersion);
console.log('Platform:', report.metadata.platform);
console.log('\\n' + '='.repeat(60));

if (report.summary) {
    console.log('\\nOverall Result:', report.summary.allPassed ? '✅ PASSED' : '❌ FAILED');
    console.log('\\nRequirement Results:');
    report.summary.requirements.forEach(req => {
        const status = req.passed ? '✅' : '❌';
        console.log(\`  \${status} \${req.name} (\${req.size} docs): \${req.actual.toFixed(2)}ms / \${req.target}ms\`);
        console.log(\`      P95: \${req.p95.toFixed(2)}ms | P99: \${req.p99.toFixed(2)}ms\`);
    });
}
console.log('\\n' + '='.repeat(60));
        "

        echo ""
        print_info "Full report: $report_file"
    fi
}

# Function to compare with baseline
compare_with_baseline() {
    local report_file="$REPORTS_DIR/fuse-search-benchmark-report.json"
    local baseline_file="$REPORTS_DIR/fuse-search-benchmark-baseline.json"

    if [ -f "$baseline_file" ]; then
        print_info "Comparing with baseline..."

        node -e "
const fs = require('fs');
const current = JSON.parse(fs.readFileSync('$report_file', 'utf8'));
const baseline = JSON.parse(fs.readFileSync('$baseline_file', 'utf8'));

console.log('\\n📈 Performance Comparison\\n');

if (current.summary && baseline.summary) {
    current.summary.requirements.forEach((curr, idx) => {
        const base = baseline.summary.requirements[idx];
        if (base) {
            const diff = ((curr.actual - base.actual) / base.actual) * 100;
            const symbol = diff > 0 ? '📈' : '📉';
            const color = diff > 10 ? '⚠️ ' : diff < -10 ? '✅ ' : '';

            console.log(\`\${color}\${symbol} \${curr.name}:\`);
            console.log(\`   Current: \${curr.actual.toFixed(2)}ms\`);
            console.log(\`   Baseline: \${base.actual.toFixed(2)}ms\`);
            console.log(\`   Diff: \${diff > 0 ? '+' : ''}\${diff.toFixed(1)}%\\n\`);
        }
    });
}
        "
    else
        print_warning "No baseline found. Run with --save-baseline to create one."
    fi
}

# Function to save current report as baseline
save_baseline() {
    local report_file="$REPORTS_DIR/fuse-search-benchmark-report.json"
    local baseline_file="$REPORTS_DIR/fuse-search-benchmark-baseline.json"

    if [ -f "$report_file" ]; then
        cp "$report_file" "$baseline_file"
        print_success "Baseline saved: $baseline_file"
    else
        print_error "No report found to save as baseline"
    fi
}

# Function to display help
show_help() {
    cat << EOF
Fuse.js Search Performance Benchmark Runner

Usage: $0 [OPTIONS]

Options:
    -h, --help              Show this help message
    -b, --save-baseline     Save current results as baseline
    -c, --compare           Compare with baseline
    -s, --summary-only      Show summary from last run without running benchmark
    -q, --quick             Run quick validation (Jest tests only)
    --clean                 Clean up reports directory

Examples:
    $0                      Run full benchmark
    $0 --save-baseline      Run and save as baseline
    $0 --compare            Run and compare with baseline
    $0 --summary-only       Just show last results

EOF
}

# Main execution
main() {
    local save_baseline=false
    local compare=false
    local summary_only=false
    local quick=false
    local clean=false

    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -b|--save-baseline)
                save_baseline=true
                shift
                ;;
            -c|--compare)
                compare=true
                shift
                ;;
            -s|--summary-only)
                summary_only=true
                shift
                ;;
            -q|--quick)
                quick=true
                shift
                ;;
            --clean)
                clean=true
                shift
                ;;
            *)
                print_error "Unknown option: $1"
                show_help
                exit 1
                ;;
        esac
    done

    # Handle clean command
    if [ "$clean" = true ]; then
        if [ -d "$REPORTS_DIR" ]; then
            rm -rf "$REPORTS_DIR"
            print_success "Reports directory cleaned"
        fi
        exit 0
    fi

    # Setup
    setup_reports_dir

    # Handle summary-only mode
    if [ "$summary_only" = true ]; then
        show_summary
        exit 0
    fi

    # Handle quick mode (Jest tests only)
    if [ "$quick" = true ]; then
        print_info "Running quick validation (Jest tests)..."
        npm test tests/performance/fuse-search-benchmark.test.js
        exit $?
    fi

    # Check dependencies
    check_dependencies

    # Run benchmark
    if run_benchmark; then
        echo ""
        show_summary

        # Save baseline if requested
        if [ "$save_baseline" = true ]; then
            echo ""
            save_baseline
        fi

        # Compare with baseline if requested
        if [ "$compare" = true ]; then
            echo ""
            compare_with_baseline
        fi

        exit 0
    else
        exit 1
    fi
}

# Run main function
main "$@"
