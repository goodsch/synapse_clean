"""
Processing API Routes for Synapse Cortex

Provides endpoints for:
- Processing job status tracking
- System metrics and health checks
- Processing queue management
"""

import logging
from typing import List, Dict, Any, Optional
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from src.cortex.core.database import get_db_session, health_check as db_health_check
from src.cortex.models.content import ProcessingStatus

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/processing", tags=["Processing"])


class ProcessingJobResponse(BaseModel):
    """Response model for processing job"""
    id: UUID
    document_id: UUID
    status: ProcessingStatus
    progress: float
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class ProcessingMetricsResponse(BaseModel):
    """Response model for processing metrics"""
    total_jobs: int
    pending_jobs: int
    processing_jobs: int
    completed_jobs: int
    failed_jobs: int
    average_processing_time_seconds: Optional[float] = None
    success_rate: float


class HealthCheckResponse(BaseModel):
    """Response model for health check"""
    status: str
    timestamp: datetime
    databases: Dict[str, Any]
    processing_queue: Dict[str, int]


@router.get("/status/{job_id}", response_model=ProcessingJobResponse)
async def get_job_status(job_id: UUID) -> ProcessingJobResponse:
    """
    Get status of a specific processing job.

    **Parameters:**
    - `job_id`: Processing job UUID

    **Response:**
    - Full job details including status, progress, and timestamps
    """
    try:
        async with get_db_session() as session:
            result = await session.execute(
                text("""
                    SELECT id, document_id, status, progress, error_message,
                           created_at, updated_at, started_at, completed_at
                    FROM processing_jobs
                    WHERE id = :job_id
                """),
                {"job_id": job_id}
            )

            row = result.fetchone()

            if not row:
                raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

            return ProcessingJobResponse(
                id=row.id,
                document_id=row.document_id,
                status=ProcessingStatus(row.status),
                progress=row.progress,
                error_message=row.error_message,
                created_at=row.created_at,
                updated_at=row.updated_at,
                started_at=row.started_at,
                completed_at=row.completed_at,
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get job status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status", response_model=List[ProcessingJobResponse])
async def list_jobs(
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0
) -> List[ProcessingJobResponse]:
    """
    List processing jobs with optional filtering.

    **Query Parameters:**
    - `status`: Filter by status (pending, processing, completed, failed)
    - `limit`: Maximum number of results (default: 50)
    - `offset`: Pagination offset (default: 0)

    **Response:**
    - List of processing jobs matching criteria
    """
    try:
        # Build query with optional status filter
        where_clause = ""
        params = {"limit": limit, "offset": offset}

        if status:
            try:
                ProcessingStatus(status)  # Validate status
                where_clause = "WHERE status = :status"
                params["status"] = status
            except ValueError:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid status: {status}. Must be one of: pending, processing, completed, failed"
                )

        query = f"""
            SELECT id, document_id, status, progress, error_message,
                   created_at, updated_at, started_at, completed_at
            FROM processing_jobs
            {where_clause}
            ORDER BY created_at DESC
            LIMIT :limit OFFSET :offset
        """

        async with get_db_session() as session:
            result = await session.execute(text(query), params)
            rows = result.fetchall()

            jobs = [
                ProcessingJobResponse(
                    id=row.id,
                    document_id=row.document_id,
                    status=ProcessingStatus(row.status),
                    progress=row.progress,
                    error_message=row.error_message,
                    created_at=row.created_at,
                    updated_at=row.updated_at,
                    started_at=row.started_at,
                    completed_at=row.completed_at,
                )
                for row in rows
            ]

            return jobs

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to list jobs: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/retry/{job_id}")
async def retry_job(job_id: UUID) -> Dict[str, Any]:
    """
    Retry a failed processing job.

    **Parameters:**
    - `job_id`: Processing job UUID to retry

    **Response:**
    - Status message confirming retry

    **Note:** Only failed jobs can be retried
    """
    try:
        async with get_db_session() as session:
            # Check job exists and is failed
            result = await session.execute(
                text("SELECT status FROM processing_jobs WHERE id = :job_id"),
                {"job_id": job_id}
            )
            row = result.fetchone()

            if not row:
                raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

            if row.status != ProcessingStatus.FAILED.value:
                raise HTTPException(
                    status_code=400,
                    detail=f"Job must be in failed state to retry (current: {row.status})"
                )

            # Reset job to pending
            await session.execute(
                text("""
                    UPDATE processing_jobs
                    SET status = :status, progress = 0.0, error_message = NULL,
                        started_at = NULL, completed_at = NULL, updated_at = NOW()
                    WHERE id = :job_id
                """),
                {"status": ProcessingStatus.PENDING.value, "job_id": job_id}
            )
            await session.commit()

            logger.info(f"Job {job_id} reset to pending for retry")

            return {
                "message": f"Job {job_id} queued for retry",
                "job_id": str(job_id),
                "status": "pending"
            }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to retry job: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/metrics", response_model=ProcessingMetricsResponse)
async def get_metrics() -> ProcessingMetricsResponse:
    """
    Get processing performance metrics.

    **Response:**
    - Total jobs by status
    - Average processing time
    - Success rate percentage
    """
    try:
        async with get_db_session() as session:
            # Get status counts
            result = await session.execute(
                text("""
                    SELECT
                        COUNT(*) as total_jobs,
                        COUNT(*) FILTER (WHERE status = 'pending') as pending_jobs,
                        COUNT(*) FILTER (WHERE status = 'processing') as processing_jobs,
                        COUNT(*) FILTER (WHERE status = 'completed') as completed_jobs,
                        COUNT(*) FILTER (WHERE status = 'failed') as failed_jobs,
                        AVG(
                            EXTRACT(EPOCH FROM (completed_at - started_at))
                        ) FILTER (WHERE status = 'completed' AND completed_at IS NOT NULL AND started_at IS NOT NULL) as avg_time
                    FROM processing_jobs
                """)
            )

            row = result.fetchone()

            total = row.total_jobs or 0
            completed = row.completed_jobs or 0
            failed = row.failed_jobs or 0

            # Calculate success rate
            success_rate = 0.0
            if (completed + failed) > 0:
                success_rate = completed / (completed + failed)

            return ProcessingMetricsResponse(
                total_jobs=total,
                pending_jobs=row.pending_jobs or 0,
                processing_jobs=row.processing_jobs or 0,
                completed_jobs=completed,
                failed_jobs=failed,
                average_processing_time_seconds=row.avg_time,
                success_rate=success_rate,
            )

    except Exception as e:
        logger.error(f"Failed to get metrics: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/health", response_model=HealthCheckResponse)
async def health_check() -> HealthCheckResponse:
    """
    Perform comprehensive health check.

    **Response:**
    - Overall system status
    - Database connection status
    - Processing queue statistics
    """
    try:
        # Check database health
        db_health = await db_health_check()

        # Get processing queue stats
        async with get_db_session() as session:
            result = await session.execute(
                text("""
                    SELECT status, COUNT(*) as count
                    FROM processing_jobs
                    WHERE status IN ('pending', 'processing')
                    GROUP BY status
                """)
            )

            queue_stats = {row.status: row.count for row in result.fetchall()}

        return HealthCheckResponse(
            status=db_health["overall"],
            timestamp=datetime.utcnow(),
            databases=db_health,
            processing_queue={
                "pending": queue_stats.get("pending", 0),
                "processing": queue_stats.get("processing", 0),
            }
        )

    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return HealthCheckResponse(
            status="unhealthy",
            timestamp=datetime.utcnow(),
            databases={"error": str(e)},
            processing_queue={"pending": 0, "processing": 0}
        )


@router.delete("/jobs/{job_id}")
async def delete_job(job_id: UUID) -> Dict[str, str]:
    """
    Delete a processing job.

    **Parameters:**
    - `job_id`: Processing job UUID to delete

    **Response:**
    - Confirmation message

    **Note:** Cannot delete jobs that are currently processing
    """
    try:
        async with get_db_session() as session:
            # Check job exists and status
            result = await session.execute(
                text("SELECT status FROM processing_jobs WHERE id = :job_id"),
                {"job_id": job_id}
            )
            row = result.fetchone()

            if not row:
                raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

            if row.status == ProcessingStatus.PROCESSING.value:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot delete job that is currently processing"
                )

            # Delete job
            await session.execute(
                text("DELETE FROM processing_jobs WHERE id = :job_id"),
                {"job_id": job_id}
            )
            await session.commit()

            logger.info(f"Job {job_id} deleted")

            return {"message": f"Job {job_id} deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete job: {e}")
        raise HTTPException(status_code=500, detail=str(e))