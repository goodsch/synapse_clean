#!/bin/bash
# Run BaseIngester unit tests with coverage

set -e

echo "=========================================="
echo "Running BaseIngester Unit Tests"
echo "=========================================="

# Change to synapse root directory
cd "$(dirname "$0")/../../../../.."

# Activate virtual environment if it exists
if [ -d "src/cortex/venv" ]; then
    source src/cortex/venv/bin/activate
fi

# Run tests with coverage
echo ""
echo "Running tests with pytest..."
python -m pytest tests/unit/cortex/ingestion/test_base_ingester.py \
    -v \
    --tb=short \
    --cov=src.cortex.ingestion.base \
    --cov-report=term-missing \
    --cov-report=html:tests/coverage/base_ingester

# Display results
echo ""
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo "Coverage report generated in: tests/coverage/base_ingester/"
echo ""
echo "To view coverage report:"
echo "  open tests/coverage/base_ingester/index.html"
echo ""
