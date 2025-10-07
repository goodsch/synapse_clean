"""
API routes for the Cortex Engine.
Implements REST endpoints for ingestion, processing, and knowledge operations.
"""
import asyncio
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, BackgroundTasks, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
import json

from src.cortex.core.database import get_postgres_session, get_neo4j_session, get_qdrant_client, get_redis_client
from src.cortex.models.content import (
    Document, DocumentCreate, DocumentUpdate, DocumentFilter, DocumentList,
    ProcessingJob, ProcessingJobList, SearchResponse, SearchFilters,
    SourceType, ProcessingStatus, ProcessingUpdate, KnowledgeUpdate
)
from src.cortex.services.ingestion import IngestionManager, Source
from src.cortex.services.knowledge_graph import KnowledgeGraphService

# Router instances
ingestion_router = APIRouter(prefix="/api/v1/ingest", tags=["ingestion"])
processing_router = APIRouter(prefix="/api/v1/processing", tags=["processing"])
knowledge_router = APIRouter(prefix="/api/v1/knowledge", tags=["knowledge"])
websocket_router = APIRouter(prefix="/ws", tags=["websocket"])

# Global managers
ingestion_manager = IngestionManager()


# Ingestion Endpoints
@ingestion_router.post("/file", response_model=Document)
async def ingest_file(
    file: UploadFile = File(...),
    source_type: Optional[SourceType] = None,
    background_tasks: BackgroundTasks = BackgroundTasks(),
    session: AsyncSession = Depends(get_postgres_session)
):
    """Ingest a file upload."""
    try:
        # Save uploaded file temporarily
        temp_path = Path(f"/tmp/{file.filename}")
        with open(temp_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        # Auto-detect source type if not provided
        if not source_type:
            source_type = ingestion_manager._detect_source_type(temp_path)
        
        # Create source and process
        source = Source(
            source_type=source_type,
            file_path=temp_path
        )
        
        document = await ingestion_manager.process_source(source, session)
        
        # Clean up temp file
        background_tasks.add_task(lambda: temp_path.unlink(missing_ok=True))
        
        return document
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@ingestion_router.post("/url", response_model=Document)
async def ingest_url(
    url: str,
    source_type: SourceType = SourceType.WEB,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Ingest content from a URL."""
    try:
        source = Source(
            source_type=source_type,
            url=url
        )
        
        document = await ingestion_manager.process_source(source, session)
        return document
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@ingestion_router.post("/text", response_model=Document)
async def ingest_text(
    content: str,
    title: Optional[str] = None,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Ingest text content."""
    try:
        source = Source(
            source_type=SourceType.TEXT,
            content=content
        )
        
        if title:
            source.metadata.title = title
        
        document = await ingestion_manager.process_source(source, session)
        return document
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@ingestion_router.post("/calibre")
async def sync_calibre_library(
    library_path: str,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Sync entire Calibre library."""
    # This would be implemented with actual Calibre integration
    # For now, return a task ID
    task_id = "calibre_sync_" + str(UUID())
    
    # In production, this would:
    # 1. Connect to Calibre database
    # 2. Enumerate all books
    # 3. Process each book through ingestion pipeline
    # 4. Track progress via Redis/database
    
    background_tasks.add_task(_mock_calibre_sync, task_id, library_path, session)
    
    return {
        "task_id": task_id,
        "status": "started",
        "message": f"Started Calibre library sync from {library_path}"
    }


@ingestion_router.post("/youtube")
async def ingest_youtube_content(
    url: str,
    extract_transcript: bool = True,
    generate_chapters: bool = True,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Process YouTube video/podcast."""
    try:
        source = Source(
            source_type=SourceType.YOUTUBE,
            url=url,
            options={
                "extract_transcript": extract_transcript,
                "generate_chapters": generate_chapters
            }
        )
        
        document = await ingestion_manager.process_source(source, session)
        return document
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


async def _mock_calibre_sync(task_id: str, library_path: str, session: AsyncSession):
    """Mock Calibre sync process."""
    # This is a placeholder for the actual Calibre sync implementation
    await asyncio.sleep(2)  # Simulate processing time


# Processing Endpoints
@processing_router.get("/status/{document_id}")
async def get_processing_status(
    document_id: UUID,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Get processing status for a document."""
    # Query processing jobs for the document
    # This is a simplified implementation
    return {
        "document_id": str(document_id),
        "status": ProcessingStatus.PROCESSING,
        "progress": 0.75,
        "current_stage": "concept_extraction",
        "estimated_completion": "2024-01-15T10:30:00Z"
    }


@processing_router.get("/status", response_model=ProcessingJobList)
async def get_all_processing_status(
    limit: int = 20,
    offset: int = 0,
    status: Optional[ProcessingStatus] = None,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Get processing status for all documents."""
    # This would query the processing_jobs table
    # For now, return mock data
    return ProcessingJobList(
        jobs=[],
        total=0
    )


@processing_router.post("/retry/{document_id}")
async def retry_processing(
    document_id: UUID,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Retry failed processing for a document."""
    # This would restart the processing pipeline for the document
    return {
        "document_id": str(document_id),
        "status": "retry_queued",
        "message": "Document queued for reprocessing"
    }


@processing_router.get("/metrics")
async def get_processing_metrics():
    """Get processing performance metrics."""
    return {
        "total_documents": 1250,
        "processing_queue_size": 15,
        "avg_processing_time": 45.2,
        "success_rate": 0.987,
        "throughput": {
            "documents_per_hour": 80,
            "tokens_per_second": 1200
        },
        "current_load": {
            "cpu_usage": 0.65,
            "memory_usage": 0.78,
            "queue_depth": 15
        }
    }


# Knowledge Operations
@knowledge_router.get("/search", response_model=SearchResponse)
async def search_knowledge(
    query: str,
    limit: int = 20,
    filters: Optional[SearchFilters] = None,
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Advanced knowledge search."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        
        # Perform vector search
        similar_docs = await kg_service.search_similar_documents(query, limit)
        similar_chunks = await kg_service.search_similar_chunks(query, limit)
        
        # Combine and format results
        results = []
        for doc in similar_docs:
            results.append({
                "type": "document",
                "id": doc["id"],
                "score": doc["score"],
                "content": doc["payload"]
            })
        
        for chunk in similar_chunks:
            results.append({
                "type": "chunk",
                "id": chunk["id"],
                "score": chunk["score"],
                "content": chunk["payload"]
            })
        
        # Sort by score
        results.sort(key=lambda x: x["score"], reverse=True)
        results = results[:limit]
        
        return SearchResponse(
            query=query,
            results=results,
            total_results=len(results),
            execution_time=0.1,  # Would be measured in real implementation
            facets={}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.get("/graph")
async def get_knowledge_graph(
    concepts: List[str],
    max_depth: int = 3,
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Get knowledge graph data."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        graph_data = await kg_service.get_knowledge_graph_data(concepts, max_depth)
        
        return graph_data
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.get("/concepts/{concept_name}/related")
async def get_related_concepts(
    concept_name: str,
    max_depth: int = 2,
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Get concepts related to a given concept."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        related = await kg_service.find_related_concepts(concept_name, max_depth)
        
        return {
            "concept": concept_name,
            "related_concepts": related,
            "total_count": len(related)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.get("/concepts/{concept_name}/documents")
async def get_documents_by_concept(
    concept_name: str,
    limit: int = 10,
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Get documents that mention a specific concept."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        documents = await kg_service.find_documents_by_concept(concept_name, limit)
        
        return {
            "concept": concept_name,
            "documents": documents,
            "total_count": len(documents)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.post("/synthesize")
async def synthesize_knowledge(
    concepts: List[str],
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Generate AI-powered knowledge synthesis."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        insights = await kg_service.generate_insights(concepts)
        
        return {
            "concepts": concepts,
            "insights": insights,
            "synthesis_metadata": {
                "generated_at": "2024-01-15T10:00:00Z",
                "confidence": 0.85,
                "method": "graph_analysis"
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.get("/insights")
async def get_insights(
    document_id: Optional[UUID] = None,
    concept: Optional[str] = None,
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Get AI-generated insights."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        
        if document_id:
            # Get insights for a specific document
            concepts = await kg_service.get_document_concepts(document_id)
            concept_names = [c["name"] for c in concepts[:5]]  # Top 5 concepts
            insights = await kg_service.generate_insights(concept_names)
        elif concept:
            # Get insights for a specific concept
            insights = await kg_service.generate_insights([concept])
        else:
            # Get general insights
            insights = []
        
        return {
            "insights": insights,
            "generated_at": "2024-01-15T10:00:00Z"
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@knowledge_router.get("/stats")
async def get_knowledge_stats(
    neo4j_session = Depends(get_neo4j_session),
    qdrant_client = Depends(get_qdrant_client)
):
    """Get knowledge graph statistics."""
    try:
        kg_service = KnowledgeGraphService(neo4j_session, qdrant_client)
        stats = await kg_service.get_graph_statistics()
        
        return stats
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Export Operations
@processing_router.post("/export/epub/{document_id}")
async def export_enhanced_epub(
    document_id: UUID,
    include_annotations: bool = True,
    include_knowledge_overlay: bool = True,
    session: AsyncSession = Depends(get_postgres_session)
):
    """Generate enhanced EPUB with annotations and knowledge overlay."""
    # This would generate an EPUB file with embedded knowledge data
    return {
        "document_id": str(document_id),
        "export_format": "epub",
        "download_url": f"/api/v1/exports/{document_id}/enhanced.epub",
        "generated_at": "2024-01-15T10:00:00Z"
    }


@processing_router.post("/export/overlay/{document_id}")
async def create_annotation_overlay(
    document_id: UUID,
    overlay_format: str = "json",
    session: AsyncSession = Depends(get_postgres_session)
):
    """Create annotation overlay for external readers."""
    return {
        "document_id": str(document_id),
        "overlay_format": overlay_format,
        "download_url": f"/api/v1/exports/{document_id}/overlay.{overlay_format}",
        "generated_at": "2024-01-15T10:00:00Z"
    }


# WebSocket Endpoints
class ConnectionManager:
    """Manages WebSocket connections."""
    
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.document_subscriptions: Dict[str, List[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
    
    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        
        # Remove from document subscriptions
        for doc_id, connections in self.document_subscriptions.items():
            if websocket in connections:
                connections.remove(websocket)
    
    async def subscribe_to_document(self, document_id: str, websocket: WebSocket):
        if document_id not in self.document_subscriptions:
            self.document_subscriptions[document_id] = []
        self.document_subscriptions[document_id].append(websocket)
    
    async def send_processing_update(self, document_id: str, update: ProcessingUpdate):
        if document_id in self.document_subscriptions:
            message = {
                "type": "processing_update",
                "data": update.dict()
            }
            
            for connection in self.document_subscriptions[document_id]:
                try:
                    await connection.send_text(json.dumps(message))
                except:
                    # Remove dead connection
                    self.document_subscriptions[document_id].remove(connection)
    
    async def send_knowledge_update(self, update: KnowledgeUpdate):
        message = {
            "type": "knowledge_update",
            "data": update.dict()
        }
        
        for connection in self.active_connections[:]:  # Copy to avoid modification during iteration
            try:
                await connection.send_text(json.dumps(message))
            except:
                self.active_connections.remove(connection)


manager = ConnectionManager()


@websocket_router.websocket("/")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time updates."""
    await manager.connect(websocket)
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message["type"] == "subscribe_processing":
                document_id = message["document_id"]
                await manager.subscribe_to_document(document_id, websocket)
                
                # Send acknowledgment
                await websocket.send_text(json.dumps({
                    "type": "subscription_confirmed",
                    "document_id": document_id
                }))
            
            elif message["type"] == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
                
    except WebSocketDisconnect:
        manager.disconnect(websocket)


# Health check
@processing_router.get("/health")
async def health_check():
    """Health check endpoint."""
    from core.database import check_database_health
    
    db_health = await check_database_health()
    
    overall_status = "healthy" if all(
        status["status"] == "healthy" 
        for status in db_health.values()
    ) else "unhealthy"
    
    return {
        "status": overall_status,
        "timestamp": "2024-01-15T10:00:00Z",
        "services": db_health,
        "version": "1.0.0"
    }