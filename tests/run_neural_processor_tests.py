#!/usr/bin/env python3
"""
Neural Processor Test Runner

Comprehensive test execution script for the Synapse Neural Processing System.
Provides various test execution modes and comprehensive reporting.

Usage:
    python run_neural_processor_tests.py [options]
    
Options:
    --mode: Test execution mode (all, unit, integration, performance, edge-cases)
    --coverage: Generate coverage report
    --verbose: Verbose output
    --parallel: Run tests in parallel
    --benchmark: Run performance benchmarks
    --report: Generate detailed HTML report
"""

import argparse
import asyncio
import os
import sys
import subprocess
import time
from pathlib import Path
from typing import List, Dict, Any
import json

# Add src to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent / 'src'))

class NeuralProcessorTestRunner:
    """Comprehensive test runner for neural processor tests"""
    
    def __init__(self, test_dir: Path = None):
        self.test_dir = test_dir or Path(__file__).parent
        self.reports_dir = self.test_dir / "reports"
        self.reports_dir.mkdir(exist_ok=True)
        
        self.test_categories = {
            'unit': [
                'tests/test_neural_processor.py::TestNeuralEngine',
                'tests/test_neural_processor.py::TestPathwayManager::test_pathway_creation_and_indexing',
                'tests/test_neural_processor.py::TestPathwayManager::test_pathway_activation_and_strengthening',
                'tests/test_neural_processor.py::TestPathwayManager::test_all_relationship_types',
                'tests/test_neural_processor.py::TestPathwayManager::test_decay_calculations',
            ],
            'integration': [
                'tests/test_neural_processor.py::TestTextPipeline',
                'tests/test_neural_processor.py::TestNeuralEngine::test_process_content_6_layer_architecture',
                'tests/test_neural_processor.py::TestPathwayManager::test_memory_consolidation',
                'tests/test_neural_processor.py::TestPathwayManager::test_state_persistence',
            ],
            'performance': [
                'tests/test_neural_processor.py::TestPerformanceAndLoad',
            ],
            'edge_cases': [
                'tests/test_neural_processor.py::TestEdgeCasesAndErrors',
            ],
            'pathway_specific': [
                'tests/test_neural_processor.py::TestPathwayManager',
            ],
            'neural_engine_specific': [
                'tests/test_neural_processor.py::TestNeuralEngine',
            ],
            'pipeline_specific': [
                'tests/test_neural_processor.py::TestTextPipeline',
            ]
        }
    
    def run_command(self, command: List[str], capture_output: bool = True) -> subprocess.CompletedProcess:
        """Execute command and return result"""
        print(f"Executing: {' '.join(command)}")
        
        try:
            result = subprocess.run(
                command,
                cwd=self.test_dir.parent,
                capture_output=capture_output,
                text=True,
                timeout=600  # 10 minute timeout
            )
            return result
        except subprocess.TimeoutExpired:
            print("Command timed out after 10 minutes")
            raise
        except Exception as e:
            print(f"Command failed: {e}")
            raise
    
    def install_dependencies(self, requirements_file: str = "tests/neural-processor/requirements-test.txt"):
        """Install test dependencies"""
        print("Installing test dependencies...")
        
        requirements_path = self.test_dir.parent / requirements_file
        if not requirements_path.exists():
            print(f"Requirements file not found: {requirements_path}")
            return False
        
        try:
            result = self.run_command([
                sys.executable, "-m", "pip", "install", "-r", str(requirements_path)
            ])
            
            if result.returncode == 0:
                print("Dependencies installed successfully")
                return True
            else:
                print(f"Failed to install dependencies: {result.stderr}")
                return False
        except Exception as e:
            print(f"Error installing dependencies: {e}")
            return False
    
    def run_tests(self, 
                  mode: str = "all",
                  coverage: bool = False,
                  verbose: bool = False,
                  parallel: bool = False,
                  benchmark: bool = False,
                  markers: List[str] = None) -> Dict[str, Any]:
        """Run tests with specified options"""
        
        # Build pytest command
        cmd = [sys.executable, "-m", "pytest"]
        
        # Add test paths based on mode
        if mode == "all":
            cmd.append("tests/test_neural_processor.py")
        elif mode in self.test_categories:
            cmd.extend(self.test_categories[mode])
        else:
            cmd.append(f"tests/test_neural_processor.py::{mode}")
        
        # Add options
        if coverage:
            cmd.extend([
                "--cov=src/neural_processor",
                "--cov-report=term-missing",
                "--cov-report=html:tests/neural-processor/htmlcov",
                "--cov-report=json:tests/neural-processor/coverage.json"
            ])
        
        if verbose:
            cmd.append("-v")
        else:
            cmd.append("-q")
        
        if parallel:
            cmd.extend(["-n", "auto"])
        
        if benchmark:
            cmd.append("--benchmark-only")
        
        if markers:
            for marker in markers:
                cmd.extend(["-m", marker])
        
        # Additional pytest options
        cmd.extend([
            "--tb=short",
            "--durations=10",
            "--color=yes",
            f"--junitxml={self.reports_dir}/junit.xml",
            f"--html={self.reports_dir}/report.html",
            "--self-contained-html"
        ])
        
        # Execute tests
        start_time = time.time()
        result = self.run_command(cmd, capture_output=False)
        execution_time = time.time() - start_time
        
        # Parse results
        test_results = {
            'mode': mode,
            'return_code': result.returncode,
            'execution_time': execution_time,
            'success': result.returncode == 0,
            'coverage_enabled': coverage,
            'parallel_enabled': parallel,
            'benchmark_enabled': benchmark
        }
        
        return test_results
    
    def generate_summary_report(self, results: List[Dict[str, Any]]):
        """Generate comprehensive test summary report"""
        
        summary = {
            'test_execution_summary': {
                'total_runs': len(results),
                'successful_runs': len([r for r in results if r['success']]),
                'failed_runs': len([r for r in results if not r['success']]),
                'total_execution_time': sum(r['execution_time'] for r in results)
            },
            'results_by_mode': results,
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'environment': {
                'python_version': sys.version,
                'platform': sys.platform,
                'working_directory': str(Path.cwd())
            }
        }
        
        # Save summary report
        report_file = self.reports_dir / f"test_summary_{int(time.time())}.json"
        with open(report_file, 'w') as f:
            json.dump(summary, f, indent=2, default=str)
        
        print(f"\nTest Summary Report saved to: {report_file}")
        print(f"Total runs: {summary['test_execution_summary']['total_runs']}")
        print(f"Successful: {summary['test_execution_summary']['successful_runs']}")
        print(f"Failed: {summary['test_execution_summary']['failed_runs']}")
        print(f"Total execution time: {summary['test_execution_summary']['total_execution_time']:.2f}s")
        
        return summary
    
    def run_comprehensive_test_suite(self, 
                                    install_deps: bool = True,
                                    coverage: bool = True,
                                    verbose: bool = False,
                                    parallel: bool = False) -> Dict[str, Any]:
        """Run comprehensive test suite covering all aspects"""
        
        print("=" * 80)
        print("SYNAPSE NEURAL PROCESSOR - COMPREHENSIVE TEST SUITE")
        print("=" * 80)
        
        if install_deps:
            if not self.install_dependencies():
                print("Failed to install dependencies. Continuing with existing environment...")
        
        results = []
        
        # Test categories to run
        test_modes = [
            ('unit', 'Unit Tests - Individual Component Testing'),
            ('integration', 'Integration Tests - Component Interaction'),
            ('performance', 'Performance Tests - Load and Scalability'),
            ('edge_cases', 'Edge Cases - Error Handling and Limits'),
            ('pathway_specific', 'Pathway Manager - Comprehensive Testing'),
            ('neural_engine_specific', 'Neural Engine - Core Processing'),
            ('pipeline_specific', 'Text Pipeline - End-to-End Processing')
        ]
        
        for mode, description in test_modes:
            print(f"\n{'-' * 60}")
            print(f"Running {description}")
            print(f"{'-' * 60}")
            
            try:
                result = self.run_tests(
                    mode=mode,
                    coverage=coverage and mode == 'integration',  # Only generate coverage for integration
                    verbose=verbose,
                    parallel=parallel and mode in ['unit', 'performance']  # Parallel for safe modes
                )
                results.append(result)
                
                if result['success']:
                    print(f"✓ {description} - PASSED ({result['execution_time']:.2f}s)")
                else:
                    print(f"✗ {description} - FAILED ({result['execution_time']:.2f}s)")
                    
            except Exception as e:
                print(f"✗ {description} - ERROR: {e}")
                results.append({
                    'mode': mode,
                    'success': False,
                    'error': str(e),
                    'execution_time': 0
                })
        
        # Generate summary report
        summary = self.generate_summary_report(results)
        
        print(f"\n{'=' * 80}")
        print("TEST SUITE EXECUTION COMPLETE")
        print(f"{'=' * 80}")
        
        return summary
    
    def run_specific_test_patterns(self, patterns: List[str], **kwargs):
        """Run tests matching specific patterns"""
        for pattern in patterns:
            print(f"\nRunning tests matching pattern: {pattern}")
            result = self.run_tests(
                mode=pattern,
                **kwargs
            )
            if not result['success']:
                print(f"Pattern {pattern} failed with return code {result['return_code']}")
    
    def validate_test_environment(self) -> bool:
        """Validate test environment is properly set up"""
        print("Validating test environment...")
        
        # Check required files exist
        required_files = [
            self.test_dir.parent / 'src' / 'neural_processor',
            self.test_dir / 'test_neural_processor.py',
            self.test_dir / 'neural-processor' / 'conftest.py',
            self.test_dir / 'neural-processor' / 'test_fixtures.py'
        ]
        
        missing_files = [f for f in required_files if not f.exists()]
        if missing_files:
            print("Missing required files:")
            for f in missing_files:
                print(f"  - {f}")
            return False
        
        # Check Python version
        if sys.version_info < (3, 8):
            print(f"Python 3.8+ required, found {sys.version}")
            return False
        
        print("Test environment validation passed")
        return True


def main():
    """Main entry point for test runner"""
    parser = argparse.ArgumentParser(
        description="Neural Processor Test Runner",
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    
    parser.add_argument(
        '--mode', 
        choices=['all', 'unit', 'integration', 'performance', 'edge_cases', 
                'pathway_specific', 'neural_engine_specific', 'pipeline_specific'],
        default='all',
        help='Test execution mode'
    )
    
    parser.add_argument(
        '--coverage',
        action='store_true',
        help='Generate coverage report'
    )
    
    parser.add_argument(
        '--verbose',
        action='store_true', 
        help='Verbose output'
    )
    
    parser.add_argument(
        '--parallel',
        action='store_true',
        help='Run tests in parallel'
    )
    
    parser.add_argument(
        '--benchmark',
        action='store_true',
        help='Run performance benchmarks only'
    )
    
    parser.add_argument(
        '--no-install',
        action='store_true',
        help='Skip dependency installation'
    )
    
    parser.add_argument(
        '--validate-only',
        action='store_true',
        help='Only validate test environment'
    )
    
    parser.add_argument(
        '--markers',
        nargs='+',
        help='Pytest markers to filter tests (e.g., --markers slow integration)'
    )
    
    parser.add_argument(
        '--patterns',
        nargs='+',
        help='Specific test patterns to run'
    )
    
    args = parser.parse_args()
    
    # Initialize test runner
    runner = NeuralProcessorTestRunner()
    
    # Validate environment
    if not runner.validate_test_environment():
        sys.exit(1)
    
    if args.validate_only:
        print("Environment validation complete")
        sys.exit(0)
    
    try:
        if args.patterns:
            # Run specific patterns
            runner.run_specific_test_patterns(
                args.patterns,
                coverage=args.coverage,
                verbose=args.verbose,
                parallel=args.parallel,
                benchmark=args.benchmark,
                markers=args.markers
            )
        elif args.mode == 'all':
            # Run comprehensive suite
            summary = runner.run_comprehensive_test_suite(
                install_deps=not args.no_install,
                coverage=args.coverage,
                verbose=args.verbose,
                parallel=args.parallel
            )
            
            # Exit with error code if any tests failed
            if summary['test_execution_summary']['failed_runs'] > 0:
                sys.exit(1)
        else:
            # Run specific mode
            result = runner.run_tests(
                mode=args.mode,
                coverage=args.coverage,
                verbose=args.verbose,
                parallel=args.parallel,
                benchmark=args.benchmark,
                markers=args.markers
            )
            
            if not result['success']:
                sys.exit(result['return_code'])
    
    except KeyboardInterrupt:
        print("\nTest execution interrupted by user")
        sys.exit(130)
    except Exception as e:
        print(f"Test execution failed: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()