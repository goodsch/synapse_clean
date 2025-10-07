"""
Reddit API Routes - FastAPI endpoints for Reddit content ingestion
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from typing import List
import logging

from src.cortex.api.models.reddit import (
    IngestPostRequest,
    IngestPostResponse,
    IngestSubredditRequest,
    IngestSubredditResponse,
    IngestUserContentRequest,
    TrendingPostsRequest,
    TrendingPostsResponse,
    RedditPostResponse,
    RedditCommentResponse,
    HealthCheckResponse,
)
from src.cortex.integrations.reddit import RedditClient, get_reddit_client
from src.cortex.ingestion.reddit import RedditIngester
from src.cortex.core.ingestion_sources import IngestionSource


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/reddit", tags=["reddit"])


# ==================== Dependencies ====================

async def get_reddit_ingester() -> RedditIngester:
    """Dependency to get Reddit ingester instance"""
    reddit_client = get_reddit_client()
    if not reddit_client:
        raise HTTPException(
            status_code=503,
            detail="Reddit client not configured. Check REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET environment variables."
        )

    return RedditIngester(
        reddit_client=reddit_client,
        enable_hierarchical_chunking=True,
        filter_nsfw=True,
        min_comment_score=-5,
    )


# ==================== Ingestion Endpoints ====================

@router.post("/ingest/post/{post_id}", response_model=IngestPostResponse)
async def ingest_post(
    post_id: str,
    request: IngestPostRequest,
    ingester: RedditIngester = Depends(get_reddit_ingester),
):
    """
    Ingest single Reddit post with comments.

    Args:
        post_id: Reddit post ID (without 't3_' prefix)
        request: Ingestion request parameters

    Returns:
        IngestPostResponse with document details
    """
    try:
        logger.info(f"Ingesting Reddit post: {post_id}")

        # Use post_id from path if not in body
        if not request.post_id:
            request.post_id = post_id

        async with ingester.reddit_client as client:
            # Fetch post with comments
            post = await client.get_submission(
                post_id=request.post_id,
                fetch_comments=request.fetch_comments,
                comment_limit=request.comment_limit,
            )

            # Ingest post
            document = await ingester.ingest_post(post)

        return IngestPostResponse(
            success=True,
            document_id=str(document.id),
            post_id=post.id,
            title=post.title,
            subreddit=post.subreddit,
            comment_count=post.total_comment_count,
            quality_score=document.metadata.get("quality_score", 0.0),
            message=f"Successfully ingested Reddit post with {post.total_comment_count} comments"
        )

    except ValueError as e:
        logger.error(f"Validation error ingesting post {post_id}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        logger.error(f"Error ingesting post {post_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to ingest post: {str(e)}")


@router.post("/ingest/subreddit", response_model=IngestSubredditResponse)
async def ingest_subreddit(
    request: IngestSubredditRequest,
    background_tasks: BackgroundTasks,
    ingester: RedditIngester = Depends(get_reddit_ingester),
):
    """
    Ingest posts from subreddit.

    Args:
        request: Subreddit ingestion request with filters

    Returns:
        IngestSubredditResponse with ingestion summary
    """
    try:
        logger.info(f"Ingesting {request.limit} posts from r/{request.subreddit}")

        async with ingester.reddit_client as client:
            # Fetch posts
            posts = await client.get_subreddit_posts(
                subreddit_name=request.subreddit,
                sort=request.sort.value,
                time_filter=request.time_filter.value,
                limit=request.limit,
                filter_nsfw=request.filter_nsfw,
            )

            posts_fetched = len(posts)

            # Fetch comments for each post if requested
            if request.fetch_comments:
                for post in posts:
                    await client.get_submission(
                        post_id=post.id,
                        fetch_comments=True,
                    )

            # Batch ingest posts
            documents = await ingester.batch_ingest_posts(posts)

        posts_ingested = len(documents)
        posts_filtered = posts_fetched - posts_ingested

        return IngestSubredditResponse(
            success=True,
            subreddit=request.subreddit,
            posts_fetched=posts_fetched,
            posts_ingested=posts_ingested,
            posts_filtered=posts_filtered,
            documents=[str(doc.id) for doc in documents],
            message=f"Successfully ingested {posts_ingested} posts from r/{request.subreddit}"
        )

    except ValueError as e:
        logger.error(f"Validation error ingesting subreddit {request.subreddit}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        logger.error(f"Error ingesting subreddit {request.subreddit}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to ingest subreddit: {str(e)}")


@router.post("/ingest/user/{username}")
async def ingest_user_content(
    username: str,
    request: IngestUserContentRequest,
    ingester: RedditIngester = Depends(get_reddit_ingester),
):
    """
    Ingest user's submissions or comments.

    Args:
        username: Reddit username (without 'u/')
        request: User content ingestion request

    Returns:
        Ingestion response with document IDs
    """
    try:
        logger.info(f"Ingesting content from u/{username}")

        # Use username from path if not in body
        if not request.username:
            request.username = username

        async with ingester.reddit_client as client:
            # Fetch user content
            posts = await client.get_user_content(
                username=request.username,
                content_type=request.content_type,
                sort=request.sort.value,
                limit=request.limit,
            )

            # Batch ingest
            documents = await ingester.batch_ingest_posts(posts)

        return {
            "success": True,
            "username": request.username,
            "content_type": request.content_type,
            "items_fetched": len(posts),
            "items_ingested": len(documents),
            "documents": [str(doc.id) for doc in documents],
            "message": f"Successfully ingested {len(documents)} {request.content_type} from u/{username}"
        }

    except ValueError as e:
        logger.error(f"Validation error ingesting user content {username}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        logger.error(f"Error ingesting user content {username}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to ingest user content: {str(e)}")


# ==================== Discovery Endpoints ====================

@router.get("/trending", response_model=TrendingPostsResponse)
async def get_trending_posts(
    subreddit: str = "all",
    limit: int = 10,
    ingester: RedditIngester = Depends(get_reddit_ingester),
):
    """
    Fetch trending posts from subreddit.

    Args:
        subreddit: Subreddit name or 'all'
        limit: Number of posts to fetch (max 50)

    Returns:
        TrendingPostsResponse with post metadata
    """
    try:
        if limit > 50:
            limit = 50

        async with ingester.reddit_client as client:
            posts = await client.get_trending_posts(
                subreddit_name=subreddit,
                limit=limit,
            )

        # Convert to response models
        post_responses = []
        for post in posts:
            post_resp = RedditPostResponse(
                id=post.id,
                title=post.title,
                author=post.author or "[deleted]",
                subreddit=post.subreddit,
                url=post.url,
                permalink=post.permalink,
                created_utc=post.created_utc,
                score=post.score,
                upvote_ratio=post.upvote_ratio,
                num_comments=post.num_comments,
                over_18=post.over_18,
                is_self=post.is_self,
                selftext=post.selftext,
                link_flair_text=post.link_flair_text,
                author_flair_text=post.author_flair_text,
                awards=post.awards,
                engagement_score=post.engagement_score,
                top_comments=[],
            )
            post_responses.append(post_resp)

        return TrendingPostsResponse(
            success=True,
            subreddit=subreddit,
            posts=post_responses,
            total=len(post_responses),
            message=f"Successfully fetched {len(post_responses)} trending posts"
        )

    except Exception as e:
        logger.error(f"Error fetching trending posts: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch trending posts: {str(e)}")


# ==================== Health Check ====================

@router.get("/health", response_model=HealthCheckResponse)
async def health_check(
    ingester: RedditIngester = Depends(get_reddit_ingester),
):
    """
    Check Reddit API connectivity and health.

    Returns:
        HealthCheckResponse with connection status
    """
    try:
        async with ingester.reddit_client as client:
            health = await client.health_check()

        return HealthCheckResponse(**health)

    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return HealthCheckResponse(
            status="error",
            connected=False,
            message=f"Health check failed: {str(e)}"
        )
