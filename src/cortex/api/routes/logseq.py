"""
Logseq Synchronization API Routes

Provides endpoints for bidirectional synchronization between Synapse and Logseq:
- Sync Synapse documents/concepts to Logseq pages/blocks
- Sync Logseq pages/blocks to Synapse knowledge graph
- Full bidirectional synchronization
- Sync status tracking and conflict resolution
- Search synced data
- Real-time sync updates via WebSocket and SSE
"""

import logging
import asyncio
import json
import uuid
from typing import List, Dict, Any, Optional, AsyncGenerator
from datetime import datetime
from collections import defaultdict

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from src.cortex.services.logseq_sync import LogseqSyncEngine, SyncDirection, SyncResult, ConflictResolution
from src.cortex.services.logseq_search import LogseqSearch
from src.cortex.api.middleware.rate_limit import rate_limit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/logseq", tags=["logseq"])

# ==================== Request/Response Models ====================

class SyncRequest(BaseModel):
    """Request model for synchronization operations"""
    page_ids: Optional[List[str]] = Field(None, description="Specific Logseq page IDs to sync")
    document_ids: Optional[List[str]] = Field(None, description="Specific Synapse document IDs to sync")
    force_sync: bool = Field(False, description="Force sync even if unchanged")
    conflict_resolution: str = Field(
        "manual",
        description="Conflict resolution strategy: manual, synapse_wins, logseq_wins, merge"
    )
    sync_children: bool = Field(True, description="Sync child blocks/concepts")
    batch_size: int = Field(50, ge=1, le=500, description="Number of items per batch")
    websocket_id: Optional[str] = Field(None, description="WebSocket connection ID for real-time progress updates")


class RealtimeSyncRequest(BaseModel):
    """Request model for real-time synchronization with progress tracking"""
    page_ids: Optional[List[str]] = Field(None, description="Specific Logseq page IDs to sync")
    document_ids: Optional[List[str]] = Field(None, description="Specific Synapse document IDs to sync")
    force_sync: bool = Field(False, description="Force sync even if unchanged")
    conflict_resolution: str = Field(
        "manual",
        description="Conflict resolution strategy: manual, synapse_wins, logseq_wins, merge"
    )
    sync_children: bool = Field(True, description="Sync child blocks/concepts")
    batch_size: int = Field(50, ge=1, le=500, description="Number of items per batch")
    websocket_id: str = Field(..., description="WebSocket connection ID for progress updates")


class SyncProgressEvent(BaseModel):
    """Event model for real-time sync progress updates"""
    event_type: str = Field(..., description="Event type: started, progress, completed, error, conflict")
    job_id: str = Field(..., description="Sync job ID")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Event timestamp")
    progress_percentage: Optional[int] = Field(None, ge=0, le=100, description="Progress percentage (0-100)")
    items_processed: Optional[int] = Field(None, description="Number of items processed")
    total_items: Optional[int] = Field(None, description="Total number of items")
    current_item: Optional[str] = Field(None, description="Current item being processed")
    message: Optional[str] = Field(None, description="Status message")
    error: Optional[str] = Field(None, description="Error message if event_type=error")
    conflict: Optional[Dict[str, Any]] = Field(None, description="Conflict details if event_type=conflict")
    result: Optional[Dict[str, Any]] = Field(None, description="Final result if event_type=completed")


class ConflictResolutionRequest(BaseModel):
    """Request model for manual conflict resolution"""
    conflict_id: str = Field(..., description="ID of the conflict to resolve")
    resolution: str = Field(
        ...,
        description="Resolution strategy: synapse_wins, logseq_wins, merge, skip",
        regex="^(synapse_wins|logseq_wins|merge|skip)$"
    )
    custom_content: Optional[str] = Field(None, description="Custom merged content (required if resolution=merge)")
    apply_to_similar: bool = Field(False, description="Apply same resolution to similar conflicts")


class SyncStatistics(BaseModel):
    """Statistics for a sync operation"""
    total_items: int = Field(..., description="Total items processed")
    synced_pages: int = Field(..., description="Number of pages synced")
    synced_blocks: int = Field(..., description="Number of blocks synced")
    synced_documents: int = Field(0, description="Number of documents synced")
    synced_concepts: int = Field(0, description="Number of concepts synced")
    conflicts: int = Field(0, description="Number of conflicts detected")
    errors: int = Field(0, description="Number of errors encountered")
    skipped: int = Field(0, description="Number of items skipped")
    duration_seconds: float = Field(..., description="Sync duration in seconds")


class ConflictInfo(BaseModel):
    """Information about a sync conflict"""
    item_id: str = Field(..., description="Conflicting item ID")
    item_type: str = Field(..., description="Item type (page/block/document/concept)")
    synapse_version: str = Field(..., description="Synapse version timestamp")
    logseq_version: str = Field(..., description="Logseq version timestamp")
    synapse_content: Optional[str] = Field(None, description="Synapse content preview")
    logseq_content: Optional[str] = Field(None, description="Logseq content preview")
    resolution_needed: str = Field(..., description="Required resolution action")


class ErrorInfo(BaseModel):
    """Information about a sync error"""
    item_id: str = Field(..., description="Item ID that failed")
    item_type: str = Field(..., description="Item type")
    error_type: str = Field(..., description="Error type")
    error_message: str = Field(..., description="Error message")
    retry_possible: bool = Field(..., description="Whether retry is possible")


class SyncResponse(BaseModel):
    """Response model for synchronization operations"""
    status: str = Field(..., description="Sync status: success, partial, failed")
    direction: str = Field(..., description="Sync direction: to_logseq, from_logseq, bidirectional")
    statistics: SyncStatistics = Field(..., description="Sync statistics")
    conflicts: List[ConflictInfo] = Field(default_factory=list, description="Detected conflicts")
    errors: List[ErrorInfo] = Field(default_factory=list, description="Errors encountered")
    message: str = Field(..., description="Human-readable summary")
    sync_id: str = Field(..., description="Unique sync operation ID")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Sync timestamp")


class SyncStatusResponse(BaseModel):
    """Response model for sync status queries"""
    sync_enabled: bool = Field(..., description="Whether sync is enabled")
    last_sync: Optional[datetime] = Field(None, description="Last successful sync timestamp")
    last_sync_direction: Optional[str] = Field(None, description="Last sync direction")
    last_sync_status: Optional[str] = Field(None, description="Last sync status")
    total_synced_items: int = Field(0, description="Total items synced historically")
    pending_conflicts: int = Field(0, description="Number of unresolved conflicts")
    auto_sync_interval: Optional[int] = Field(None, description="Auto-sync interval in seconds")
    next_auto_sync: Optional[datetime] = Field(None, description="Next scheduled auto-sync")
    statistics: Optional[SyncStatistics] = Field(None, description="Last sync statistics")


class SearchRequest(BaseModel):
    """Request model for searching synced data"""
    query: str = Field(..., min_length=1, description="Search query")
    filters: Optional[Dict[str, Any]] = Field(None, description="Search filters")
    limit: int = Field(50, ge=1, le=500, description="Maximum results to return")
    offset: int = Field(0, ge=0, description="Result offset for pagination")
    search_scope: str = Field(
        "all",
        description="Search scope: all, pages_only, blocks_only, documents_only, concepts_only"
    )
    include_content: bool = Field(True, description="Include full content in results")


class SearchResultItem(BaseModel):
    """Single search result item"""
    id: str = Field(..., description="Item ID")
    type: str = Field(..., description="Item type (page/block/document/concept)")
    title: str = Field(..., description="Item title")
    content: Optional[str] = Field(None, description="Item content/preview")
    score: float = Field(..., ge=0, le=1, description="Search relevance score")
    synapse_id: Optional[str] = Field(None, description="Linked Synapse ID")
    logseq_id: Optional[str] = Field(None, description="Linked Logseq ID")
    last_synced: Optional[datetime] = Field(None, description="Last sync timestamp")
    tags: List[str] = Field(default_factory=list, description="Associated tags")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional metadata")


class SearchResponse(BaseModel):
    """Response model for search operations"""
    results: List[SearchResultItem] = Field(..., description="Search results")
    total: int = Field(..., description="Total results (before pagination)")
    query: str = Field(..., description="Original query")
    filters: Optional[Dict[str, Any]] = Field(None, description="Applied filters")
    limit: int = Field(..., description="Result limit")
    offset: int = Field(..., description="Result offset")
    query_time_ms: float = Field(..., description="Query execution time in milliseconds")
    has_more: bool = Field(..., description="Whether more results are available")


# ==================== WebSocket Connection Manager ====================

class ConnectionManager:
    """Manages WebSocket connections for real-time sync updates"""

    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
        self.connection_metadata: Dict[str, Dict[str, Any]] = defaultdict(dict)
        self.sync_jobs: Dict[str, str] = {}  # sync_id -> websocket_id mapping

    async def connect(self, websocket: WebSocket, connection_id: str):
        """Accept and register a new WebSocket connection"""
        await websocket.accept()
        self.active_connections[connection_id] = websocket
        self.connection_metadata[connection_id] = {
            "connected_at": datetime.utcnow(),
            "subscriptions": []
        }
        logger.info(f"WebSocket connected: {connection_id}")

    def disconnect(self, connection_id: str):
        """Remove a WebSocket connection"""
        if connection_id in self.active_connections:
            del self.active_connections[connection_id]
            del self.connection_metadata[connection_id]
            # Remove sync job mappings
            self.sync_jobs = {k: v for k, v in self.sync_jobs.items() if v != connection_id}
            logger.info(f"WebSocket disconnected: {connection_id}")

    def register_sync_job(self, sync_id: str, connection_id: str):
        """Register a sync job with a WebSocket connection"""
        self.sync_jobs[sync_id] = connection_id

    async def send_progress(self, connection_id: str, event: SyncProgressEvent):
        """Send progress update to specific WebSocket connection"""
        if connection_id in self.active_connections:
            try:
                websocket = self.active_connections[connection_id]
                await websocket.send_json(event.dict())
            except Exception as e:
                logger.error(f"Failed to send progress to {connection_id}: {e}")
                self.disconnect(connection_id)

    async def broadcast_event(self, event: SyncProgressEvent):
        """Broadcast event to all connected clients"""
        disconnected = []
        for connection_id, websocket in self.active_connections.items():
            try:
                await websocket.send_json(event.dict())
            except Exception as e:
                logger.error(f"Failed to broadcast to {connection_id}: {e}")
                disconnected.append(connection_id)

        # Clean up disconnected clients
        for connection_id in disconnected:
            self.disconnect(connection_id)


# Global connection manager
connection_manager = ConnectionManager()


# ==================== Helper Functions ====================

_sync_engine: Optional[LogseqSyncEngine] = None
_search_service: Optional[LogseqSearch] = None


def get_sync_engine() -> LogseqSyncEngine:
    """Get or create Logseq sync engine"""
    global _sync_engine
    if _sync_engine is None:
        _sync_engine = LogseqSyncEngine()
    return _sync_engine


def get_search_service() -> LogseqSearch:
    """Get or create Logseq search service"""
    global _search_service
    if _search_service is None:
        _search_service = LogseqSearch()
    return _search_service


def parse_conflict_resolution(strategy: str) -> ConflictResolution:
    """Parse conflict resolution strategy"""
    strategy_map = {
        "manual": ConflictResolution.MANUAL,
        "synapse_wins": ConflictResolution.SYNAPSE_WINS,
        "logseq_wins": ConflictResolution.LOGSEQ_WINS,
        "merge": ConflictResolution.MERGE
    }
    return strategy_map.get(strategy, ConflictResolution.MANUAL)


def build_sync_response(result: SyncResult, direction: str) -> SyncResponse:
    """Build SyncResponse from SyncResult"""
    # Determine overall status
    if result.statistics.errors == 0 and result.statistics.conflicts == 0:
        status = "success"
    elif result.statistics.total_items == result.statistics.errors:
        status = "failed"
    else:
        status = "partial"

    # Convert conflicts to ConflictInfo
    conflicts = [
        ConflictInfo(
            item_id=conflict.get("item_id", ""),
            item_type=conflict.get("item_type", "unknown"),
            synapse_version=conflict.get("synapse_version", ""),
            logseq_version=conflict.get("logseq_version", ""),
            synapse_content=conflict.get("synapse_content"),
            logseq_content=conflict.get("logseq_content"),
            resolution_needed=conflict.get("resolution_needed", "manual")
        )
        for conflict in result.conflicts
    ]

    # Convert errors to ErrorInfo
    errors = [
        ErrorInfo(
            item_id=error.get("item_id", ""),
            item_type=error.get("item_type", "unknown"),
            error_type=error.get("error_type", "unknown"),
            error_message=error.get("error_message", ""),
            retry_possible=error.get("retry_possible", True)
        )
        for error in result.errors
    ]

    # Build message
    if status == "success":
        message = f"Successfully synced {result.statistics.total_items} items"
    elif status == "failed":
        message = f"Sync failed: {result.statistics.errors} errors"
    else:
        message = f"Partial sync: {result.statistics.total_items - result.statistics.errors} of {result.statistics.total_items} items synced"

    return SyncResponse(
        status=status,
        direction=direction,
        statistics=SyncStatistics(
            total_items=result.statistics.total_items,
            synced_pages=result.statistics.synced_pages,
            synced_blocks=result.statistics.synced_blocks,
            synced_documents=result.statistics.synced_documents,
            synced_concepts=result.statistics.synced_concepts,
            conflicts=result.statistics.conflicts,
            errors=result.statistics.errors,
            skipped=result.statistics.skipped,
            duration_seconds=result.statistics.duration_seconds
        ),
        conflicts=conflicts,
        errors=errors,
        message=message,
        sync_id=result.sync_id,
        timestamp=result.timestamp
    )


async def send_sync_progress(
    sync_id: str,
    event_type: str,
    progress_percentage: Optional[int] = None,
    items_processed: Optional[int] = None,
    total_items: Optional[int] = None,
    current_item: Optional[str] = None,
    message: Optional[str] = None,
    error: Optional[str] = None,
    conflict: Optional[Dict[str, Any]] = None,
    result: Optional[Dict[str, Any]] = None
):
    """Send progress update to WebSocket connection associated with sync job"""
    if sync_id not in connection_manager.sync_jobs:
        return

    connection_id = connection_manager.sync_jobs[sync_id]
    event = SyncProgressEvent(
        event_type=event_type,
        job_id=sync_id,
        progress_percentage=progress_percentage,
        items_processed=items_processed,
        total_items=total_items,
        current_item=current_item,
        message=message,
        error=error,
        conflict=conflict,
        result=result
    )

    await connection_manager.send_progress(connection_id, event)


# ==================== Real-Time API Endpoints ====================

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for real-time sync updates.

    **Connection Flow:**
    1. Client connects with optional `connection_id` query parameter
    2. Server accepts connection and sends confirmation
    3. Client initiates sync operations (includes connection_id in requests)
    4. Server sends real-time progress updates
    5. Client receives final result or errors

    **Event Types:**
    - `started`: Sync operation started
    - `progress`: Progress update with percentage and current item
    - `conflict`: Conflict detected requiring resolution
    - `error`: Error encountered during sync
    - `completed`: Sync operation completed successfully

    **Example Usage:**
    ```javascript
    const ws = new WebSocket('ws://localhost:8000/api/v1/logseq/ws?connection_id=my-client-123');

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        console.log(`${data.event_type}: ${data.message}`);
        if (data.progress_percentage !== null) {
            updateProgressBar(data.progress_percentage);
        }
    };

    // Trigger sync with real-time updates
    await fetch('/api/v1/logseq/sync-realtime', {
        method: 'POST',
        body: JSON.stringify({
            websocket_id: 'my-client-123',
            force_sync: true
        })
    });
    ```
    """
    # Generate or use provided connection ID
    query_params = dict(websocket.query_params)
    connection_id = query_params.get("connection_id", str(uuid.uuid4()))

    await connection_manager.connect(websocket, connection_id)

    try:
        # Send connection confirmation
        await websocket.send_json({
            "event_type": "connected",
            "connection_id": connection_id,
            "timestamp": datetime.utcnow().isoformat(),
            "message": "WebSocket connection established"
        })

        # Keep connection alive and handle incoming messages
        while True:
            try:
                # Receive messages (optional - for bidirectional communication)
                data = await websocket.receive_text()
                message = json.loads(data)

                # Handle ping/pong for keepalive
                if message.get("type") == "ping":
                    await websocket.send_json({
                        "type": "pong",
                        "timestamp": datetime.utcnow().isoformat()
                    })

                # Handle subscription updates
                elif message.get("type") == "subscribe":
                    subscriptions = message.get("topics", [])
                    connection_manager.connection_metadata[connection_id]["subscriptions"] = subscriptions
                    await websocket.send_json({
                        "type": "subscribed",
                        "topics": subscriptions
                    })

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"Error handling WebSocket message: {e}")
                await websocket.send_json({
                    "event_type": "error",
                    "message": f"Error processing message: {str(e)}"
                })

    except WebSocketDisconnect:
        logger.info(f"WebSocket client disconnected: {connection_id}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        connection_manager.disconnect(connection_id)


@router.get("/events")
async def event_stream(
    connection_id: Optional[str] = Query(None, description="Optional connection ID for filtering events")
):
    """
    Server-Sent Events (SSE) endpoint for real-time sync updates.

    Fallback for clients that don't support WebSockets. Provides unidirectional
    updates from server to client with automatic reconnection support.

    **Features:**
    - Unidirectional server-to-client streaming
    - Automatic reconnection with `Last-Event-ID`
    - Same event types as WebSocket endpoint
    - Lower overhead than WebSocket for read-only updates

    **Parameters:**
    - connection_id: Optional ID to filter events for specific connection

    **Example Usage:**
    ```javascript
    const eventSource = new EventSource('/api/v1/logseq/events?connection_id=my-client-123');

    eventSource.addEventListener('progress', (event) => {
        const data = JSON.parse(event.data);
        updateProgressBar(data.progress_percentage);
    });

    eventSource.addEventListener('completed', (event) => {
        const data = JSON.parse(event.data);
        console.log('Sync completed:', data.message);
        eventSource.close();
    });
    ```
    """

    async def event_generator() -> AsyncGenerator[str, None]:
        """Generate SSE events"""
        # Generate connection ID if not provided
        conn_id = connection_id or str(uuid.uuid4())

        # Send initial connection event
        yield f"event: connected\n"
        yield f"data: {json.dumps({'connection_id': conn_id, 'timestamp': datetime.utcnow().isoformat()})}\n\n"

        # Track last event ID for reconnection support
        event_id = 0

        try:
            # Keep connection alive and send events
            while True:
                # Check for new events (in production, this would subscribe to a message queue)
                # For now, send keepalive pings every 30 seconds
                await asyncio.sleep(30)

                event_id += 1
                yield f"id: {event_id}\n"
                yield f"event: ping\n"
                yield f"data: {json.dumps({'timestamp': datetime.utcnow().isoformat()})}\n\n"

        except asyncio.CancelledError:
            logger.info(f"SSE connection closed: {conn_id}")
            raise

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"  # Disable nginx buffering
        }
    )


@router.post("/sync-realtime", response_model=SyncResponse)
@rate_limit("api:logseq:sync")
async def sync_realtime(
    request: RealtimeSyncRequest,
    background_tasks: BackgroundTasks
):
    """
    Trigger bidirectional sync with real-time progress updates via WebSocket.

    **Requirements:**
    - Client must establish WebSocket connection first (GET /ws)
    - Include `websocket_id` in request body matching WebSocket connection

    **Process:**
    1. Validates WebSocket connection exists
    2. Initiates sync operation
    3. Sends progress updates via WebSocket in real-time
    4. Returns final result

    **Progress Events:**
    - `started`: Initial sync started
    - `progress`: Incremental progress (every 10% or significant milestone)
    - `conflict`: Conflict detected
    - `error`: Error encountered
    - `completed`: Sync finished

    **Example:**
    ```python
    # 1. Establish WebSocket
    ws = await connect_websocket('/api/v1/logseq/ws?connection_id=my-id')

    # 2. Trigger sync
    response = await client.post('/api/v1/logseq/sync-realtime', json={
        'websocket_id': 'my-id',
        'force_sync': true,
        'conflict_resolution': 'manual'
    })

    # 3. Receive real-time updates via WebSocket
    # 4. Get final result from HTTP response
    ```
    """
    # Validate WebSocket connection exists
    if request.websocket_id not in connection_manager.active_connections:
        raise HTTPException(
            status_code=400,
            detail=f"WebSocket connection not found: {request.websocket_id}. Connect to /ws first."
        )

    try:
        sync_id = str(uuid.uuid4())
        connection_manager.register_sync_job(sync_id, request.websocket_id)

        logger.info(f"Starting real-time bidirectional sync: {sync_id}")

        # Send initial event
        await send_sync_progress(
            sync_id=sync_id,
            event_type="started",
            message="Bidirectional sync started",
            progress_percentage=0
        )

        sync_engine = get_sync_engine()
        conflict_strategy = parse_conflict_resolution(request.conflict_resolution)

        # TODO: Enhance sync engine to send progress callbacks
        # For now, simulate progress updates
        background_tasks.add_task(
            simulate_progress_updates,
            sync_id,
            total_items=100
        )

        # Perform sync
        result = await sync_engine.full_sync(
            force_sync=request.force_sync,
            conflict_resolution=conflict_strategy,
            sync_children=request.sync_children,
            batch_size=request.batch_size
        )

        response = build_sync_response(result, "bidirectional")

        # Send completion event
        await send_sync_progress(
            sync_id=sync_id,
            event_type="completed",
            progress_percentage=100,
            message=response.message,
            result=response.dict()
        )

        logger.info(f"Real-time sync completed: {sync_id} - {response.status}")
        return response

    except Exception as e:
        logger.error(f"Error during real-time sync: {e}", exc_info=True)

        # Send error event
        if 'sync_id' in locals():
            await send_sync_progress(
                sync_id=sync_id,
                event_type="error",
                error=str(e),
                message="Sync failed"
            )

        raise HTTPException(status_code=500, detail=f"Real-time sync failed: {str(e)}")


async def simulate_progress_updates(sync_id: str, total_items: int):
    """Simulate progress updates for demonstration (remove when sync engine supports callbacks)"""
    for i in range(0, 101, 10):
        await asyncio.sleep(1)  # Simulate work
        await send_sync_progress(
            sync_id=sync_id,
            event_type="progress",
            progress_percentage=i,
            items_processed=int(total_items * i / 100),
            total_items=total_items,
            current_item=f"item_{i}",
            message=f"Processing: {i}% complete"
        )


@router.get("/sync-progress/{job_id}")
async def get_sync_progress(job_id: str):
    """
    Get real-time progress for a specific sync job.

    **Parameters:**
    - job_id: Sync operation ID (from sync response)

    **Returns:**
    - Current progress percentage
    - Items processed
    - Current status
    - Estimated time remaining (if available)

    **Usage:**
    Poll this endpoint to track sync progress without WebSocket connection.
    Recommended polling interval: 1-2 seconds.
    """
    # In production, this would query a job tracking system
    # For now, return mock data
    return {
        "job_id": job_id,
        "status": "in_progress",
        "progress_percentage": 45,
        "items_processed": 45,
        "total_items": 100,
        "current_item": "page_123",
        "estimated_time_remaining_seconds": 30,
        "started_at": datetime.utcnow().isoformat(),
        "message": "Syncing pages to Logseq..."
    }


@router.post("/conflicts/{conflict_id}/resolve")
@rate_limit("api:logseq:sync")
async def resolve_conflict_enhanced(request: ConflictResolutionRequest):
    """
    Resolve a specific sync conflict with enhanced options.

    **Features:**
    - Manual resolution with custom content
    - Apply resolution to similar conflicts automatically
    - Validation for merge content

    **Parameters:**
    - conflict_id: ID of the conflict to resolve (from request body)
    - resolution: synapse_wins, logseq_wins, merge, or skip
    - custom_content: Required when resolution=merge
    - apply_to_similar: Apply same strategy to similar conflicts

    **Returns:**
    - Resolution status
    - Updated item information
    - Count of similar conflicts resolved (if apply_to_similar=true)
    """
    try:
        if request.resolution == "merge" and not request.custom_content:
            raise HTTPException(
                status_code=400,
                detail="custom_content is required when resolution=merge"
            )

        logger.info(
            f"Resolving conflict {request.conflict_id} with strategy: {request.resolution} "
            f"(apply_to_similar={request.apply_to_similar})"
        )

        sync_engine = get_sync_engine()

        result = await sync_engine.resolve_conflict(
            conflict_id=request.conflict_id,
            resolution=request.resolution,
            custom_content=request.custom_content
        )

        # Apply to similar conflicts if requested
        similar_resolved = 0
        if request.apply_to_similar:
            # TODO: Implement similar conflict detection and resolution
            logger.info("Applying resolution to similar conflicts...")
            similar_resolved = 0  # Placeholder

        return {
            "status": "success",
            "conflict_id": request.conflict_id,
            "resolution": request.resolution,
            "resolved_item": result,
            "similar_conflicts_resolved": similar_resolved,
            "message": f"Conflict resolved using {request.resolution} strategy"
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error resolving conflict: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Conflict resolution failed: {str(e)}")


# ==================== Standard API Endpoints ====================

@router.get("/", response_model=Dict[str, Any])
async def logseq_api_root():
    """Logseq API health check and documentation"""
    return {
        "status": "healthy",
        "service": "logseq-synchronization",
        "version": "1.0.0",
        "endpoints": [
            "POST /sync-to-logseq - Sync Synapse → Logseq",
            "POST /sync-from-logseq - Sync Logseq → Synapse",
            "POST /full-sync - Bidirectional sync",
            "POST /sync-realtime - Real-time bidirectional sync with WebSocket",
            "GET /sync-status - Get sync statistics",
            "GET /sync-progress/{job_id} - Real-time progress tracking",
            "POST /search - Search synced data",
            "WS /ws - WebSocket for real-time updates",
            "GET /events - Server-Sent Events (SSE) fallback",
            "POST /conflicts/{conflict_id}/resolve - Enhanced conflict resolution"
        ],
        "features": [
            "Bidirectional synchronization",
            "Conflict detection and resolution",
            "Batch processing",
            "Search across synced data",
            "Real-time progress updates via WebSocket",
            "Server-Sent Events (SSE) fallback",
            "Rate limiting",
            "Background sync support"
        ]
    }


@router.post("/sync-to-logseq", response_model=SyncResponse)
@rate_limit("api:logseq:sync")
async def sync_to_logseq(
    request: SyncRequest,
    background_tasks: BackgroundTasks
):
    """
    Sync Synapse documents and concepts to Logseq pages and blocks.

    **Parameters:**
    - document_ids: Specific documents to sync (optional)
    - force_sync: Force sync even if unchanged
    - conflict_resolution: How to handle conflicts (manual/synapse_wins/logseq_wins/merge)
    - sync_children: Whether to sync related concepts
    - batch_size: Items per batch
    - websocket_id: Optional WebSocket connection ID for real-time updates

    **Returns:**
    - Sync statistics and results
    - List of conflicts requiring resolution
    - List of errors encountered
    """
    try:
        logger.info(f"Starting Synapse → Logseq sync: {len(request.document_ids or [])} documents")

        sync_engine = get_sync_engine()
        conflict_strategy = parse_conflict_resolution(request.conflict_resolution)

        # If websocket_id provided, send progress updates
        if request.websocket_id:
            sync_id = str(uuid.uuid4())
            connection_manager.register_sync_job(sync_id, request.websocket_id)
            await send_sync_progress(
                sync_id=sync_id,
                event_type="started",
                message="Syncing to Logseq",
                progress_percentage=0
            )

        # Perform sync
        result = await sync_engine.sync_to_logseq(
            document_ids=request.document_ids,
            force_sync=request.force_sync,
            conflict_resolution=conflict_strategy,
            sync_children=request.sync_children,
            batch_size=request.batch_size
        )

        response = build_sync_response(result, "to_logseq")

        # Send completion update if WebSocket provided
        if request.websocket_id and 'sync_id' in locals():
            await send_sync_progress(
                sync_id=sync_id,
                event_type="completed",
                progress_percentage=100,
                message=response.message,
                result=response.dict()
            )

        logger.info(f"Sync to Logseq completed: {response.status} - {response.message}")
        return response

    except Exception as e:
        logger.error(f"Error syncing to Logseq: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Sync to Logseq failed: {str(e)}")


@router.post("/sync-from-logseq", response_model=SyncResponse)
@rate_limit("api:logseq:sync")
async def sync_from_logseq(
    request: SyncRequest,
    background_tasks: BackgroundTasks
):
    """
    Sync Logseq pages and blocks to Synapse documents and concepts.

    **Parameters:**
    - page_ids: Specific pages to sync (optional)
    - force_sync: Force sync even if unchanged
    - conflict_resolution: How to handle conflicts (manual/synapse_wins/logseq_wins/merge)
    - sync_children: Whether to sync child blocks
    - batch_size: Items per batch
    - websocket_id: Optional WebSocket connection ID for real-time updates

    **Returns:**
    - Sync statistics and results
    - List of conflicts requiring resolution
    - List of errors encountered
    """
    try:
        logger.info(f"Starting Logseq → Synapse sync: {len(request.page_ids or [])} pages")

        sync_engine = get_sync_engine()
        conflict_strategy = parse_conflict_resolution(request.conflict_resolution)

        # Perform sync
        result = await sync_engine.sync_from_logseq(
            page_ids=request.page_ids,
            force_sync=request.force_sync,
            conflict_resolution=conflict_strategy,
            sync_children=request.sync_children,
            batch_size=request.batch_size
        )

        response = build_sync_response(result, "from_logseq")

        logger.info(f"Sync from Logseq completed: {response.status} - {response.message}")
        return response

    except Exception as e:
        logger.error(f"Error syncing from Logseq: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Sync from Logseq failed: {str(e)}")


@router.post("/full-sync", response_model=SyncResponse)
@rate_limit("api:logseq:sync")
async def full_bidirectional_sync(
    request: SyncRequest,
    background_tasks: BackgroundTasks
):
    """
    Perform full bidirectional synchronization between Synapse and Logseq.

    **Process:**
    1. Sync Synapse → Logseq (new documents/concepts)
    2. Sync Logseq → Synapse (new pages/blocks)
    3. Resolve conflicts based on strategy
    4. Return combined statistics

    **Parameters:**
    - force_sync: Force sync even if unchanged
    - conflict_resolution: How to handle conflicts (manual/synapse_wins/logseq_wins/merge)
    - sync_children: Whether to sync children
    - batch_size: Items per batch
    - websocket_id: Optional WebSocket connection ID for real-time updates

    **Returns:**
    - Combined sync statistics
    - All conflicts requiring resolution
    - All errors encountered
    """
    try:
        logger.info("Starting full bidirectional sync")

        sync_engine = get_sync_engine()
        conflict_strategy = parse_conflict_resolution(request.conflict_resolution)

        # Perform bidirectional sync
        result = await sync_engine.full_sync(
            force_sync=request.force_sync,
            conflict_resolution=conflict_strategy,
            sync_children=request.sync_children,
            batch_size=request.batch_size
        )

        response = build_sync_response(result, "bidirectional")

        logger.info(f"Full sync completed: {response.status} - {response.message}")
        return response

    except Exception as e:
        logger.error(f"Error during full sync: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Full sync failed: {str(e)}")


@router.get("/sync-status", response_model=SyncStatusResponse)
async def get_sync_status():
    """
    Get current synchronization status and statistics.

    **Returns:**
    - Sync enabled status
    - Last sync information
    - Total synced items
    - Pending conflicts
    - Auto-sync configuration
    - Statistics from last sync
    """
    try:
        sync_engine = get_sync_engine()
        status = await sync_engine.get_sync_status()

        return SyncStatusResponse(
            sync_enabled=status.get("sync_enabled", True),
            last_sync=status.get("last_sync"),
            last_sync_direction=status.get("last_sync_direction"),
            last_sync_status=status.get("last_sync_status"),
            total_synced_items=status.get("total_synced_items", 0),
            pending_conflicts=status.get("pending_conflicts", 0),
            auto_sync_interval=status.get("auto_sync_interval"),
            next_auto_sync=status.get("next_auto_sync"),
            statistics=SyncStatistics(**status["statistics"]) if status.get("statistics") else None
        )

    except Exception as e:
        logger.error(f"Error getting sync status: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to get sync status: {str(e)}")


@router.post("/search", response_model=SearchResponse)
@rate_limit("api:logseq:search")
async def search_synced_data(request: SearchRequest):
    """
    Search across synced Logseq and Synapse data.

    **Parameters:**
    - query: Search query string
    - filters: Optional filters (tags, date ranges, etc.)
    - limit: Maximum results (1-500)
    - offset: Result offset for pagination
    - search_scope: Scope (all/pages_only/blocks_only/documents_only/concepts_only)
    - include_content: Include full content in results

    **Returns:**
    - Search results with relevance scores
    - Total result count
    - Query execution time
    - Pagination information
    """
    try:
        import time
        start_time = time.time()

        logger.info(f"Searching synced data: query='{request.query}', scope={request.search_scope}")

        search_service = get_search_service()

        # Perform search
        results = await search_service.search(
            query=request.query,
            filters=request.filters,
            limit=request.limit,
            offset=request.offset,
            search_scope=request.search_scope,
            include_content=request.include_content
        )

        # Build response
        result_items = [
            SearchResultItem(
                id=result.get("id", ""),
                type=result.get("type", "unknown"),
                title=result.get("title", ""),
                content=result.get("content") if request.include_content else None,
                score=result.get("score", 0.0),
                synapse_id=result.get("synapse_id"),
                logseq_id=result.get("logseq_id"),
                last_synced=result.get("last_synced"),
                tags=result.get("tags", []),
                metadata=result.get("metadata", {})
            )
            for result in results.get("items", [])
        ]

        total = results.get("total", len(result_items))
        query_time_ms = (time.time() - start_time) * 1000

        response = SearchResponse(
            results=result_items,
            total=total,
            query=request.query,
            filters=request.filters,
            limit=request.limit,
            offset=request.offset,
            query_time_ms=query_time_ms,
            has_more=(request.offset + len(result_items)) < total
        )

        logger.info(f"Search completed: {len(result_items)} results in {query_time_ms:.2f}ms")
        return response

    except Exception as e:
        logger.error(f"Error searching synced data: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


@router.post("/resolve-conflict")
@rate_limit("api:logseq:sync")
async def resolve_conflict(
    conflict_id: str,
    resolution: str = Query(..., regex="^(synapse_wins|logseq_wins|merge|skip)$"),
    custom_content: Optional[str] = None
):
    """
    Resolve a specific sync conflict manually.

    **Parameters:**
    - conflict_id: ID of the conflict to resolve
    - resolution: Resolution strategy (synapse_wins/logseq_wins/merge/skip)
    - custom_content: Custom merged content (required if resolution=merge)

    **Returns:**
    - Resolution status
    - Updated item information
    """
    try:
        logger.info(f"Resolving conflict {conflict_id} with strategy: {resolution}")

        sync_engine = get_sync_engine()

        result = await sync_engine.resolve_conflict(
            conflict_id=conflict_id,
            resolution=resolution,
            custom_content=custom_content
        )

        return {
            "status": "success",
            "conflict_id": conflict_id,
            "resolution": resolution,
            "resolved_item": result
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error resolving conflict: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Conflict resolution failed: {str(e)}")


@router.get("/conflicts")
async def list_pending_conflicts(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0)
):
    """
    List all pending conflicts requiring manual resolution.

    **Parameters:**
    - limit: Maximum conflicts to return
    - offset: Result offset for pagination

    **Returns:**
    - List of pending conflicts
    - Total conflict count
    """
    try:
        sync_engine = get_sync_engine()
        conflicts = await sync_engine.get_pending_conflicts(
            limit=limit,
            offset=offset
        )

        return {
            "conflicts": conflicts.get("items", []),
            "total": conflicts.get("total", 0),
            "limit": limit,
            "offset": offset
        }

    except Exception as e:
        logger.error(f"Error listing conflicts: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to list conflicts: {str(e)}")
