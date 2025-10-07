"""
Ingestion Manager
Orchestrates all ingestion operations with queues, priorities, and progress tracking.
"""

import asyncio
import logging
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Union, Callable, AsyncGenerator
from dataclasses import dataclass, field, asdict
from enum import Enum
import heapq
from collections import defaultdict, deque
import hashlib
import uuid

import aiofiles
import aiohttp
from pydantic import BaseModel, validator

from .unified_ingester import UnifiedIngester, IngestionConfig, ContentChunk, ContentMetadata
from .processors.semantic_processor import SemanticProcessor, SemanticAnalysis
from .processors.metadata_extractor import MetadataExtractor, ComprehensiveMetadata
from .processors.quality_assessor import QualityAssessor, ComprehensiveQualityAssessment
from .processors.chunk_optimizer import ChunkOptimizer, ChunkingConfig, OptimizedChunk


class IngestionPriority(Enum):
    """Priority levels for ingestion tasks."""
    LOW = 1
    NORMAL = 2
    HIGH = 3
    URGENT = 4
    CRITICAL = 5


class TaskStatus(Enum):
    """Status of ingestion tasks."""
    PENDING = "pending"
    QUEUED = "queued" 
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
    PAUSED = "paused"


@dataclass
class IngestionTask:
    """Represents an ingestion task."""
    task_id: str
    source: Union[str, Path]
    priority: IngestionPriority
    created_at: datetime
    status: TaskStatus = TaskStatus.PENDING
    progress: float = 0.0
    error_message: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    config: Optional[IngestionConfig] = None
    chunk_config: Optional[ChunkingConfig] = None
    enable_semantic_analysis: bool = True
    enable_quality_assessment: bool = True
    retry_count: int = 0
    max_retries: int = 3
    
    def __lt__(self, other):
        """For priority queue ordering (higher priority first)."""
        return self.priority.value > other.priority.value


@dataclass 
class IngestionResult:
    """Results of an ingestion operation."""
    task_id: str
    source: Union[str, Path]
    status: TaskStatus
    chunks: List[ContentChunk] = field(default_factory=list)
    optimized_chunks: List[OptimizedChunk] = field(default_factory=list)
    metadata: Optional[ComprehensiveMetadata] = None
    semantic_analysis: Optional[SemanticAnalysis] = None
    quality_assessment: Optional[ComprehensiveQualityAssessment] = None
    processing_time: float = 0.0
    error_message: Optional[str] = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None


@dataclass
class BatchIngestionRequest:
    """Request for batch ingestion."""
    sources: List[Union[str, Path]]
    priority: IngestionPriority = IngestionPriority.NORMAL
    config: Optional[IngestionConfig] = None
    chunk_config: Optional[ChunkingConfig] = None
    enable_semantic_analysis: bool = True
    enable_quality_assessment: bool = True
    progress_callback: Optional[Callable[[str, float], None]] = None
    batch_name: Optional[str] = None


class ProgressTracker:
    """Tracks progress of ingestion operations."""
    
    def __init__(self):
        self.task_progress: Dict[str, float] = {}
        self.callbacks: Dict[str, List[Callable]] = defaultdict(list)
        self.logger = logging.getLogger(__name__)
    
    def add_callback(self, task_id: str, callback: Callable[[str, float], None]):
        """Add progress callback for task."""
        self.callbacks[task_id].append(callback)
    
    async def update_progress(self, task_id: str, progress: float):
        """Update task progress and notify callbacks."""
        self.task_progress[task_id] = min(1.0, max(0.0, progress))
        
        # Notify callbacks
        for callback in self.callbacks.get(task_id, []):
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(task_id, progress)
                else:
                    callback(task_id, progress)
            except Exception as e:
                self.logger.warning(f"Progress callback error for task {task_id}: {e}")
    
    def get_progress(self, task_id: str) -> float:
        """Get current progress for task."""
        return self.task_progress.get(task_id, 0.0)
    
    def remove_task(self, task_id: str):
        """Remove task from progress tracking."""
        self.task_progress.pop(task_id, None)
        self.callbacks.pop(task_id, None)


class IngestionQueue:
    """Priority queue for ingestion tasks."""
    
    def __init__(self, max_size: Optional[int] = None):
        self.queue = []
        self.task_map: Dict[str, IngestionTask] = {}
        self.max_size = max_size
        self.lock = asyncio.Lock()
    
    async def put(self, task: IngestionTask):
        """Add task to queue."""
        async with self.lock:
            if self.max_size and len(self.queue) >= self.max_size:
                raise ValueError("Queue is full")
            
            heapq.heappush(self.queue, task)
            self.task_map[task.task_id] = task
            task.status = TaskStatus.QUEUED
    
    async def get(self) -> Optional[IngestionTask]:
        """Get highest priority task from queue."""
        async with self.lock:
            if not self.queue:
                return None
            
            task = heapq.heappop(self.queue)
            if task.task_id in self.task_map:
                del self.task_map[task.task_id]
            
            return task
    
    async def cancel_task(self, task_id: str) -> bool:
        """Cancel a queued task."""
        async with self.lock:
            if task_id in self.task_map:
                task = self.task_map[task_id]
                task.status = TaskStatus.CANCELLED
                # Remove from priority queue (will be filtered out on get)
                return True
            return False
    
    async def get_task(self, task_id: str) -> Optional[IngestionTask]:
        """Get task by ID."""
        return self.task_map.get(task_id)
    
    async def size(self) -> int:
        """Get queue size."""
        async with self.lock:
            return len(self.queue)
    
    async def list_tasks(self) -> List[IngestionTask]:
        """List all queued tasks."""
        async with self.lock:
            return list(self.task_map.values())


class WorkerPool:
    """Pool of worker coroutines for processing ingestion tasks."""
    
    def __init__(self, manager: 'IngestionManager', worker_count: int = 3):
        self.manager = manager
        self.worker_count = worker_count
        self.workers: List[asyncio.Task] = []
        self.running = False
        self.logger = logging.getLogger(__name__)
    
    async def start(self):
        """Start worker pool."""
        if self.running:
            return
        
        self.running = True
        self.workers = []
        
        for i in range(self.worker_count):
            worker = asyncio.create_task(self._worker(f"worker_{i}"))
            self.workers.append(worker)
        
        self.logger.info(f"Started {self.worker_count} ingestion workers")
    
    async def stop(self):
        """Stop worker pool."""
        if not self.running:
            return
        
        self.running = False
        
        # Cancel all workers
        for worker in self.workers:
            worker.cancel()
        
        # Wait for workers to finish
        await asyncio.gather(*self.workers, return_exceptions=True)
        
        self.workers.clear()
        self.logger.info("Stopped all ingestion workers")
    
    async def _worker(self, worker_name: str):
        """Worker coroutine that processes tasks from the queue."""
        self.logger.info(f"Started ingestion worker: {worker_name}")
        
        while self.running:
            try:
                # Get task from queue
                task = await self.manager.queue.get()
                
                if task is None:
                    # No tasks available, wait a bit
                    await asyncio.sleep(0.1)
                    continue
                
                if task.status == TaskStatus.CANCELLED:
                    continue
                
                # Process task
                self.logger.info(f"Worker {worker_name} processing task {task.task_id}")
                await self.manager._process_single_task(task)
                
            except asyncio.CancelledError:
                break
            except Exception as e:
                self.logger.error(f"Worker {worker_name} error: {e}")
                await asyncio.sleep(1)  # Brief pause on error
        
        self.logger.info(f"Stopped ingestion worker: {worker_name}")


class IngestionManager:
    """Main ingestion manager that orchestrates all operations."""
    
    def __init__(self, config: Optional[IngestionConfig] = None, 
                 worker_count: int = 3, max_queue_size: int = 1000):
        self.config = config or IngestionConfig()
        self.logger = logging.getLogger(__name__)
        
        # Core components
        self.ingester = UnifiedIngester(self.config)
        self.metadata_extractor = MetadataExtractor()
        self.semantic_processor = SemanticProcessor()
        self.quality_assessor = QualityAssessor()
        self.chunk_optimizer = ChunkOptimizer()
        
        # Management components
        self.queue = IngestionQueue(max_queue_size)
        self.progress_tracker = ProgressTracker()
        self.worker_pool = WorkerPool(self, worker_count)
        
        # State tracking
        self.active_tasks: Dict[str, IngestionTask] = {}
        self.completed_tasks: Dict[str, IngestionResult] = {}
        self.task_history = deque(maxlen=1000)  # Keep last 1000 tasks
        
        # Statistics
        self.stats = {
            'total_tasks': 0,
            'completed_tasks': 0,
            'failed_tasks': 0,
            'total_chunks_processed': 0,
            'total_processing_time': 0.0
        }
        
        # State file for persistence
        self.state_file = Path("ingestion_state.json")
    
    async def start(self):
        """Start the ingestion manager."""
        await self.worker_pool.start()
        await self._load_state()
        self.logger.info("Ingestion manager started")
    
    async def stop(self):
        """Stop the ingestion manager."""
        await self.worker_pool.stop()
        await self._save_state()
        self.logger.info("Ingestion manager stopped")
    
    async def submit_task(self, source: Union[str, Path], 
                         priority: IngestionPriority = IngestionPriority.NORMAL,
                         config: Optional[IngestionConfig] = None,
                         chunk_config: Optional[ChunkingConfig] = None,
                         enable_semantic_analysis: bool = True,
                         enable_quality_assessment: bool = True,
                         progress_callback: Optional[Callable[[str, float], None]] = None) -> str:
        """Submit a single ingestion task."""
        
        task_id = str(uuid.uuid4())
        
        task = IngestionTask(
            task_id=task_id,
            source=source,
            priority=priority,
            created_at=datetime.now(timezone.utc),
            config=config or self.config,
            chunk_config=chunk_config,
            enable_semantic_analysis=enable_semantic_analysis,
            enable_quality_assessment=enable_quality_assessment
        )
        
        if progress_callback:
            self.progress_tracker.add_callback(task_id, progress_callback)
        
        await self.queue.put(task)
        self.active_tasks[task_id] = task
        self.stats['total_tasks'] += 1
        
        self.logger.info(f"Submitted ingestion task {task_id} for {source}")
        return task_id
    
    async def submit_batch(self, request: BatchIngestionRequest) -> List[str]:
        """Submit batch ingestion request."""
        task_ids = []
        
        for source in request.sources:
            task_id = await self.submit_task(
                source=source,
                priority=request.priority,
                config=request.config,
                chunk_config=request.chunk_config,
                enable_semantic_analysis=request.enable_semantic_analysis,
                enable_quality_assessment=request.enable_quality_assessment,
                progress_callback=request.progress_callback
            )
            task_ids.append(task_id)
        
        self.logger.info(f"Submitted batch of {len(task_ids)} ingestion tasks")
        return task_ids
    
    async def get_task_status(self, task_id: str) -> Optional[Dict[str, Any]]:
        """Get status of a task."""
        # Check active tasks
        if task_id in self.active_tasks:
            task = self.active_tasks[task_id]
            return {
                'task_id': task_id,
                'source': str(task.source),
                'status': task.status.value,
                'progress': self.progress_tracker.get_progress(task_id),
                'created_at': task.created_at.isoformat(),
                'error_message': task.error_message
            }
        
        # Check completed tasks
        if task_id in self.completed_tasks:
            result = self.completed_tasks[task_id]
            return {
                'task_id': task_id,
                'source': str(result.source),
                'status': result.status.value,
                'progress': 1.0,
                'created_at': result.created_at.isoformat(),
                'completed_at': result.completed_at.isoformat() if result.completed_at else None,
                'processing_time': result.processing_time,
                'chunk_count': len(result.chunks),
                'error_message': result.error_message
            }
        
        # Check queued tasks
        queued_task = await self.queue.get_task(task_id)
        if queued_task:
            return {
                'task_id': task_id,
                'source': str(queued_task.source),
                'status': queued_task.status.value,
                'progress': 0.0,
                'created_at': queued_task.created_at.isoformat()
            }
        
        return None
    
    async def cancel_task(self, task_id: str) -> bool:
        """Cancel a task."""
        # Try to cancel queued task
        if await self.queue.cancel_task(task_id):
            self.logger.info(f"Cancelled queued task {task_id}")
            return True
        
        # Try to cancel active task (will be picked up by worker)
        if task_id in self.active_tasks:
            task = self.active_tasks[task_id]
            task.status = TaskStatus.CANCELLED
            self.logger.info(f"Marked active task {task_id} for cancellation")
            return True
        
        return False
    
    async def get_queue_status(self) -> Dict[str, Any]:
        """Get queue status information."""
        queue_size = await self.queue.size()
        queued_tasks = await self.queue.list_tasks()
        
        status_counts = defaultdict(int)
        for task in queued_tasks:
            status_counts[task.status.value] += 1
        
        return {
            'queue_size': queue_size,
            'active_tasks': len(self.active_tasks),
            'completed_tasks': len(self.completed_tasks),
            'status_breakdown': dict(status_counts),
            'worker_count': self.worker_pool.worker_count,
            'worker_running': self.worker_pool.running
        }
    
    async def get_statistics(self) -> Dict[str, Any]:
        """Get ingestion statistics."""
        return {
            **self.stats,
            'queue_status': await self.get_queue_status(),
            'average_processing_time': (
                self.stats['total_processing_time'] / self.stats['completed_tasks'] 
                if self.stats['completed_tasks'] > 0 else 0.0
            )
        }
    
    async def get_result(self, task_id: str) -> Optional[IngestionResult]:
        """Get result of completed task."""
        return self.completed_tasks.get(task_id)
    
    async def list_completed_tasks(self, limit: int = 100) -> List[IngestionResult]:
        """List recent completed tasks."""
        results = list(self.completed_tasks.values())
        results.sort(key=lambda x: x.completed_at or x.created_at, reverse=True)
        return results[:limit]
    
    async def _process_single_task(self, task: IngestionTask):
        """Process a single ingestion task."""
        start_time = datetime.now(timezone.utc)
        task.status = TaskStatus.PROCESSING
        
        await self.progress_tracker.update_progress(task.task_id, 0.1)
        
        result = IngestionResult(
            task_id=task.task_id,
            source=task.source,
            status=TaskStatus.PROCESSING,
            created_at=task.created_at
        )
        
        try:
            # Check for cancellation
            if task.status == TaskStatus.CANCELLED:
                result.status = TaskStatus.CANCELLED
                return
            
            self.logger.info(f"Processing ingestion task {task.task_id}")
            
            # Step 1: Extract metadata
            await self.progress_tracker.update_progress(task.task_id, 0.2)
            result.metadata = await self.metadata_extractor.extract_metadata(task.source)
            
            # Step 2: Ingest content
            await self.progress_tracker.update_progress(task.task_id, 0.3)
            chunks = []
            async for chunk in self.ingester.ingest_single(task.source):
                chunks.append(chunk)
                if len(chunks) % 10 == 0:  # Update progress every 10 chunks
                    progress = 0.3 + (len(chunks) / 100) * 0.3  # Progress from 0.3 to 0.6
                    await self.progress_tracker.update_progress(task.task_id, min(0.6, progress))
            
            result.chunks = chunks
            
            # Step 3: Optimize chunks
            await self.progress_tracker.update_progress(task.task_id, 0.7)
            if task.chunk_config and chunks:
                full_text = " ".join(chunk.content for chunk in chunks)
                result.optimized_chunks = await self.chunk_optimizer.optimize_chunks(
                    full_text, task.chunk_config
                )
            
            # Step 4: Semantic analysis
            await self.progress_tracker.update_progress(task.task_id, 0.8)
            if task.enable_semantic_analysis and chunks:
                full_text = " ".join(chunk.content for chunk in chunks)
                if len(full_text.strip()) > 0:
                    result.semantic_analysis = await self.semantic_processor.analyze_content(full_text)
            
            # Step 5: Quality assessment
            await self.progress_tracker.update_progress(task.task_id, 0.9)
            if task.enable_quality_assessment and chunks:
                full_text = " ".join(chunk.content for chunk in chunks)
                if len(full_text.strip()) > 0:
                    metadata_dict = asdict(result.metadata) if result.metadata else None
                    result.quality_assessment = await self.quality_assessor.assess_quality(
                        full_text, metadata_dict
                    )
            
            # Complete
            result.status = TaskStatus.COMPLETED
            result.completed_at = datetime.now(timezone.utc)
            result.processing_time = (result.completed_at - start_time).total_seconds()
            
            await self.progress_tracker.update_progress(task.task_id, 1.0)
            
            self.logger.info(f"Completed ingestion task {task.task_id} in {result.processing_time:.2f}s")
            
            # Update statistics
            self.stats['completed_tasks'] += 1
            self.stats['total_chunks_processed'] += len(result.chunks)
            self.stats['total_processing_time'] += result.processing_time
            
        except Exception as e:
            result.status = TaskStatus.FAILED
            result.error_message = str(e)
            result.completed_at = datetime.now(timezone.utc)
            result.processing_time = (result.completed_at - start_time).total_seconds()
            
            self.logger.error(f"Failed to process ingestion task {task.task_id}: {e}")
            
            # Retry logic
            if task.retry_count < task.max_retries:
                task.retry_count += 1
                task.status = TaskStatus.PENDING
                await self.queue.put(task)
                self.logger.info(f"Retrying task {task.task_id} (attempt {task.retry_count})")
                return
            else:
                self.stats['failed_tasks'] += 1
        
        finally:
            # Clean up
            self.active_tasks.pop(task.task_id, None)
            self.completed_tasks[task.task_id] = result
            self.task_history.append(result)
            self.progress_tracker.remove_task(task.task_id)
    
    async def _save_state(self):
        """Save manager state to disk."""
        try:
            state = {
                'stats': self.stats,
                'completed_tasks': {
                    task_id: {
                        'task_id': result.task_id,
                        'source': str(result.source),
                        'status': result.status.value,
                        'chunk_count': len(result.chunks),
                        'processing_time': result.processing_time,
                        'created_at': result.created_at.isoformat(),
                        'completed_at': result.completed_at.isoformat() if result.completed_at else None,
                        'error_message': result.error_message
                    }
                    for task_id, result in list(self.completed_tasks.items())[-100:]  # Keep last 100
                }
            }
            
            async with aiofiles.open(self.state_file, 'w') as f:
                await f.write(json.dumps(state, indent=2))
            
        except Exception as e:
            self.logger.warning(f"Could not save state: {e}")
    
    async def _load_state(self):
        """Load manager state from disk."""
        try:
            if self.state_file.exists():
                async with aiofiles.open(self.state_file, 'r') as f:
                    data = json.loads(await f.read())
                
                # Restore statistics
                self.stats.update(data.get('stats', {}))
                
                self.logger.info("Loaded ingestion manager state")
        
        except Exception as e:
            self.logger.warning(f"Could not load state: {e}")


# Example usage and testing
async def main():
    """Example usage of ingestion manager."""
    # Configure logging
    logging.basicConfig(level=logging.INFO)
    
    # Create manager
    config = IngestionConfig(
        chunk_size=500,
        enable_semantic_analysis=True,
        enable_quality_scoring=True
    )
    
    manager = IngestionManager(config, worker_count=2)
    
    try:
        # Start manager
        await manager.start()
        
        # Submit some test tasks
        task_ids = []
        
        # Example files (create these for testing)
        test_sources = [
            "example1.txt",
            "example2.pdf",
            "https://example.com/article"
        ]
        
        for source in test_sources:
            try:
                task_id = await manager.submit_task(
                    source=source,
                    priority=IngestionPriority.NORMAL,
                    progress_callback=lambda tid, prog: print(f"Task {tid}: {prog*100:.1f}%")
                )
                task_ids.append(task_id)
                print(f"Submitted task {task_id} for {source}")
            except Exception as e:
                print(f"Could not submit task for {source}: {e}")
        
        # Monitor progress
        while True:
            stats = await manager.get_statistics()
            print(f"\nQueue Status: {stats['queue_status']}")
            print(f"Total Tasks: {stats['total_tasks']}")
            print(f"Completed: {stats['completed_tasks']}")
            print(f"Failed: {stats['failed_tasks']}")
            
            # Check if all tasks completed
            if (stats['completed_tasks'] + stats['failed_tasks']) >= len(task_ids):
                break
            
            await asyncio.sleep(2)
        
        # Get results
        for task_id in task_ids:
            result = await manager.get_result(task_id)
            if result:
                print(f"\nTask {task_id}:")
                print(f"  Status: {result.status.value}")
                print(f"  Chunks: {len(result.chunks)}")
                print(f"  Processing time: {result.processing_time:.2f}s")
                if result.error_message:
                    print(f"  Error: {result.error_message}")
    
    finally:
        # Stop manager
        await manager.stop()


if __name__ == "__main__":
    asyncio.run(main())