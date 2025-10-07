#!/bin/bash

# Setup script for forking and enhancing Readest with Synapse neural features

echo "🧠 Setting up Readest-Synapse Enhanced Reader"
echo "============================================="

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
READEST_DIR="/home/chris/dev/projects/claude/synapse/readest-enhanced"
SYNAPSE_DIR="/home/chris/dev/projects/claude/synapse"
INTEGRATION_DIR="$SYNAPSE_DIR/src/readest-integration"

# Step 1: Clone Readest if not exists
setup_readest() {
    echo -e "${BLUE}Step 1: Setting up Readest fork...${NC}"
    
    if [ -d "$READEST_DIR" ]; then
        echo -e "${YELLOW}Readest directory already exists. Pulling latest...${NC}"
        cd "$READEST_DIR"
        git pull
    else
        echo "Cloning Readest repository..."
        git clone https://github.com/readest/readest.git "$READEST_DIR"
        cd "$READEST_DIR"
    fi
    
    echo -e "${GREEN}✅ Readest repository ready${NC}"
}

# Step 2: Install dependencies
install_dependencies() {
    echo -e "${BLUE}Step 2: Installing dependencies...${NC}"
    cd "$READEST_DIR"
    
    # Install pnpm if not installed
    if ! command -v pnpm &> /dev/null; then
        echo "Installing pnpm..."
        npm install -g pnpm
    fi
    
    # Install Readest dependencies
    pnpm install
    
    # Install additional dependencies for Synapse integration
    cd "$READEST_DIR/apps/readest-app"
    pnpm add axios
    
    echo -e "${GREEN}✅ Dependencies installed${NC}"
}

# Step 3: Copy Synapse integration files
integrate_synapse() {
    echo -e "${BLUE}Step 3: Integrating Synapse neural features...${NC}"
    
    # Copy integration components
    echo "Copying Synapse integration files..."
    cp -r "$INTEGRATION_DIR" "$READEST_DIR/apps/readest-app/src/synapse"
    
    # Create neural configuration file
    cat > "$READEST_DIR/apps/readest-app/src/synapse/config.ts" << 'EOF'
/**
 * Synapse Neural Features Configuration for Readest
 */

export const synapseConfig = {
  // API Configuration
  api: {
    baseURL: process.env.NEXT_PUBLIC_SYNAPSE_API_URL || 'http://localhost:8080',
    neuralURL: process.env.NEXT_PUBLIC_NEURAL_API_URL || 'http://localhost:8001',
    timeout: 30000,
  },
  
  // Neural Features
  features: {
    enabled: true,
    entityRecognition: true,
    relationshipMapping: true,
    memoryDecay: true,
    knowledgeGraph: true,
    autoAnnotations: true,
    enhancedSearch: true,
  },
  
  // Overlay Configuration
  overlay: {
    enabled: true,
    opacity: 0.8,
    showByDefault: true,
    colorScheme: 'type', // 'type' | 'decay' | 'importance'
  },
  
  // Processing Pipeline
  pipeline: {
    showInSidebar: true,
    autoProcess: true,
    stages: [
      'Document Ingestion',
      'Text Extraction',
      'Semantic Analysis',
      'Knowledge Mapping',
      'Integration'
    ]
  },
  
  // Enhanced Features
  enhancements: {
    // Enhance existing Readest features
    search: {
      useNeuralConcepts: true,
      semanticMatching: true,
    },
    annotations: {
      autoExtractEntities: true,
      strengthenPathways: true,
      generateSummaries: true,
    },
    dictionary: {
      showEntityInfo: true,
      includeRelationships: true,
    },
    parallelRead: {
      showConnections: true,
      compareEntities: true,
    }
  }
};

export default synapseConfig;
EOF
    
    echo -e "${GREEN}✅ Synapse integration files copied${NC}"
}

# Step 4: Create enhancement patches
create_patches() {
    echo -e "${BLUE}Step 4: Creating enhancement patches...${NC}"
    
    # Create patches directory
    mkdir -p "$READEST_DIR/apps/readest-app/patches"
    
    # Create BookViewer enhancement patch
    cat > "$READEST_DIR/apps/readest-app/patches/BookViewer.enhancement.tsx" << 'EOF'
/**
 * Enhancement for Readest BookViewer with Synapse Neural Features
 * This wraps the existing BookViewer component
 */

import React, { useEffect, useState } from 'react';
import { NeuralOverlay } from '@/synapse/components/NeuralOverlay/NeuralOverlay';
import { ProcessingPipeline } from '@/synapse/components/ProcessingPipeline/ProcessingPipeline';
import { useNeuralFeatures } from '@/synapse/hooks/useNeuralFeatures';
import synapseConfig from '@/synapse/config';

export const enhanceBookViewer = (OriginalBookViewer: React.ComponentType<any>) => {
  return function EnhancedBookViewer(props: any) {
    const {
      processedData,
      overlayConfig,
      pipelineStatus,
      handleTextSelection,
      handleAnnotation
    } = useNeuralFeatures(props.book?.hash);
    
    // Enhance the original component
    const enhancedProps = {
      ...props,
      onTextSelect: (text: string, position: any) => {
        // Original handler
        props.onTextSelect?.(text, position);
        // Neural enhancement
        handleTextSelection(text, position);
      },
      onAnnotationCreate: async (annotation: any) => {
        // Original handler
        await props.onAnnotationCreate?.(annotation);
        // Neural enhancement
        await handleAnnotation(annotation);
      }
    };
    
    return (
      <div className="enhanced-book-viewer">
        {/* Processing Pipeline Sidebar */}
        {synapseConfig.pipeline.showInSidebar && (
          <ProcessingPipeline status={pipelineStatus} />
        )}
        
        {/* Original BookViewer with enhancements */}
        <div className="book-viewer-wrapper">
          <OriginalBookViewer {...enhancedProps} />
          
          {/* Neural Overlay Layer */}
          {synapseConfig.overlay.enabled && processedData && (
            <NeuralOverlay
              content={props.content}
              documentId={props.book?.hash}
              config={overlayConfig}
              processedData={processedData}
            />
          )}
        </div>
      </div>
    );
  };
};
EOF
    
    # Create search enhancement patch
    cat > "$READEST_DIR/apps/readest-app/patches/Search.enhancement.ts" << 'EOF'
/**
 * Enhancement for Readest Search with Neural Concept Matching
 */

import { SynapseAPI } from '@/synapse/services/synapseAPI';

export const enhanceSearch = (originalSearch: Function) => {
  const synapseAPI = new SynapseAPI({});
  
  return async function enhancedSearch(query: string, options: any) {
    // Original search results
    const originalResults = await originalSearch(query, options);
    
    // Neural concept search
    if (options.useNeuralConcepts) {
      const neuralResults = await synapseAPI.searchKnowledge(query, {
        documentIds: options.documentIds,
        minStrength: 0.5
      });
      
      // Merge and rank results
      return mergeSearchResults(originalResults, neuralResults);
    }
    
    return originalResults;
  };
};

function mergeSearchResults(original: any[], neural: any[]) {
  // Combine results, prioritizing neural matches
  const merged = [...neural, ...original];
  
  // Remove duplicates and sort by relevance
  return merged.filter((result, index, self) =>
    index === self.findIndex(r => r.id === result.id)
  ).sort((a, b) => b.relevance - a.relevance);
}
EOF
    
    echo -e "${GREEN}✅ Enhancement patches created${NC}"
}

# Step 5: Create development environment file
create_env() {
    echo -e "${BLUE}Step 5: Creating environment configuration...${NC}"
    
    cat > "$READEST_DIR/apps/readest-app/.env.development" << 'EOF'
# Readest Configuration
NEXT_PUBLIC_APP_PLATFORM=tauri
NEXT_PUBLIC_APP_VERSION=enhanced-1.0.0

# Synapse Neural Features
NEXT_PUBLIC_SYNAPSE_ENABLED=true
NEXT_PUBLIC_SYNAPSE_API_URL=http://localhost:8080
NEXT_PUBLIC_NEURAL_API_URL=http://localhost:8001

# Feature Flags
NEXT_PUBLIC_NEURAL_OVERLAY=true
NEXT_PUBLIC_ENHANCED_SEARCH=true
NEXT_PUBLIC_AUTO_PROCESS=true
NEXT_PUBLIC_MEMORY_DECAY=true
NEXT_PUBLIC_KNOWLEDGE_GRAPH=true

# Development
NEXT_PUBLIC_DEBUG=true
EOF
    
    echo -e "${GREEN}✅ Environment configuration created${NC}"
}

# Step 6: Create startup script
create_startup() {
    echo -e "${BLUE}Step 6: Creating startup script...${NC}"
    
    cat > "$READEST_DIR/start-enhanced.sh" << 'EOF'
#!/bin/bash

echo "🧠 Starting Enhanced Readest with Synapse Neural Features"
echo "========================================================="

# Start Synapse backend if not running
check_backend() {
    if ! curl -s http://localhost:8080/health > /dev/null 2>&1; then
        echo "Starting Synapse backend..."
        cd /home/chris/dev/projects/claude/synapse
        ./scripts/start-all.sh &
        sleep 5
    fi
}

# Start Readest
start_readest() {
    echo "Starting Enhanced Readest..."
    cd apps/readest-app
    pnpm dev
}

check_backend
start_readest
EOF
    
    chmod +x "$READEST_DIR/start-enhanced.sh"
    echo -e "${GREEN}✅ Startup script created${NC}"
}

# Main execution
main() {
    echo ""
    setup_readest
    echo ""
    install_dependencies
    echo ""
    integrate_synapse
    echo ""
    create_patches
    echo ""
    create_env
    echo ""
    create_startup
    echo ""
    
    echo -e "${GREEN}✨ Readest-Synapse Enhanced Reader Setup Complete!${NC}"
    echo ""
    echo "Next steps:"
    echo "1. cd $READEST_DIR"
    echo "2. ./start-enhanced.sh"
    echo "3. Open http://localhost:3000"
    echo ""
    echo "The enhanced reader includes:"
    echo "  • All Readest features (annotations, search, dictionary, etc.)"
    echo "  • Neural entity recognition overlays"
    echo "  • Knowledge graph integration"
    echo "  • Memory decay tracking"
    echo "  • Enhanced search with concept matching"
    echo "  • Processing pipeline visualization"
    echo ""
}

# Run main function
main