#!/usr/bin/env python3
"""
Simplified Cortex Engine - FastAPI Backend
Working version without import conflicts
"""

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="Synapse Cortex Engine",
    description="AI-powered knowledge management backend",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class DocumentUpload(BaseModel):
    title: str
    content: str
    source: Optional[str] = None

class ProcessingStatus(BaseModel):
    id: str
    status: str
    progress: int
    message: str

# In-memory storage for demo
documents = []
processing_jobs = []

@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": "Synapse Cortex Engine",
        "status": "running",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "services": {
            "api": "operational",
            "database": "simulated",
            "ml_models": "ready"
        }
    }

@app.get("/api/health")
async def api_health_check():
    """API Health check endpoint"""
    return {
        "status": "healthy",
        "services": {
            "api": "operational",
            "database": "simulated",
            "ml_models": "ready"
        }
    }

@app.post("/api/ingest/text")
async def ingest_text(document: DocumentUpload):
    """Ingest text content"""
    doc_id = f"doc_{len(documents) + 1}"
    doc = {
        "id": doc_id,
        "title": document.title,
        "content": document.content,
        "source": document.source,
        "status": "processing"
    }
    documents.append(doc)
    
    # Create processing job
    job = ProcessingStatus(
        id=doc_id,
        status="processing",
        progress=50,
        message="Processing document..."
    )
    processing_jobs.append(job.dict())
    
    return {
        "id": doc_id,
        "message": "Document queued for processing",
        "status": "accepted"
    }

@app.post("/api/ingest/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload and process a file"""
    content = await file.read()
    doc_id = f"doc_{len(documents) + 1}"
    
    doc = {
        "id": doc_id,
        "title": file.filename,
        "content": content.decode('utf-8', errors='ignore')[:500],  # First 500 chars
        "source": "upload",
        "size": len(content),
        "content_type": file.content_type
    }
    documents.append(doc)
    
    return {
        "id": doc_id,
        "filename": file.filename,
        "size": len(content),
        "status": "uploaded"
    }

@app.get("/api/documents")
async def list_documents():
    """List all documents"""
    return {
        "total": len(documents),
        "documents": documents
    }

@app.get("/api/documents/{doc_id}")
async def get_document(doc_id: str):
    """Get a specific document"""
    doc = next((d for d in documents if d["id"] == doc_id), None)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc

@app.get("/api/processing/status/{job_id}")
async def get_processing_status(job_id: str):
    """Get processing status"""
    job = next((j for j in processing_jobs if j["id"] == job_id), None)
    if not job:
        return ProcessingStatus(
            id=job_id,
            status="completed",
            progress=100,
            message="Processing complete"
        )
    return job

@app.get("/api/knowledge/graph")
async def get_knowledge_graph():
    """Get knowledge graph data"""
    # Simulated graph data
    return {
        "nodes": [
            {"id": "1", "label": "AI", "type": "concept"},
            {"id": "2", "label": "Machine Learning", "type": "concept"},
            {"id": "3", "label": "Neural Networks", "type": "concept"},
            {"id": "4", "label": "Knowledge Graph", "type": "technology"},
            {"id": "5", "label": "FastAPI", "type": "technology"}
        ],
        "edges": [
            {"source": "1", "target": "2", "type": "contains"},
            {"source": "2", "target": "3", "type": "includes"},
            {"source": "1", "target": "4", "type": "uses"},
            {"source": "4", "target": "5", "type": "built_with"}
        ]
    }

@app.get("/api/search")
async def search(q: str):
    """Search documents"""
    results = []
    for doc in documents:
        if q.lower() in doc.get("title", "").lower() or q.lower() in doc.get("content", "").lower():
            results.append(doc)
    
    return {
        "query": q,
        "count": len(results),
        "results": results
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003, reload=False)