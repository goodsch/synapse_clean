#!/bin/bash

# Cortex Build Status Checker
# Monitors the Cortex Docker build progress and reports status

BUILD_LOG="/tmp/cortex-build.log"
BUILD_PID=263643

echo "============================================"
echo "  Cortex API Build Status Checker"
echo "============================================"
echo ""

# Check if build process is still running
if ps -p $BUILD_PID > /dev/null 2>&1; then
    echo "✅ Build Process: RUNNING (PID: $BUILD_PID)"
    echo ""

    echo "📊 Recent Progress:"
    echo "-------------------"
    tail -20 "$BUILD_LOG" | grep -E "(DONE|downloading|Downloading|Installing|CACHED|exporting)" | tail -10
    echo ""

    echo "⏱️  Build still in progress..."
    echo ""
    echo "Monitor live with: tail -f $BUILD_LOG"

else
    echo "✅ Build Process: COMPLETED"
    echo ""

    # Check for errors
    if grep -q "ERROR" "$BUILD_LOG"; then
        echo "❌ BUILD FAILED - Errors detected:"
        echo "-----------------------------------"
        grep "ERROR" "$BUILD_LOG" | tail -5
        echo ""
        echo "View full log: cat $BUILD_LOG"
        exit 1
    fi

    # Check if image was created
    IMAGE_EXISTS=$(docker images | grep -c "synapse.*cortex")

    if [ "$IMAGE_EXISTS" -gt 0 ]; then
        echo "✅ Docker Image: CREATED"
        echo ""
        docker images | grep -E "(REPOSITORY|synapse.*cortex)"
        echo ""
        echo "🚀 Ready to Deploy!"
        echo ""
        echo "Deploy with:"
        echo "  cd /home/chris/dev/projects/claude/synapse"
        echo "  docker-compose -f docker-compose.prod.yml up -d cortex"
        echo ""
        echo "Monitor deployment:"
        echo "  docker logs -f synapse-cortex"
        echo ""
        echo "Test health:"
        echo "  curl http://localhost:8000/health"
    else
        echo "⚠️  Docker Image: NOT FOUND"
        echo ""
        echo "Check build log for issues:"
        echo "  cat $BUILD_LOG"
    fi
fi

echo ""
echo "============================================"