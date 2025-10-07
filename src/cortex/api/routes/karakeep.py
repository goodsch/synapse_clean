"""
Karakeep API Routes for Second Brain
Provides endpoints for bookmark management, selection, and ingestion from Karakeep.
"""

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field
import os

from src.cortex.integrations.karakeep import KarakeepClient, BookmarkSelectionCriteria, get_karakeep_client
from src.integrations.karakeep_cached import CachedKarakeepClient, get_cached_karakeep_client
from src.cortex.services.karakeep_selector import KarakeepBookmarkSelector, SelectionStrategy, SelectionResult
from src.cortex.ingestion.karakeep import KarakeepIngester
from src.cortex.models.schemas import SourceCreate, SourceType
from src.cortex.services.queue_manager import QueueManager
from src.cortex.models.queue import QueuePriority
from src.cortex.api.middleware.rate_limit import rate_limit
from src.cortex.core.redis_cache import get_cache

router = APIRouter(prefix="/karakeep", tags=["karakeep"])

# Pydantic models for request/response schemas
class KarakeepConfig(BaseModel):
    api_url: str = Field(..., description="Karakeep server URL")
    api_key: str = Field(..., description="Karakeep API key") 
    
class BookmarkSelectionRequest(BaseModel):
    strategy: Optional[str] = Field("research_focused", description="Selection strategy")
    custom_criteria: Optional[Dict[str, Any]] = Field(None, description="Custom selection criteria")
    limit: int = Field(50, description="Maximum bookmarks to select", ge=1, le=500)

class BookmarkIngestionRequest(BaseModel):
    bookmark_ids: List[str] = Field(..., description="List of bookmark IDs to ingest")
    priority: Optional[str] = Field("medium", description="Ingestion priority")

class HealthResponse(BaseModel):
    connected: bool
    authenticated: bool
    server_version: Optional[str] = None
    total_bookmarks: Optional[int] = None
    error: Optional[str] = None

# Global client instance (initialized on startup)
_karakeep_client: Optional[KarakeepClient] = None
_bookmark_selector: Optional[KarakeepBookmarkSelector] = None

def create_karakeep_client() -> KarakeepClient:
    """Create a new Karakeep client or raise error"""
    api_url = os.getenv('KARAKEEP_API_URL')
    api_key = os.getenv('KARAKEEP_API_KEY')
    
    if not api_url or not api_key:
        raise HTTPException(
            status_code=400, 
            detail="Karakeep not configured. Set KARAKEEP_API_URL and KARAKEEP_API_KEY environment variables."
        )
    
    return KarakeepClient(api_url, api_key)

def get_bookmark_selector() -> KarakeepBookmarkSelector:
    """Get bookmark selector or raise error"""
    global _bookmark_selector
    
    if _bookmark_selector is None:
        client = get_karakeep_client()
        _bookmark_selector = KarakeepBookmarkSelector(client)
    
    return _bookmark_selector

# Health and configuration endpoints
@router.get("/health", response_model=HealthResponse)
@rate_limit("api:karakeep:list")  # Light rate limit for health checks
async def check_karakeep_health():
    """Check Karakeep connection and server status"""
    try:
        client = create_karakeep_client()
        
        async with client:
            # Test connection with a simple request
            result = await client.get_bookmarks(limit=1)
            bookmarks = result.get('bookmarks', [])
            
            # Get a rough total count (limited by what we can fetch)
            total_result = await client.get_bookmarks(limit=100)
            total_bookmarks = len(total_result.get('bookmarks', []))
        
        return HealthResponse(
            connected=True,
            authenticated=True,
            total_bookmarks=total_bookmarks,
            error=None
        )
        
    except HTTPException:
        raise
    except Exception as e:
        error_msg = str(e)
        
        # Parse common errors for better user feedback
        if "401" in error_msg or "Unauthorized" in error_msg:
            error_msg = "Authentication failed. Please check your API key format and permissions. API keys should be in format 'ak2_id_secret' or 'ak1_id_secret'."
        elif "400" in error_msg or "Bad Request" in error_msg:
            error_msg = "Bad request. The Karakeep API may have changed or the endpoint is incorrect."
        elif "Connection" in error_msg or "timeout" in error_msg.lower():
            error_msg = f"Cannot connect to Karakeep server. Please check if {os.getenv('KARAKEEP_API_URL')} is accessible."
        
        # Check if we can at least reach the server
        connected = False
        try:
            async with client.session.get(client.api_url.replace('/api/v1', '/health')):
                connected = True
        except:
            pass
        
        return HealthResponse(
            connected=connected,
            authenticated=False,
            error=error_msg
        )

@router.get("/config")
async def get_karakeep_config():
    """Get current Karakeep configuration (without sensitive data)"""
    api_url = os.getenv('KARAKEEP_API_URL')
    sync_enabled = os.getenv('KARAKEEP_SYNC_ENABLED', 'true').lower() == 'true'
    sync_interval = int(os.getenv('KARAKEEP_AUTO_SYNC_INTERVAL', '3600'))
    
    return {
        "api_url": api_url,
        "configured": bool(api_url and os.getenv('KARAKEEP_API_KEY')),
        "sync_enabled": sync_enabled,
        "sync_interval_seconds": sync_interval,
        "default_criteria": os.getenv('KARAKEEP_DEFAULT_CRITERIA', 'favourited_only')
    }

@router.post("/config")
async def set_karakeep_config(config: KarakeepConfig):
    """Set Karakeep configuration (Note: This only validates the config in production, you'd need to save to env file)"""
    try:
        # Test the configuration by creating a client and testing connection
        test_client = KarakeepClient(config.api_url, config.api_key)
        
        async with test_client:
            # Test with a simple request
            await test_client.get_bookmarks(limit=1)
        
        return {
            "success": True,
            "message": "Configuration tested successfully! Note: Configuration is not persisted - update your .env file to make it permanent.",
            "config": {
                "api_url": config.api_url,
                "configured": True
            }
        }
        
    except Exception as e:
        error_msg = str(e)
        if "401" in error_msg or "Unauthorized" in error_msg:
            error_msg = "Authentication failed. Please check your API key."
        elif "400" in error_msg:
            error_msg = "Bad request. Please check your API URL format."
        elif "Connection" in error_msg or "timeout" in error_msg.lower():
            error_msg = f"Cannot connect to {config.api_url}. Please check if the server is accessible."
        
        raise HTTPException(status_code=400, detail=f"Configuration test failed: {error_msg}")

# Bookmark browsing endpoints
@router.get("/bookmarks")
@rate_limit("api:karakeep:list")
async def list_bookmarks(
    limit: int = Query(50, description="Number of bookmarks to return", ge=1, le=500),
    archived: Optional[bool] = Query(None, description="Filter by archived status"),
    favourited: Optional[bool] = Query(None, description="Filter by favourited status"),
    search: Optional[str] = Query(None, description="Search query"),
    tags: Optional[str] = Query(None, description="Comma-separated list of tags"),
    include_content: bool = Query(True, description="Include full content in response")
):
    """Get bookmarks with filtering options (cached)"""
    try:
        # Use cached client for better performance
        client = get_cached_karakeep_client()
        
        async with client:
            if search:
                result = await client.search_bookmarks(search, limit=limit)
                bookmarks = result.get('bookmarks', []) if isinstance(result, dict) else result
            elif tags:
                tag_list = [tag.strip() for tag in tags.split(',')]
                # Get bookmarks for first tag, then filter by others
                result = await client.get_bookmarks_by_tag(tag_list[0])
                bookmarks = result.get('bookmarks', []) if isinstance(result, dict) else result
                if len(tag_list) > 1:
                    # Filter by additional tags (simple implementation)
                    bookmarks = [
                        b for b in bookmarks 
                        if all(tag in [t['name'] for t in b.get('tags', [])] for tag in tag_list[1:])
                    ]
                bookmarks = bookmarks[:limit]
            else:
                result = await client.get_bookmarks(
                    limit=limit,
                    archived=archived,
                    favourited=favourited,
                    include_content=include_content
                )
                bookmarks = result.get('bookmarks', []) if isinstance(result, dict) else result
        
        return {
            "bookmarks": bookmarks,
            "count": len(bookmarks),
            "filters": {
                "archived": archived,
                "favourited": favourited,
                "search": search,
                "tags": tags
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch bookmarks: {str(e)}")

@router.get("/bookmarks/{bookmark_id}")
async def get_bookmark_details(bookmark_id: str):
    """Get detailed information about a specific bookmark"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        async with client:
            bookmark = await client.get_bookmark_by_id(bookmark_id)
            
            if not bookmark:
                raise HTTPException(status_code=404, detail="Bookmark not found")
            
            return bookmark
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch bookmark: {str(e)}")

@router.get("/tags")
async def list_tags():
    """Get all available tags"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        async with client:
            tags = await client.get_tags()
            
            return {
                "tags": tags,
                "count": len(tags)
            }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch tags: {str(e)}")

@router.get("/lists")
async def list_bookmark_lists():
    """Get all bookmark lists"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        async with client:
            lists = await client.get_lists()
            
            return {
                "lists": lists,
                "count": len(lists)
            }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch lists: {str(e)}")

@router.get("/lists/{list_id}/bookmarks")
async def get_bookmarks_in_list(
    list_id: str,
    limit: int = Query(50, description="Number of bookmarks to return", ge=1, le=500)
):
    """Get bookmarks from a specific list"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        async with client:
            bookmarks = await client.get_bookmarks_in_list(list_id)
            
            # Apply limit
            bookmarks = bookmarks[:limit]
            
            return {
                "bookmarks": bookmarks,
                "count": len(bookmarks),
                "list_id": list_id
            }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch bookmarks from list: {str(e)}")

# Bookmark selection endpoints
@router.get("/selection/strategies")
async def list_selection_strategies():
    """Get available bookmark selection strategies"""
    return {
        "strategies": [
            {
                "name": strategy.value,
                "display_name": strategy.value.replace('_', ' ').title(),
                "description": _get_strategy_description(strategy)
            }
            for strategy in SelectionStrategy
        ],
        "default": SelectionStrategy.RESEARCH_FOCUSED.value
    }

@router.post("/bookmarks/select")
@rate_limit("api:karakeep:search")
async def select_bookmarks_for_ingestion(request: BookmarkSelectionRequest):
    """Select bookmarks for ingestion based on strategy or custom criteria"""
    try:
        selector = get_bookmark_selector()
        
        # Convert strategy string to enum
        strategy = None
        if request.strategy:
            try:
                strategy = SelectionStrategy(request.strategy)
            except ValueError:
                raise HTTPException(status_code=400, detail=f"Invalid strategy: {request.strategy}")
        
        # Select bookmarks
        if request.custom_criteria:
            # Use custom criteria
            criteria = BookmarkSelectionCriteria(**request.custom_criteria)
            result = await selector.select_bookmarks_by_criteria(criteria)
        else:
            # Use strategy
            result = await selector.select_bookmarks_for_ingestion(
                strategy or SelectionStrategy.RESEARCH_FOCUSED
            )
        
        # Apply limit
        selected_bookmarks = result.selected_bookmarks[:request.limit]
        
        return {
            "selected_bookmarks": [bookmark.model_dump() for bookmark in selected_bookmarks],
            "count": len(selected_bookmarks),
            "total_available": result.total_evaluated,
            "selection_strategy": request.strategy or SelectionStrategy.RESEARCH_FOCUSED.value,
            "criteria_used": result.criteria_used,
            "quality_stats": result.quality_stats
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Bookmark selection failed: {str(e)}")

@router.get("/bookmarks/unprocessed")
async def get_unprocessed_bookmarks(
    since: Optional[str] = Query(None, description="ISO datetime to get bookmarks since"),
    limit: int = Query(50, description="Number of bookmarks to return", ge=1, le=500)
):
    """Get bookmarks that haven't been processed yet"""
    try:
        selector = get_bookmark_selector()
        
        # Parse datetime if provided
        since_dt = None
        if since:
            try:
                since_dt = datetime.fromisoformat(since.replace('Z', '+00:00'))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid datetime format")
        
        unprocessed = await selector.get_unprocessed_bookmarks(last_check=since_dt)
        
        # Apply limit
        unprocessed = unprocessed[:limit]
        
        return {
            "unprocessed_bookmarks": [bookmark.model_dump() for bookmark in unprocessed],
            "count": len(unprocessed),
            "since": since
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get unprocessed bookmarks: {str(e)}")

# Ingestion endpoints
@router.post("/bookmarks/ingest")
@rate_limit("api:karakeep:ingest")
async def ingest_selected_bookmarks(
    request: BookmarkIngestionRequest,
    background_tasks: BackgroundTasks
):
    """Queue selected bookmarks for ingestion into the knowledge graph"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        queue_manager = QueueManager()
        
        ingestion_results = []
        
        async with client:
            for bookmark_id in request.bookmark_ids:
                # Fetch bookmark details
                bookmark_data = await client.get_bookmark_by_id(bookmark_id)
                
                if not bookmark_data:
                    ingestion_results.append({
                        "bookmark_id": bookmark_id,
                        "status": "error",
                        "error": "Bookmark not found"
                    })
                    continue
                
                try:
                    # Convert string priority to QueuePriority enum
                    priority_map = {
                        'low': QueuePriority.LOW,
                        'normal': QueuePriority.NORMAL, 
                        'high': QueuePriority.HIGH,
                        'urgent': QueuePriority.URGENT
                    }
                    queue_priority = priority_map.get(request.priority, QueuePriority.NORMAL)
                    
                    # Get bookmark URL
                    bookmark_url = bookmark_data.content.get('url') if bookmark_data.content else None
                    
                    # Queue for processing using QueueManager API
                    queue_item = await queue_manager.add_item(
                        url=bookmark_url,
                        title=bookmark_data.title or f"Karakeep Bookmark {bookmark_id[:8]}",
                        description=bookmark_data.summary,
                        tags=[tag['name'] for tag in (bookmark_data.tags or []) if 'name' in tag],
                        priority=queue_priority,
                        added_by="karakeep_integration",
                        metadata={
                            'karakeep_data': bookmark_data,
                            'bookmark_id': bookmark_id,
                            'source_type': 'karakeep_bookmark'
                        }
                    )
                    
                    ingestion_results.append({
                        "bookmark_id": bookmark_id,
                        "status": "queued",
                        "queue_item_id": queue_item.id,
                        "title": queue_item.title
                    })
                    
                except Exception as e:
                    ingestion_results.append({
                        "bookmark_id": bookmark_id,
                        "status": "error",
                        "error": str(e)
                    })
        
        # Summary statistics
        success_count = len([r for r in ingestion_results if r['status'] == 'queued'])
        error_count = len([r for r in ingestion_results if r['status'] == 'error'])
        
        return {
            "message": f"Queued {success_count} bookmarks for ingestion",
            "results": ingestion_results,
            "summary": {
                "total_requested": len(request.bookmark_ids),
                "successfully_queued": success_count,
                "errors": error_count
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")

# Sync and automation endpoints
@router.post("/sync")
@rate_limit("api:karakeep:sync")
async def sync_karakeep_bookmarks(
    background_tasks: BackgroundTasks,
    strategy: str = Query("research_focused", description="Selection strategy for sync"),
    limit: int = Query(100, description="Maximum bookmarks to sync", ge=1, le=1000),
    force: bool = Query(False, description="Force sync even if recently synced")
):
    """Manually trigger Karakeep bookmark sync"""
    try:
        # Check if sync is enabled
        sync_enabled = os.getenv('KARAKEEP_SYNC_ENABLED', 'true').lower() == 'true'
        if not sync_enabled and not force:
            raise HTTPException(status_code=400, detail="Karakeep sync is disabled")
        
        # Add sync task to background
        background_tasks.add_task(
            _perform_bookmark_sync,
            strategy=strategy,
            limit=limit
        )
        
        return {
            "message": "Karakeep sync started",
            "strategy": strategy,
            "limit": limit,
            "background_task": True
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sync initiation failed: {str(e)}")

@router.get("/sync/status")
async def get_sync_status():
    """Get status of Karakeep sync operations"""
    # This would typically check a database or cache for sync status
    # For now, return basic configuration info
    return {
        "sync_enabled": os.getenv('KARAKEEP_SYNC_ENABLED', 'true').lower() == 'true',
        "sync_interval": int(os.getenv('KARAKEEP_AUTO_SYNC_INTERVAL', '3600')),
        "last_sync": None,  # TODO: Implement sync tracking
        "next_sync": None,  # TODO: Implement sync scheduling
        "sync_in_progress": False  # TODO: Implement sync status tracking
    }

# Analytics and insights endpoints
@router.get("/analytics/bookmarks")
async def get_bookmark_analytics():
    """Get analytics about Karakeep bookmarks"""
    try:
        client = get_karakeep_client()
        if not client:
            raise HTTPException(status_code=503, detail="Karakeep not configured")
            
        async with client:
            # Get recent bookmarks for analysis
            recent_bookmarks = await client.get_bookmarks(limit=500)
        
        # Basic analytics
        total_bookmarks = len(recent_bookmarks)
        favourited_count = len([b for b in recent_bookmarks if b.get('favourited')])
        archived_count = len([b for b in recent_bookmarks if b.get('archived')])
        
        # Content type breakdown
        type_counts = {}
        for bookmark in recent_bookmarks:
            content_type = bookmark.get('content', {}).get('type', 'unknown')
            type_counts[content_type] = type_counts.get(content_type, 0) + 1
        
        # Tag analysis
        all_tags = []
        for bookmark in recent_bookmarks:
            tags = bookmark.get('tags', [])
            all_tags.extend([tag.get('name') for tag in tags if tag.get('name')])
        
        tag_counts = {}
        for tag in all_tags:
            tag_counts[tag] = tag_counts.get(tag, 0) + 1
        
        top_tags = sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)[:20]
        
        return {
            "total_bookmarks": total_bookmarks,
            "favourited": favourited_count,
            "archived": archived_count,
            "content_types": type_counts,
            "top_tags": [{"name": name, "count": count} for name, count in top_tags],
            "analysis_scope": f"Last {total_bookmarks} bookmarks"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analytics failed: {str(e)}")

# Helper functions
async def _perform_bookmark_sync(strategy: str, limit: int):
    """Background task to perform bookmark sync"""
    try:
        selector = get_bookmark_selector()
        queue_manager = QueueManager()
        
        # Convert strategy
        selection_strategy = SelectionStrategy(strategy)
        
        # Select bookmarks for ingestion
        result = await selector.select_bookmarks_for_ingestion(selection_strategy)
        
        # Queue selected bookmarks (up to limit)
        bookmarks_to_queue = result.selected_bookmarks[:limit]
        
        for bookmark in bookmarks_to_queue:
            source = Source(
                url=bookmark.url or f"karakeep://bookmark/{bookmark.id}",
                title=bookmark.title or f"Karakeep Bookmark {bookmark.id[:8]}",
                source_type=SourceType.KARAKEEP_BOOKMARK,
                metadata={
                    'karakeep_data': bookmark.model_dump(),
                    'bookmark_id': bookmark.id,
                    'sync_strategy': strategy,
                    'auto_sync': True
                }
            )
            
            queue_manager.add_source(source, priority='medium')
        
        print(f"Karakeep sync completed: queued {len(bookmarks_to_queue)} bookmarks")
        
    except Exception as e:
        print(f"Karakeep sync failed: {str(e)}")

def _get_strategy_description(strategy: SelectionStrategy) -> str:
    """Get human-readable description of selection strategy"""
    descriptions = {
        SelectionStrategy.RESEARCH_FOCUSED: "Prioritizes bookmarks tagged for research, learning, and reference",
        SelectionStrategy.RECENT_FAVORITES: "Selects recently favorited bookmarks with good content quality",
        SelectionStrategy.LEARNING_MATERIALS: "Focuses on educational content like tutorials, guides, and documentation",
        SelectionStrategy.HIGH_QUALITY: "Selects bookmarks with high content quality scores and engagement",
        SelectionStrategy.AI_TAGGED: "Prioritizes bookmarks with AI-generated tags and summaries",
        SelectionStrategy.COMPREHENSIVE: "Broad selection including various content types and topics"
    }
    return descriptions.get(strategy, "Custom selection strategy")