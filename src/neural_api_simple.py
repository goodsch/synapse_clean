#!/usr/bin/env python3
"""
Simplified Neural Processing API Server
Provides basic neural processing functionality without complex dependencies
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Dict, List, Optional, Any
import uvicorn
from datetime import datetime
import os
import json
import hashlib

app = FastAPI(
    title="Synapse Neural Processing API (Simplified)",
    description="Simplified neural text processing API",
    version="1.0.0"
)

# Enable CORS for Node.js integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for demo
pathways_store = {}
knowledge_store = {}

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
    """Initialize simplified neural components"""
    print("✅ Simplified Neural Processing API initialized")
    print("📍 This is a demo version with limited functionality")

@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": "Synapse Neural Processing API",
        "version": "1.0.0",
        "status": "operational",
        "mode": "simplified"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "neural_engine": True,  # Simplified version always available
        "pathway_manager": True,
        "knowledge_graph": True,
        "mode": "simplified",
        "timestamp": datetime.now().isoformat()
    }

@app.post("/process", response_model=ProcessResponse)
async def process_text(request: ProcessRequest):
    """Process text through simplified neural engine"""
    start_time = datetime.now()
    
    try:
        # Simplified processing - just extract basic features
        text_hash = hashlib.md5(request.text.encode()).hexdigest()[:8]
        
        # Create mock pathways
        pathway_id = f"pathway_{text_hash}"
        pathways_store[pathway_id] = {
            "id": pathway_id,
            "text": request.text[:100],
            "strength": 0.5,
            "created_at": datetime.now().isoformat(),
            "decay_rate": 0.01
        }
        
        # Simplified analysis
        result = {
            "processed": True,
            "text_length": len(request.text),
            "word_count": len(request.text.split()),
            "pathway_id": pathway_id,
            "entities": extract_simple_entities(request.text),
            "sentiment": "neutral",  # Placeholder
            "pathways_created": 1
        }
        
        processing_time = (datetime.now() - start_time).total_seconds() * 1000
        
        return ProcessResponse(
            success=True,
            result=result,
            pathways_created=1,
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
    """Simplified text analysis"""
    try:
        # Basic analysis
        words = request.text.split()
        sentences = request.text.split('.')
        
        analysis = {
            "text_stats": {
                "characters": len(request.text),
                "words": len(words),
                "sentences": len(sentences),
                "average_word_length": sum(len(w) for w in words) / len(words) if words else 0
            },
            "depth": request.depth
        }
        
        if request.include_entities:
            analysis["entities"] = extract_simple_entities(request.text)
        
        if request.include_pathways:
            analysis["pathways"] = list(pathways_store.keys())[:5]
        
        if request.include_relationships:
            analysis["relationships"] = [
                {"type": "contains", "count": 3},
                {"type": "references", "count": 2}
            ]
        
        return {
            "success": True,
            "analysis": analysis,
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/pathways/{action}")
async def manage_pathways(action: str, request: PathwayRequest):
    """Manage neural pathways (simplified)"""
    if action not in ["strengthen", "decay", "query"]:
        raise HTTPException(status_code=400, detail="Invalid action")
    
    try:
        if action == "strengthen":
            if request.pathway_id in pathways_store:
                pathways_store[request.pathway_id]["strength"] = min(
                    1.0, 
                    pathways_store[request.pathway_id]["strength"] + 0.1
                )
            result = {"strengthened": True}
            
        elif action == "decay":
            if request.pathway_id in pathways_store:
                pathways_store[request.pathway_id]["strength"] = max(
                    0.0,
                    pathways_store[request.pathway_id]["strength"] - 0.05
                )
            result = {"decayed": True}
            
        else:  # query
            result = pathways_store.get(request.pathway_id, {"error": "Pathway not found"})
        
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
    try:
        pathways = list(pathways_store.values())
        
        if active_only:
            pathways = [p for p in pathways if p.get("strength", 0) > 0.1]
        
        pathways = pathways[:limit]
        
        return {
            "success": True,
            "pathways": pathways,
            "total": len(pathways)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/knowledge/query")
async def query_knowledge(query: str, limit: int = 10):
    """Query knowledge graph (simplified)"""
    try:
        # Mock knowledge query
        results = [
            {
                "id": f"knowledge_{i}",
                "relevance": 0.9 - (i * 0.1),
                "content": f"Knowledge item {i} related to: {query[:50]}"
            }
            for i in range(min(3, limit))
        ]
        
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
    return {
        "neural_engine_active": True,
        "pathway_manager_active": True,
        "knowledge_graph_active": True,
        "total_pathways": len(pathways_store),
        "active_pathways": len([p for p in pathways_store.values() if p.get("strength", 0) > 0.1]),
        "total_entities": 42,  # Mock value
        "total_relationships": 17,  # Mock value
        "mode": "simplified"
    }

def extract_simple_entities(text: str) -> List[Dict[str, str]]:
    """Extract simple entities from text (mock implementation)"""
    # Very basic entity extraction - just find capitalized words
    words = text.split()
    entities = []
    
    for word in words:
        if word and word[0].isupper() and len(word) > 2:
            entities.append({
                "text": word.strip('.,!?'),
                "type": "ENTITY",
                "confidence": 0.7
            })
    
    return entities[:10]  # Limit to 10 entities

if __name__ == "__main__":
    # Run the server
    port = int(os.getenv("NEURAL_API_PORT", "8001"))
    
    print(f"🧠 Starting Simplified Neural Processing API Server on port {port}")
    print(f"📍 API Documentation: http://localhost:{port}/docs")
    print(f"⚠️ This is a simplified version for demonstration purposes")
    
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=port,
        log_level="info"
    )