"""
Comprehensive test runner for the Synapse testing suite.
Provides organized test execution, reporting, and coverage analysis.
"""
import sys
import os
import subprocess
import json
import time
from pathlib import Path
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, asdict
from datetime import datetime
import argparse

# Add the project root to the Python path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root / "src"))


@dataclass
class TestResult:
    """Test result data structure."""
    category: str
    name: str
    status: str  # passed, failed, skipped, error
    duration: float
    error_message: Optional[str] = None
    details: Optional[Dict[str, Any]] = None


@dataclass
class TestSuiteResult:
    """Test suite result summary."""
    category: str
    total_tests: int
    passed: int
    failed: int
    skipped: int
    errors: int
    duration: float
    coverage: Optional[float] = None


@dataclass
class TestRunSummary:
    """Overall test run summary."""
    start_time: str
    end_time: str
    total_duration: float
    suite_results: List[TestSuiteResult]
    overall_coverage: Optional[float] = None
    performance_metrics: Optional[Dict[str, Any]] = None


class SynapseTestRunner:
    """Main test runner for Synapse testing suite."""
    
    def __init__(self, project_root: Path):
        self.project_root = project_root
        self.test_dir = project_root / "tests"
        self.results: List[TestResult] = []
        self.suite_results: List[TestSuiteResult] = []
        self.start_time = None
        self.end_time = None
    
    def run_all_tests(self, 
                     categories: Optional[List[str]] = None,
                     coverage: bool = True,
                     parallel: bool = False,
                     verbose: bool = False) -> TestRunSummary:
        """Run all test suites with specified options."""
        
        print("🚀 Starting Synapse Test Suite")
        print("=" * 60)
        
        self.start_time = datetime.now()
        
        # Define test categories and their configurations
        test_categories = {
            "unit": {
                "path": "unit",
                "description": "Unit Tests (Individual Components)",
                "pattern": "test_*.py",
                "timeout": 300,  # 5 minutes
                "critical": True
            },
            "integration": {
                "path": "integration", 
                "description": "Integration Tests (API & Database)",
                "pattern": "test_*.py",
                "timeout": 600,  # 10 minutes
                "critical": True
            },
            "performance": {
                "path": "performance",
                "description": "Performance & Load Tests",
                "pattern": "test_*.py", 
                "timeout": 1800,  # 30 minutes
                "critical": False
            },
            "resilience": {
                "path": "resilience",
                "description": "Error Recovery & Resilience Tests",
                "pattern": "test_*.py",
                "timeout": 900,  # 15 minutes
                "critical": False
            },
            "e2e": {
                "path": "e2e",
                "description": "End-to-End Workflow Tests",
                "pattern": "test_*.py",
                "timeout": 1200,  # 20 minutes
                "critical": True
            }
        }
        
        # Filter categories if specified
        if categories:
            test_categories = {k: v for k, v in test_categories.items() if k in categories}
        
        # Run each test category
        for category, config in test_categories.items():
            print(f"\n📋 Running {config['description']}")
            print("-" * 40)
            
            suite_result = self._run_test_suite(
                category, 
                config,
                coverage=coverage and config.get("critical", False),
                parallel=parallel,
                verbose=verbose
            )
            
            self.suite_results.append(suite_result)
            
            # Print immediate results
            self._print_suite_summary(suite_result)
            
            # Stop on critical failures if specified
            if config.get("critical", False) and suite_result.failed > 0:
                print(f"❌ Critical test failures in {category}. Stopping execution.")
                break
        
        self.end_time = datetime.now()
        
        # Generate final report
        summary = self._generate_summary()
        self._print_final_report(summary)
        
        # Save detailed results
        self._save_results(summary)
        
        return summary
    
    def _run_test_suite(self,
                       category: str, 
                       config: Dict[str, Any],
                       coverage: bool = False,
                       parallel: bool = False,
                       verbose: bool = False) -> TestSuiteResult:
        """Run a specific test suite."""
        
        suite_start = time.time()
        test_path = self.test_dir / config["path"]
        
        if not test_path.exists():
            print(f"⚠️  Test directory {test_path} not found, skipping {category}")
            return TestSuiteResult(
                category=category,
                total_tests=0,
                passed=0,
                failed=0,
                skipped=0,
                errors=0,
                duration=0.0
            )
        
        # Build pytest command
        cmd = self._build_pytest_command(
            test_path,
            category,
            config,
            coverage=coverage,
            parallel=parallel,
            verbose=verbose
        )
        
        try:
            # Run pytest
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=config.get("timeout", 600),
                cwd=self.project_root
            )
            
            # Parse results
            suite_result = self._parse_pytest_output(
                category,
                result,
                time.time() - suite_start
            )
            
            return suite_result
            
        except subprocess.TimeoutExpired:
            print(f"⏰ Test suite {category} timed out after {config.get('timeout', 600)} seconds")
            return TestSuiteResult(
                category=category,
                total_tests=0,
                passed=0,
                failed=0,
                skipped=0,
                errors=1,
                duration=time.time() - suite_start
            )
        
        except Exception as e:
            print(f"❌ Error running {category} tests: {e}")
            return TestSuiteResult(
                category=category,
                total_tests=0,
                passed=0,
                failed=0,
                skipped=0,
                errors=1,
                duration=time.time() - suite_start
            )
    
    def _build_pytest_command(self,
                             test_path: Path,
                             category: str,
                             config: Dict[str, Any],
                             coverage: bool = False,
                             parallel: bool = False,
                             verbose: bool = False) -> List[str]:
        """Build pytest command with appropriate options."""
        
        cmd = ["python", "-m", "pytest"]
        
        # Add test path
        cmd.append(str(test_path))
        
        # Add common options
        cmd.extend([
            "--tb=short",  # Short traceback format
            "--strict-markers",  # Strict marker checking
            "--disable-warnings",  # Disable warnings for cleaner output
        ])
        
        # Add verbosity
        if verbose:
            cmd.append("-v")
        else:
            cmd.append("-q")
        
        # Add coverage if requested
        if coverage:
            cmd.extend([
                "--cov=src",
                "--cov-report=term-missing",
                "--cov-report=html:reports/coverage",
                f"--cov-report=json:reports/coverage-{category}.json"
            ])
        
        # Add parallel execution if requested
        if parallel and category not in ["performance"]:  # Don't parallelize performance tests
            # Determine number of workers
            import multiprocessing
            workers = min(4, multiprocessing.cpu_count())
            cmd.extend(["-n", str(workers)])
        
        # Add category-specific options
        if category == "performance":
            cmd.extend([
                "--benchmark-only",
                "--benchmark-sort=mean",
                f"--benchmark-json=reports/benchmark-{category}.json"
            ])
        
        elif category == "integration":
            cmd.extend([
                "--maxfail=3",  # Stop after 3 failures
            ])
        
        # Add JUnit XML output for CI/CD
        cmd.extend([
            "--junitxml=reports/junit-{}.xml".format(category)
        ])
        
        return cmd
    
    def _parse_pytest_output(self,
                           category: str,
                           result: subprocess.CompletedProcess,
                           duration: float) -> TestSuiteResult:
        """Parse pytest output to extract test results."""
        
        output = result.stdout + result.stderr
        
        # Initialize counters
        total_tests = 0
        passed = 0
        failed = 0
        skipped = 0
        errors = 0
        coverage = None
        
        # Parse pytest summary line
        # Example: "1 failed, 2 passed, 1 skipped in 5.23s"
        lines = output.split('\n')
        for line in lines:
            line = line.strip()
            
            # Look for the summary line
            if ' passed' in line or ' failed' in line or ' skipped' in line:
                if 'failed' in line:
                    try:
                        failed = int(line.split(' failed')[0].split()[-1])
                    except (ValueError, IndexError):
                        pass
                
                if 'passed' in line:
                    try:
                        # Handle "X passed" or "X failed, Y passed"
                        parts = line.split(' passed')[0].split()
                        passed = int(parts[-1])
                    except (ValueError, IndexError):
                        pass
                
                if 'skipped' in line:
                    try:
                        parts = line.split(' skipped')[0].split()
                        skipped = int(parts[-1])
                    except (ValueError, IndexError):
                        pass
            
            # Parse coverage percentage
            if 'TOTAL' in line and '%' in line:
                try:
                    coverage_str = line.split()[-1].replace('%', '')
                    coverage = float(coverage_str) / 100.0
                except (ValueError, IndexError):
                    pass
        
        # Calculate totals
        total_tests = passed + failed + skipped + errors
        
        # If we couldn't parse the output, try alternative methods
        if total_tests == 0 and result.returncode != 0:
            errors = 1
            total_tests = 1
        
        return TestSuiteResult(
            category=category,
            total_tests=total_tests,
            passed=passed,
            failed=failed,
            skipped=skipped,
            errors=errors,
            duration=duration,
            coverage=coverage
        )
    
    def _print_suite_summary(self, result: TestSuiteResult):
        """Print summary for a test suite."""
        total = result.total_tests
        
        if total == 0:
            print("📋 No tests found")
            return
        
        # Status indicator
        if result.failed == 0 and result.errors == 0:
            status_icon = "✅"
            status_color = "green"
        elif result.failed > 0 or result.errors > 0:
            status_icon = "❌"
            status_color = "red"
        else:
            status_icon = "⚠️"
            status_color = "yellow"
        
        print(f"{status_icon} Results: {result.passed}/{total} passed")
        
        if result.failed > 0:
            print(f"   Failed: {result.failed}")
        if result.skipped > 0:
            print(f"   Skipped: {result.skipped}")
        if result.errors > 0:
            print(f"   Errors: {result.errors}")
        
        print(f"   Duration: {result.duration:.2f}s")
        
        if result.coverage is not None:
            print(f"   Coverage: {result.coverage:.1%}")
    
    def _generate_summary(self) -> TestRunSummary:
        """Generate overall test run summary."""
        total_duration = (self.end_time - self.start_time).total_seconds()
        
        # Calculate overall coverage
        coverage_values = [s.coverage for s in self.suite_results if s.coverage is not None]
        overall_coverage = sum(coverage_values) / len(coverage_values) if coverage_values else None
        
        # Generate performance metrics
        performance_metrics = self._generate_performance_metrics()
        
        return TestRunSummary(
            start_time=self.start_time.isoformat(),
            end_time=self.end_time.isoformat(),
            total_duration=total_duration,
            suite_results=self.suite_results,
            overall_coverage=overall_coverage,
            performance_metrics=performance_metrics
        )
    
    def _generate_performance_metrics(self) -> Dict[str, Any]:
        """Generate performance metrics from test results."""
        metrics = {
            "total_suites": len(self.suite_results),
            "total_tests": sum(s.total_tests for s in self.suite_results),
            "total_passed": sum(s.passed for s in self.suite_results),
            "total_failed": sum(s.failed for s in self.suite_results),
            "total_skipped": sum(s.skipped for s in self.suite_results),
            "total_errors": sum(s.errors for s in self.suite_results),
            "success_rate": 0.0,
            "average_duration_per_test": 0.0
        }
        
        if metrics["total_tests"] > 0:
            metrics["success_rate"] = metrics["total_passed"] / metrics["total_tests"]
            
            total_duration = sum(s.duration for s in self.suite_results)
            metrics["average_duration_per_test"] = total_duration / metrics["total_tests"]
        
        return metrics
    
    def _print_final_report(self, summary: TestRunSummary):
        """Print final test report."""
        print("\n" + "=" * 60)
        print("📊 FINAL TEST REPORT")
        print("=" * 60)
        
        metrics = summary.performance_metrics
        
        # Overall status
        if metrics["total_failed"] == 0 and metrics["total_errors"] == 0:
            overall_status = "✅ ALL TESTS PASSED"
        else:
            overall_status = "❌ SOME TESTS FAILED"
        
        print(f"\n{overall_status}")
        
        # Summary statistics
        print(f"\nTest Statistics:")
        print(f"  Total Tests: {metrics['total_tests']}")
        print(f"  Passed: {metrics['total_passed']} ({metrics['success_rate']:.1%})")
        
        if metrics["total_failed"] > 0:
            print(f"  Failed: {metrics['total_failed']}")
        if metrics["total_skipped"] > 0:
            print(f"  Skipped: {metrics['total_skipped']}")
        if metrics["total_errors"] > 0:
            print(f"  Errors: {metrics['total_errors']}")
        
        print(f"\nExecution Time:")
        print(f"  Total Duration: {summary.total_duration:.2f}s")
        print(f"  Average per Test: {metrics['average_duration_per_test']:.2f}s")
        
        if summary.overall_coverage:
            print(f"\nCode Coverage: {summary.overall_coverage:.1%}")
        
        # Suite breakdown
        print(f"\nSuite Breakdown:")
        for suite in summary.suite_results:
            status = "✅" if suite.failed == 0 and suite.errors == 0 else "❌"
            print(f"  {status} {suite.category.title()}: {suite.passed}/{suite.total_tests} passed ({suite.duration:.1f}s)")
        
        print(f"\nReports saved to: {self.project_root / 'reports'}")
        print("=" * 60)
    
    def _save_results(self, summary: TestRunSummary):
        """Save test results to files."""
        reports_dir = self.project_root / "reports"
        reports_dir.mkdir(exist_ok=True)
        
        # Save JSON summary
        summary_file = reports_dir / f"test-summary-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
        with open(summary_file, 'w') as f:
            json.dump(asdict(summary), f, indent=2, default=str)
        
        # Save latest summary
        latest_file = reports_dir / "latest-test-summary.json"
        with open(latest_file, 'w') as f:
            json.dump(asdict(summary), f, indent=2, default=str)
        
        print(f"\n📄 Detailed results saved to: {summary_file}")


def main():
    """Main entry point for test runner."""
    parser = argparse.ArgumentParser(description="Synapse Test Runner")
    
    parser.add_argument(
        "--categories", 
        nargs='+', 
        choices=['unit', 'integration', 'performance', 'resilience', 'e2e'],
        help="Test categories to run (default: all)"
    )
    
    parser.add_argument(
        "--no-coverage",
        action='store_true',
        help="Disable coverage reporting"
    )
    
    parser.add_argument(
        "--parallel",
        action='store_true',
        help="Run tests in parallel where possible"
    )
    
    parser.add_argument(
        "--verbose", "-v",
        action='store_true',
        help="Verbose output"
    )
    
    parser.add_argument(
        "--quick",
        action='store_true',
        help="Run only critical tests (unit + integration)"
    )
    
    args = parser.parse_args()
    
    # Set up project paths
    project_root = Path(__file__).parent.parent.parent
    
    # Determine categories to run
    if args.quick:
        categories = ['unit', 'integration']
    elif args.categories:
        categories = args.categories
    else:
        categories = None  # Run all
    
    # Create and run test suite
    runner = SynapseTestRunner(project_root)
    
    try:
        summary = runner.run_all_tests(
            categories=categories,
            coverage=not args.no_coverage,
            parallel=args.parallel,
            verbose=args.verbose
        )
        
        # Exit with appropriate code
        if summary.performance_metrics["total_failed"] > 0 or summary.performance_metrics["total_errors"] > 0:
            sys.exit(1)
        else:
            sys.exit(0)
            
    except KeyboardInterrupt:
        print("\n⚠️  Test run interrupted by user")
        sys.exit(130)
    
    except Exception as e:
        print(f"\n❌ Test runner error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()