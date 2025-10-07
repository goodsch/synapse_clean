#!/bin/bash

# Test script for Readest-Synapse integration

echo "🧠 Starting Synapse Reader Test Environment"
echo "==========================================="

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Synapse backend is running
check_synapse() {
    echo -e "${BLUE}Checking Synapse backend...${NC}"
    if curl -s http://localhost:8080/health > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Synapse backend is running${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠️ Synapse backend not detected${NC}"
        return 1
    fi
}

# Check if Neural API is running
check_neural_api() {
    echo -e "${BLUE}Checking Neural API...${NC}"
    if curl -s http://localhost:8001/health > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Neural API is running${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠️ Neural API not detected${NC}"
        return 1
    fi
}

# Start services if needed
start_services() {
    if ! check_synapse || ! check_neural_api; then
        echo ""
        echo -e "${YELLOW}Starting Synapse services...${NC}"
        cd "$(dirname "$0")/.."
        ./scripts/start-all.sh
        sleep 3
    fi
}

# Open test reader
open_test_reader() {
    echo ""
    echo -e "${BLUE}Opening test reader interface...${NC}"
    
    local TEST_FILE="$(dirname "$0")/../src/readest-integration/test-reader.html"
    
    if [ -f "$TEST_FILE" ]; then
        echo -e "${GREEN}✅ Test reader found${NC}"
        echo ""
        echo "📖 Opening in browser..."
        echo "   File: file://$(realpath "$TEST_FILE")"
        echo ""
        echo "Instructions:"
        echo "1. Click 'Load Sample Document' to load a test document"
        echo "2. Watch the processing pipeline on the left"
        echo "3. See entities highlighted in the text"
        echo "4. Check activity feed on the right"
        echo "5. Toggle neural features in settings panel"
        echo ""
        
        # Try to open in browser based on OS
        if [[ "$OSTYPE" == "darwin"* ]]; then
            open "$TEST_FILE"
        elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
            xdg-open "$TEST_FILE" 2>/dev/null || echo "Please open $TEST_FILE in your browser"
        else
            echo "Please open $TEST_FILE in your browser"
        fi
    else
        echo -e "${YELLOW}⚠️ Test reader file not found${NC}"
        echo "Expected location: $TEST_FILE"
    fi
}

# Main execution
main() {
    echo ""
    start_services
    open_test_reader
    
    echo ""
    echo -e "${GREEN}✅ Test environment ready!${NC}"
    echo ""
    echo "Service URLs:"
    echo "  • Main Server: http://localhost:8080"
    echo "  • Neural API: http://localhost:8001"
    echo "  • Neural API Docs: http://localhost:8001/docs"
    echo ""
    echo "Press Ctrl+C to stop services when done testing"
    echo ""
    
    # Keep script running
    trap "echo ''; echo 'Stopping test environment...'; exit 0" INT
    while true; do
        sleep 1
    done
}

# Run main function
main