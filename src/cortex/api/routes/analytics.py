"""
Analytics API Routes - Task 9.1 (SYNAP-122)

Provides search analytics and aggregation endpoints for admin dashboard.
Aggregates data from search_logs table with 30-day retention.
"""

import logging
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import text

from src.cortex.core.database import get_db_session

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/analytics", tags=["Analytics"])


# ==================== Request/Response Models ====================


class DateRangeFilter(BaseModel):
    """Date range filter for analytics queries"""
    start_date: Optional[datetime] = Field(None, description="Start date (inclusive)")
    end_date: Optional[datetime] = Field(None, description="End date (inclusive)")

    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class SearchAnalyticsSummary(BaseModel):
    """Summary statistics for search analytics"""
    total_searches: int = Field(..., ge=0, description="Total number of searches")
    unique_queries: int = Field(..., ge=0, description="Number of unique search queries")
    unique_users: int = Field(..., ge=0, description="Number of unique users")
    unique_sessions: int = Field(..., ge=0, description="Number of unique sessions")
    avg_result_count: float = Field(..., ge=0.0, description="Average results per search")
    avg_execution_time_ms: float = Field(..., ge=0.0, description="Average execution time")
    zero_result_rate: float = Field(..., ge=0.0, le=1.0, description="Percentage of searches with 0 results")
    date_range: Dict[str, str] = Field(..., description="Date range of data")


class TopQuery(BaseModel):
    """Top search query with count"""
    query: str
    count: int
    avg_results: float
    avg_execution_time_ms: float
    last_searched: datetime


class SearchTrendDataPoint(BaseModel):
    """Time series data point for search trends"""
    date: str
    search_count: int
    unique_users: int
    avg_execution_time_ms: float


class AnalyticsResponse(BaseModel):
    """Complete analytics response"""
    summary: SearchAnalyticsSummary
    top_queries: List[TopQuery]
    zero_result_queries: List[str]
    search_trends: List[SearchTrendDataPoint]
    performance_breakdown: Dict[str, Any]


# ==================== Analytics Endpoints ====================


@router.get("/search", response_model=AnalyticsResponse)
async def get_search_analytics(
    days: int = Query(default=30, ge=1, le=90, description="Number of days to analyze"),
    min_query_count: int = Query(default=2, ge=1, description="Minimum query count for top queries"),
    top_n: int = Query(default=10, ge=1, le=50, description="Number of top queries to return"),
) -> AnalyticsResponse:
    """
    Get comprehensive search analytics for the last N days.

    **Task 9.1: Analytics API Endpoint**

    **Features:**
    - Summary statistics (total searches, unique queries, users, sessions)
    - Top N most frequent queries with performance metrics
    - Zero-result queries for search improvement
    - Search trends over time (daily aggregation)
    - Performance breakdown by search type

    **Parameters:**
    - `days`: Number of days to analyze (1-90, default 30)
    - `min_query_count`: Minimum count for top queries (default 2)
    - `top_n`: Number of top queries to return (1-50, default 10)

    **Returns:**
    - Complete analytics dashboard data

    **Performance:**
    - Uses indexed queries on timestamp column
    - Aggregates data efficiently with CTEs
    - Response time target: <500ms for 30 days
    """
    start_time = datetime.now()

    try:
        # Calculate date range
        end_date = datetime.now(timezone.utc)
        start_date = end_date - timedelta(days=days)

        async with get_db_session() as session:
            # ==================== Summary Statistics ====================

            summary_query = text("""
                WITH search_stats AS (
                    SELECT
                        COUNT(*) as total_searches,
                        COUNT(DISTINCT query) as unique_queries,
                        COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL) as unique_users,
                        COUNT(DISTINCT session_id) FILTER (WHERE session_id IS NOT NULL) as unique_sessions,
                        AVG(result_count) as avg_result_count,
                        AVG(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as avg_execution_time_ms,
                        COUNT(*) FILTER (WHERE result_count = 0) as zero_result_count
                    FROM search_logs
                    WHERE timestamp >= :start_date AND timestamp <= :end_date
                )
                SELECT
                    total_searches,
                    unique_queries,
                    unique_users,
                    unique_sessions,
                    COALESCE(avg_result_count, 0) as avg_result_count,
                    COALESCE(avg_execution_time_ms, 0) as avg_execution_time_ms,
                    CASE
                        WHEN total_searches > 0 THEN CAST(zero_result_count AS FLOAT) / total_searches
                        ELSE 0
                    END as zero_result_rate
                FROM search_stats
            """)

            result = await session.execute(
                summary_query,
                {"start_date": start_date, "end_date": end_date}
            )
            summary_row = result.fetchone()

            if not summary_row or summary_row.total_searches == 0:
                # Return empty analytics for no data
                return AnalyticsResponse(
                    summary=SearchAnalyticsSummary(
                        total_searches=0,
                        unique_queries=0,
                        unique_users=0,
                        unique_sessions=0,
                        avg_result_count=0.0,
                        avg_execution_time_ms=0.0,
                        zero_result_rate=0.0,
                        date_range={
                            "start": start_date.isoformat(),
                            "end": end_date.isoformat()
                        }
                    ),
                    top_queries=[],
                    zero_result_queries=[],
                    search_trends=[],
                    performance_breakdown={}
                )

            # ==================== Top Queries ====================

            top_queries_query = text("""
                SELECT
                    query,
                    COUNT(*) as search_count,
                    AVG(result_count) as avg_results,
                    AVG(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as avg_execution_time_ms,
                    MAX(timestamp) as last_searched
                FROM search_logs
                WHERE timestamp >= :start_date AND timestamp <= :end_date
                GROUP BY query
                HAVING COUNT(*) >= :min_count
                ORDER BY search_count DESC, last_searched DESC
                LIMIT :top_n
            """)

            result = await session.execute(
                top_queries_query,
                {
                    "start_date": start_date,
                    "end_date": end_date,
                    "min_count": min_query_count,
                    "top_n": top_n
                }
            )
            top_queries_rows = result.fetchall()

            # ==================== Zero Result Queries ====================

            zero_result_query = text("""
                SELECT DISTINCT query
                FROM search_logs
                WHERE
                    timestamp >= :start_date
                    AND timestamp <= :end_date
                    AND result_count = 0
                ORDER BY query
                LIMIT 20
            """)

            result = await session.execute(
                zero_result_query,
                {"start_date": start_date, "end_date": end_date}
            )
            zero_result_rows = result.fetchall()

            # ==================== Search Trends (Daily) ====================

            trends_query = text("""
                SELECT
                    DATE(timestamp) as search_date,
                    COUNT(*) as search_count,
                    COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL) as unique_users,
                    AVG(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as avg_execution_time_ms
                FROM search_logs
                WHERE timestamp >= :start_date AND timestamp <= :end_date
                GROUP BY DATE(timestamp)
                ORDER BY search_date ASC
            """)

            result = await session.execute(
                trends_query,
                {"start_date": start_date, "end_date": end_date}
            )
            trends_rows = result.fetchall()

            # ==================== Performance Breakdown ====================

            performance_query = text("""
                SELECT
                    metadata->>'search_type' as search_type,
                    COUNT(*) as count,
                    AVG(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as avg_time_ms,
                    MIN(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as min_time_ms,
                    MAX(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as max_time_ms,
                    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY execution_time_ms) as median_time_ms,
                    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY execution_time_ms) as p95_time_ms
                FROM search_logs
                WHERE
                    timestamp >= :start_date
                    AND timestamp <= :end_date
                    AND execution_time_ms IS NOT NULL
                GROUP BY metadata->>'search_type'
                ORDER BY count DESC
            """)

            result = await session.execute(
                performance_query,
                {"start_date": start_date, "end_date": end_date}
            )
            performance_rows = result.fetchall()

        # ==================== Format Response ====================

        # Summary
        summary = SearchAnalyticsSummary(
            total_searches=summary_row.total_searches,
            unique_queries=summary_row.unique_queries,
            unique_users=summary_row.unique_users,
            unique_sessions=summary_row.unique_sessions,
            avg_result_count=round(summary_row.avg_result_count, 2),
            avg_execution_time_ms=round(summary_row.avg_execution_time_ms, 2),
            zero_result_rate=round(summary_row.zero_result_rate, 4),
            date_range={
                "start": start_date.isoformat(),
                "end": end_date.isoformat(),
                "days": days
            }
        )

        # Top Queries
        top_queries = [
            TopQuery(
                query=row.query,
                count=row.search_count,
                avg_results=round(row.avg_results, 2),
                avg_execution_time_ms=round(row.avg_execution_time_ms or 0, 2),
                last_searched=row.last_searched
            )
            for row in top_queries_rows
        ]

        # Zero Result Queries
        zero_result_queries = [row.query for row in zero_result_rows]

        # Search Trends
        search_trends = [
            SearchTrendDataPoint(
                date=row.search_date.isoformat(),
                search_count=row.search_count,
                unique_users=row.unique_users,
                avg_execution_time_ms=round(row.avg_execution_time_ms or 0, 2)
            )
            for row in trends_rows
        ]

        # Performance Breakdown
        performance_breakdown = {
            row.search_type or "unknown": {
                "count": row.count,
                "avg_time_ms": round(row.avg_time_ms or 0, 2),
                "min_time_ms": round(row.min_time_ms or 0, 2),
                "max_time_ms": round(row.max_time_ms or 0, 2),
                "median_time_ms": round(float(row.median_time_ms) if row.median_time_ms else 0, 2),
                "p95_time_ms": round(float(row.p95_time_ms) if row.p95_time_ms else 0, 2)
            }
            for row in performance_rows
        }

        # Calculate total execution time
        execution_time_ms = (datetime.now() - start_time).total_seconds() * 1000

        logger.info(
            f"Analytics query completed: {days} days, "
            f"{summary.total_searches} searches, "
            f"execution time: {execution_time_ms:.2f}ms"
        )

        return AnalyticsResponse(
            summary=summary,
            top_queries=top_queries,
            zero_result_queries=zero_result_queries,
            search_trends=search_trends,
            performance_breakdown=performance_breakdown
        )

    except Exception as e:
        logger.error(f"Analytics query failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch analytics: {str(e)}"
        )


@router.get("/search/summary", response_model=SearchAnalyticsSummary)
async def get_search_summary(
    days: int = Query(default=30, ge=1, le=90, description="Number of days to analyze")
) -> SearchAnalyticsSummary:
    """
    Get summary statistics only (lightweight endpoint for quick checks).

    **Parameters:**
    - `days`: Number of days to analyze (1-90, default 30)

    **Returns:**
    - Summary statistics only (no trends or top queries)
    """
    try:
        end_date = datetime.now(timezone.utc)
        start_date = end_date - timedelta(days=days)

        async with get_db_session() as session:
            summary_query = text("""
                WITH search_stats AS (
                    SELECT
                        COUNT(*) as total_searches,
                        COUNT(DISTINCT query) as unique_queries,
                        COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL) as unique_users,
                        COUNT(DISTINCT session_id) FILTER (WHERE session_id IS NOT NULL) as unique_sessions,
                        AVG(result_count) as avg_result_count,
                        AVG(execution_time_ms) FILTER (WHERE execution_time_ms IS NOT NULL) as avg_execution_time_ms,
                        COUNT(*) FILTER (WHERE result_count = 0) as zero_result_count
                    FROM search_logs
                    WHERE timestamp >= :start_date AND timestamp <= :end_date
                )
                SELECT
                    total_searches,
                    unique_queries,
                    unique_users,
                    unique_sessions,
                    COALESCE(avg_result_count, 0) as avg_result_count,
                    COALESCE(avg_execution_time_ms, 0) as avg_execution_time_ms,
                    CASE
                        WHEN total_searches > 0 THEN CAST(zero_result_count AS FLOAT) / total_searches
                        ELSE 0
                    END as zero_result_rate
                FROM search_stats
            """)

            result = await session.execute(
                summary_query,
                {"start_date": start_date, "end_date": end_date}
            )
            row = result.fetchone()

            if not row or row.total_searches == 0:
                return SearchAnalyticsSummary(
                    total_searches=0,
                    unique_queries=0,
                    unique_users=0,
                    unique_sessions=0,
                    avg_result_count=0.0,
                    avg_execution_time_ms=0.0,
                    zero_result_rate=0.0,
                    date_range={
                        "start": start_date.isoformat(),
                        "end": end_date.isoformat()
                    }
                )

            return SearchAnalyticsSummary(
                total_searches=row.total_searches,
                unique_queries=row.unique_queries,
                unique_users=row.unique_users,
                unique_sessions=row.unique_sessions,
                avg_result_count=round(row.avg_result_count, 2),
                avg_execution_time_ms=round(row.avg_execution_time_ms, 2),
                zero_result_rate=round(row.zero_result_rate, 4),
                date_range={
                    "start": start_date.isoformat(),
                    "end": end_date.isoformat(),
                    "days": days
                }
            )

    except Exception as e:
        logger.error(f"Summary query failed: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch summary: {str(e)}"
        )
