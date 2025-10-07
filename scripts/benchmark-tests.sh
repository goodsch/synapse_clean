#!/bin/bash
# Test execution performance benchmarking script
# Compares sequential vs parallel execution times

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}=== Test Execution Performance Benchmark ===${NC}\n"

# Create results directory
mkdir -p .benchmark-results

# Benchmark 1: Sequential execution (baseline)
echo -e "${YELLOW}Benchmark 1: Sequential execution (baseline)${NC}"
start_time=$(date +%s)

pytest tests/ -m "unit and not slow" --maxfail=5 -q 2>&1 | tee .benchmark-results/sequential.log

end_time=$(date +%s)
sequential_time=$((end_time - start_time))
echo -e "${GREEN}Sequential execution time: ${sequential_time}s${NC}\n"

# Benchmark 2: Parallel execution with 2 workers
echo -e "${YELLOW}Benchmark 2: Parallel execution (2 workers)${NC}"
start_time=$(date +%s)

pytest tests/ -m "unit and not slow" -n 2 --dist loadscope --maxfail=5 -q 2>&1 | tee .benchmark-results/parallel-2.log

end_time=$(date +%s)
parallel_2_time=$((end_time - start_time))
improvement_2=$((sequential_time - parallel_2_time))
speedup_2=$(echo "scale=2; $sequential_time / $parallel_2_time" | bc)
echo -e "${GREEN}Parallel (2 workers) time: ${parallel_2_time}s (${improvement_2}s faster, ${speedup_2}x speedup)${NC}\n"

# Benchmark 3: Parallel execution with auto workers
echo -e "${YELLOW}Benchmark 3: Parallel execution (auto workers)${NC}"
start_time=$(date +%s)

pytest tests/ -m "unit and not slow" -n auto --dist loadscope --maxfail=5 -q 2>&1 | tee .benchmark-results/parallel-auto.log

end_time=$(date +%s)
parallel_auto_time=$((end_time - start_time))
improvement_auto=$((sequential_time - parallel_auto_time))
speedup_auto=$(echo "scale=2; $sequential_time / $parallel_auto_time" | bc)
echo -e "${GREEN}Parallel (auto workers) time: ${parallel_auto_time}s (${improvement_auto}s faster, ${speedup_auto}x speedup)${NC}\n"

# Benchmark 4: Parallel with test result caching
echo -e "${YELLOW}Benchmark 4: Parallel with caching (re-run)${NC}"
start_time=$(date +%s)

pytest tests/ -m "unit and not slow" -n auto --dist loadscope --lf --ff --maxfail=5 -q 2>&1 | tee .benchmark-results/parallel-cached.log

end_time=$(date +%s)
cached_time=$((end_time - start_time))
improvement_cached=$((sequential_time - cached_time))
speedup_cached=$(echo "scale=2; $sequential_time / $cached_time" | bc)
echo -e "${GREEN}Parallel with caching time: ${cached_time}s (${improvement_cached}s faster, ${speedup_cached}x speedup)${NC}\n"

# Generate summary report
echo -e "${BLUE}=== Performance Summary ===${NC}"
cat > .benchmark-results/summary.txt << EOF
Test Execution Performance Benchmark Results
=============================================

Execution Times:
- Sequential (baseline):     ${sequential_time}s
- Parallel (2 workers):      ${parallel_2_time}s
- Parallel (auto workers):   ${parallel_auto_time}s
- Parallel with caching:     ${cached_time}s

Performance Improvements:
- 2 workers speedup:         ${speedup_2}x
- Auto workers speedup:      ${speedup_auto}x
- With caching speedup:      ${speedup_cached}x

Time Saved:
- 2 workers:                 ${improvement_2}s
- Auto workers:              ${improvement_auto}s
- With caching:              ${improvement_cached}s

System Information:
- CPU cores:                 $(nproc)
- Python version:            $(python --version)
- Pytest version:            $(pytest --version | head -1)
- Timestamp:                 $(date)
EOF

cat .benchmark-results/summary.txt
echo ""
echo -e "${GREEN}✓ Benchmark complete! Results saved to .benchmark-results/${NC}"
