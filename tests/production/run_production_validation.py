#!/usr/bin/env python3
"""
Production Validation Test Runner
==================================

Executes comprehensive production validation tests and generates reports.

Usage:
    python run_production_validation.py [--generate-report] [--verbose]
"""

import sys
import subprocess
import json
import argparse
from datetime import datetime
from pathlib import Path


def run_production_tests(verbose=False):
    """Run production validation test suite"""
    print("="*80)
    print("SYNAPSE PRODUCTION VALIDATION")
    print("="*80)
    print(f"Started: {datetime.utcnow().isoformat()}")
    print()

    # Run pytest with production markers
    cmd = [
        'pytest',
        'tests/production/test_production_readiness.py',
        '-v' if verbose else '-q',
        '--tb=short',
        '-m', 'production',
        '--json-report',
        '--json-report-file=tests/production/pytest_report.json'
    ]

    print("Running production validation tests...")
    print(f"Command: {' '.join(cmd)}")
    print()

    result = subprocess.run(cmd, cwd=Path(__file__).parent.parent.parent)

    print()
    print("="*80)
    print(f"Completed: {datetime.utcnow().isoformat()}")
    print("="*80)

    return result.returncode == 0


def generate_report():
    """Generate comprehensive production validation report"""
    print("\nGenerating production validation report...")

    report_path = Path(__file__).parent / 'production_validation_report.json'

    if not report_path.exists():
        print(f"❌ Report file not found: {report_path}")
        print("Run tests first to generate report data.")
        return False

    with open(report_path, 'r') as f:
        report = json.load(f)

    # Calculate summary statistics
    total_tests = sum(
        category['total']
        for category in report['summary'].values()
    )
    passed_tests = sum(
        category['passed']
        for category in report['summary'].values()
    )

    success_rate = (passed_tests / total_tests * 100) if total_tests > 0 else 0

    # Generate markdown report
    markdown_report = f"""# Production Validation Report

**Generated**: {datetime.utcnow().isoformat()}
**System**: Synapse Neural Processing Pipeline
**Version**: 1.0

---

## Executive Summary

**Total Tests**: {total_tests}
**Passed**: {passed_tests} ({success_rate:.1f}%)
**Failed**: {total_tests - passed_tests}

**Production Readiness Score**: {success_rate:.1f}/100

**Grade**: {calculate_grade(success_rate)}

---

## Test Results by Category

### Pipeline Tests
- Total: {report['summary']['pipeline_tests']['total']}
- Passed: {report['summary']['pipeline_tests']['passed']}
- Success Rate: {report['summary']['pipeline_tests']['passed']/report['summary']['pipeline_tests']['total']*100 if report['summary']['pipeline_tests']['total'] > 0 else 0:.1f}%

### Database Tests
- Total: {report['summary']['database_tests']['total']}
- Passed: {report['summary']['database_tests']['passed']}
- Success Rate: {report['summary']['database_tests']['passed']/report['summary']['database_tests']['total']*100 if report['summary']['database_tests']['total'] > 0 else 0:.1f}%

### Knowledge Graph Tests
- Total: {report['summary']['knowledge_graph_tests']['total']}
- Passed: {report['summary']['knowledge_graph_tests']['passed']}
- Success Rate: {report['summary']['knowledge_graph_tests']['passed']/report['summary']['knowledge_graph_tests']['total']*100 if report['summary']['knowledge_graph_tests']['total'] > 0 else 0:.1f}%

### Decay Tests
- Total: {report['summary']['decay_tests']['total']}
- Passed: {report['summary']['decay_tests']['passed']}
- Success Rate: {report['summary']['decay_tests']['passed']/report['summary']['decay_tests']['total']*100 if report['summary']['decay_tests']['total'] > 0 else 0:.1f}%

### Performance Tests
- Total: {report['summary']['performance_tests']['total']}
- Passed: {report['summary']['performance_tests']['passed']}
- Success Rate: {report['summary']['performance_tests']['passed']/report['summary']['performance_tests']['total']*100 if report['summary']['performance_tests']['total'] > 0 else 0:.1f}%

---

## Detailed Test Results

"""

    # Add detailed results for each category
    for category, tests in report['test_results'].items():
        markdown_report += f"### {category.replace('_', ' ').title()}\n\n"
        for test in tests:
            status = "✅" if test['passed'] else "❌"
            markdown_report += f"- {status} **{test['test']}**\n"
            if test.get('details'):
                for key, value in test['details'].items():
                    markdown_report += f"  - {key}: {value}\n"
            markdown_report += "\n"

    # Add recommendations
    markdown_report += """---

## Recommendations

"""

    if success_rate == 100:
        markdown_report += "✅ **System is production ready**. All tests passed. Proceed with deployment.\n"
    elif success_rate >= 90:
        markdown_report += "⚠️ **Minor improvements needed**. Address failing tests before production deployment.\n"
    elif success_rate >= 80:
        markdown_report += "⚠️ **Moderate improvements needed**. Review and fix failing tests. Re-run validation.\n"
    else:
        markdown_report += "❌ **Major improvements needed**. System not ready for production. Address all failures.\n"

    markdown_report += """
---

## Next Steps

1. Review failing tests (if any)
2. Address identified issues
3. Re-run validation suite
4. Update PRODUCTION_VALIDATION_CHECKLIST.md
5. Obtain production deployment approval

---

**Report saved to**: `tests/production/production_validation_report.md`
"""

    # Save markdown report
    md_report_path = Path(__file__).parent / 'production_validation_report.md'
    with open(md_report_path, 'w') as f:
        f.write(markdown_report)

    print(f"✅ Report generated: {md_report_path}")
    print(f"\nProduction Readiness Score: {success_rate:.1f}/100")
    print(f"Grade: {calculate_grade(success_rate)}")

    return True


def calculate_grade(score):
    """Calculate letter grade from score"""
    if score >= 95:
        return "A+ (Production Ready)"
    elif score >= 90:
        return "A (Minor Improvements Needed)"
    elif score >= 85:
        return "B (Moderate Improvements Needed)"
    elif score >= 80:
        return "C (Major Improvements Needed)"
    else:
        return "F (Not Production Ready)"


def main():
    parser = argparse.ArgumentParser(
        description='Run Synapse production validation tests'
    )
    parser.add_argument(
        '--generate-report',
        action='store_true',
        help='Generate production validation report'
    )
    parser.add_argument(
        '--verbose',
        action='store_true',
        help='Verbose test output'
    )

    args = parser.parse_args()

    # Run tests
    success = run_production_tests(verbose=args.verbose)

    # Generate report if requested
    if args.generate_report:
        generate_report()

    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
