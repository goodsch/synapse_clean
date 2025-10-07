#!/usr/bin/env python3
"""
Neural Processing API Server
Bridges Python neural processor with Node.js orchestrator
"""

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Dict, List, Optional, Any
import uvicorn
import asyncio
from datetime import datetime
import os
import sys

# Add src to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Import neural processor components
try:
    from src.neural_processor.core.neural_engine import NeuralEngine
    from src.neural_processor.core.pathway_manager import PathwayManager
    from src.ingestion.unified_ingester import UnifiedIngester
    from src.knowledge.enhanced_graph import EnhancedKnowledgeGraph
except ImportError as e:
    print(f"Warning: Some neural components not available: {e}")
    NeuralEngine = None
    PathwayManager = None

app = FastAPI(
    title="Synapse Neural Processing API",
    description="Neural text processing with biological-inspired pathways",
    version="1.0.0"
)

# Enable CORS for Node.js integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:*", "http://127.0.0.1:*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global instances
neural_engine = None
pathway_manager = None
knowledge_graph = None

# Request/Response Models
class ProcessRequest(BaseModel):
    text: str
    options: Optional[Dict[str, Any]] = Field(default_factory=dict)
    source_type: str = "text"
    
class PathwayRequest(BaseModel):
    pathway_id: str
    action: str = Field(..., pattern="^(strengthen|decay|query)$")
    params: Optional[Dict[str, Any]] = Field(default_factory=dict)

class AnalysisRequest(BaseModel):
    text: str
    depth: str = Field(default="medium", pattern="^(shallow|medium|deep)$")
    include_pathways: bool = True
    include_entities: bool = True
    include_relationships: bool = True

class ProcessResponse(BaseModel):
    success: bool
    result: Optional[Dict[str, Any]]
    pathways_created: int = 0
    processing_time_ms: float
    error: Optional[str] = None

@app.on_event("startup")
async def startup_event():
    """Initialize neural components on startup"""
    global neural_engine, pathway_manager, knowledge_graph
    
    try:
        if NeuralEngine:
            neural_engine = NeuralEngine()
            await neural_engine.initialize()
            
        if PathwayManager:
            pathway_manager = PathwayManager()
            
        # Initialize knowledge graph if available
        try:
            knowledge_graph = EnhancedKnowledgeGraph()
            await knowledge_graph.initialize()
        except Exception as e:
            print(f"Knowledge graph initialization failed: {e}")
            
        print("✅ Neural processing components initialized")
    except Exception as e:
        print(f"⚠️ Neural component initialization failed: {e}")
        print("API will run with limited functionality")

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "neural_engine": neural_engine is not None,
        "pathway_manager": pathway_manager is not None,
        "knowledge_graph": knowledge_graph is not None,
        "timestamp": datetime.now().isoformat()
    }

@app.post("/process", response_model=ProcessResponse)
async def process_text(request: ProcessRequest):
    """Process text through neural engine"""
    if not neural_engine:
        return ProcessResponse(
            success=False,
            result=None,
            error="Neural engine not initialized"
        )
    
    start_time = datetime.now()
    
    try:
        # Process through neural engine
        result = await neural_engine.process(
            text=request.text,
            source_type=request.source_type,
            options=request.options
        )
        
        # Calculate processing time
        processing_time = (datetime.now() - start_time).total_seconds() * 1000
        
        return ProcessResponse(
            success=True,
            result=result,
            pathways_created=result.get("pathways_created", 0),
            processing_time_ms=processing_time
        )
        
    except Exception as e:
        return ProcessResponse(
            success=False,
            result=None,
            error=str(e),
            processing_time_ms=(datetime.now() - start_time).total_seconds() * 1000
        )

@app.post("/analyze")
async def analyze_text(request: AnalysisRequest):
    """Deep analysis of text with entity extraction and relationships"""
    if not neural_engine:
        raise HTTPException(status_code=503, detail="Neural engine not available")
    
    try:
        analysis = await neural_engine.analyze(
            text=request.text,
            depth=request.depth,
            include_pathways=request.include_pathways,
            include_entities=request.include_entities,
            include_relationships=request.include_relationships
        )
        
        return {
            "success": True,
            "analysis": analysis,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/pathways/{action}")
async def manage_pathways(action: str, request: PathwayRequest):
    """Manage neural pathways (strengthen, decay, query)"""
    if not pathway_manager:
        raise HTTPException(status_code=503, detail="Pathway manager not available")
    
    if action not in ["strengthen", "decay", "query"]:
        raise HTTPException(status_code=400, detail="Invalid action")
    
    try:
        if action == "strengthen":
            result = await pathway_manager.strengthen_pathway(
                request.pathway_id,
                **request.params
            )
        elif action == "decay":
            result = await pathway_manager.apply_decay(
                request.pathway_id,
                **request.params
            )
        else:  # query
            result = await pathway_manager.get_pathway(request.pathway_id)
        
        return {
            "success": True,
            "action": action,
            "pathway_id": request.pathway_id,
            "result": result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/pathways")
async def list_pathways(limit: int = 100, active_only: bool = True):
    """List all neural pathways"""
    if not pathway_manager:
        raise HTTPException(status_code=503, detail="Pathway manager not available")
    
    try:
        pathways = await pathway_manager.list_pathways(
            limit=limit,
            active_only=active_only
        )
        return {
            "success": True,
            "pathways": pathways,
            "total": len(pathways)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/knowledge/query")
async def query_knowledge(query: str, limit: int = 10):
    """Query knowledge graph"""
    if not knowledge_graph:
        raise HTTPException(status_code=503, detail="Knowledge graph not available")
    
    try:
        results = await knowledge_graph.query(query, limit=limit)
        return {
            "success": True,
            "query": query,
            "results": results,
            "count": len(results)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/stats")
async def get_statistics():
    """Get system statistics"""
    stats = {
        "neural_engine_active": neural_engine is not None,
        "pathway_manager_active": pathway_manager is not None,
        "knowledge_graph_active": knowledge_graph is not None,
    }
    
    if pathway_manager:
        try:
            stats["total_pathways"] = await pathway_manager.get_pathway_count()
            stats["active_pathways"] = await pathway_manager.get_active_pathway_count()
        except:
            pass
    
    if knowledge_graph:
        try:
            stats["total_entities"] = await knowledge_graph.get_entity_count()
            stats["total_relationships"] = await knowledge_graph.get_relationship_count()
        except:
            pass
    
    return stats

if __name__ == "__main__":
    # Run the server
    port = int(os.getenv("NEURAL_API_PORT", "8001"))
    
    print(f"🧠 Starting Neural Processing API Server on port {port}")
    print(f"📍 API Documentation: http://localhost:{port}/docs")
    
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=port,
        log_level="info",
        reload=True
    )