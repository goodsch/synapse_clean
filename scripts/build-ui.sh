#!/bin/bash

# Synapse UI Build Script
# Builds React UI components with TypeScript and Vite

set -e

echo "🏗️  Building Synapse React UI..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Navigate to UI directory
cd "$(dirname "$0")/../src/ui"

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check Node.js version
echo -e "${BLUE}📦 Checking Node.js version...${NC}"
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo -e "${RED}❌ Node.js 16+ is required. Current version: $(node -v)${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Node.js version OK: $(node -v)${NC}"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${BLUE}📦 Installing dependencies...${NC}"
    npm install
else
    echo -e "${GREEN}✓ Dependencies already installed${NC}"
fi

# Type check
echo -e "${BLUE}🔍 Running TypeScript type checking...${NC}"
if npm run typecheck; then
    echo -e "${GREEN}✓ Type checking passed${NC}"
else
    echo -e "${YELLOW}⚠️  Type checking failed but continuing build...${NC}"
fi

# Build
echo -e "${BLUE}🚀 Building production bundle...${NC}"
npm run build

# Check build output
if [ -d "dist" ]; then
    echo -e "${GREEN}✓ Build completed successfully!${NC}"

    # Show build stats
    echo -e "\n${BLUE}📊 Build Statistics:${NC}"
    du -sh dist/
    echo -e "\n${BLUE}📂 Build Contents:${NC}"
    ls -lh dist/

    # Show asset sizes
    if [ -d "dist/assets" ]; then
        echo -e "\n${BLUE}📦 Asset Sizes:${NC}"
        ls -lh dist/assets/ | grep -E '\.(js|css)$' || true
    fi

    echo -e "\n${GREEN}✅ UI build complete! Output: src/ui/dist/${NC}"
else
    echo -e "${RED}❌ Build failed - no dist directory created${NC}"
    exit 1
fi