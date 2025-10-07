"""
RedditIngester - Multi-format Reddit discussion ingestion

Extends BaseIngester to handle Reddit content with:
- Hierarchical comment threading
- Post metadata and engagement metrics
- Neo4j relationship mapping (precedes, depends_on, contradicts, co_occurs_with)
- Quality scoring based on engagement
- NSFW filtering
"""

import logging
from typing import Dict, Any, Optional, List
from datetime import datetime

# Local imports
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    SourceType,
)
from src.cortex.core.ingestion_sources import (
    IngestionSource,
    get_source_config,
)
from src.cortex.ingestion.base import BaseIngester
from src.cortex.integrations.reddit import (
    RedditClient,
    RedditPost,
    RedditComment,
)

logger = logging.getLogger(__name__)


class RedditIngester(BaseIngester):
    """
    Reddit discussion ingester for posts and comments.

    Handles:
    - Self posts (text-based discussions)
    - Link posts (with metadata)
    - Hierarchical comment threads
    - Engagement metrics (scores, upvote ratios, awards)
    - Neo4j relationship mapping:
      - precedes: Comment order in thread
      - depends_on: Parent-child relationships
      - contradicts: Disagreements/corrections
      - co_occurs_with: Co-mentioned topics
    """

    def __init__(
        self,
        reddit_client: Optional[RedditClient] = None,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        filter_nsfw: bool = True,
        min_comment_score: int = -5,
        **kwargs
    ):
        """
        Initialize Reddit ingester.

        Args:
            reddit_client: Optional RedditClient instance
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks
            max_file_size: Maximum file size in bytes
            enable_hierarchical_chunking: Enable parent/child chunks
            filter_nsfw: Filter out NSFW content
            min_comment_score: Minimum comment score to ingest
            **kwargs: Additional arguments for BaseIngester
        """
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            **kwargs
        )

        self.reddit_client = reddit_client
        self.filter_nsfw = filter_nsfw
        self.min_comment_score = min_comment_score

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate Reddit post data.

        Args:
            source: Must be IngestionSource.REDDIT
            data: Reddit post data

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Verify source type
        if source != IngestionSource.REDDIT:
            raise ValueError(f"Expected REDDIT source, got {source.value}")

        # Check required fields
        if "post_id" not in data and "subreddit" not in data:
            raise ValueError("Must provide either post_id or subreddit")

        # Validate NSFW filter
        if self.filter_nsfw and data.get("over_18", False):
            raise ValueError("NSFW content filtered")

        # Validate content availability
        if "post_id" in data:
            # Single post ingestion
            if not data.get("title") and not data.get("selftext"):
                raise ValueError("Post must have title or selftext")

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest Reddit post into document system.

        Args:
            source: IngestionSource.REDDIT
            data: Post data dictionary

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        logger.info(f"Ingesting Reddit post: {data.get('post_id', 'unknown')}")

        # Extract post metadata
        post_id = data.get("post_id", data.get("id"))
        title = data.get("title", f"Reddit Post {post_id}")
        subreddit = data.get("subreddit", "unknown")

        # Build content from post and comments
        content_parts = []

        # Add post title and body
        content_parts.append(f"# {title}\n")

        if data.get("selftext"):
            content_parts.append(f"{data['selftext']}\n")

        if data.get("url") and not data.get("is_self"):
            content_parts.append(f"**Link:** {data['url']}\n")

        # Add metadata section
        metadata_lines = []
        metadata_lines.append(f"**Posted by:** u/{data.get('author', '[deleted]')}")
        metadata_lines.append(f"**Subreddit:** r/{subreddit}")
        metadata_lines.append(f"**Score:** {data.get('score', 0)} (upvote ratio: {data.get('upvote_ratio', 0):.0%})")
        metadata_lines.append(f"**Comments:** {data.get('num_comments', 0)}")

        if data.get("link_flair_text"):
            metadata_lines.append(f"**Flair:** {data['link_flair_text']}")

        content_parts.append("\n".join(metadata_lines))
        content_parts.append("\n\n---\n")

        # Add comments if available
        comments = data.get("comments", [])
        if comments:
            content_parts.append("## Comments\n")
            comments_text = self._format_comments_hierarchical(comments)
            content_parts.append(comments_text)

        # Combine all content
        full_content = "\n".join(content_parts).strip()

        if not full_content or len(full_content) < 50:
            raise ValueError(f"Failed to extract sufficient content from post {post_id}")

        # Determine source type
        source_type = self._map_post_type_to_source(data)

        # Build source URI
        permalink = data.get("permalink", f"/r/{subreddit}/comments/{post_id}")
        source_uri = f"https://reddit.com{permalink}"

        # Prepare base metadata
        base_metadata = {
            "post_id": post_id,
            "subreddit": subreddit,
            "author": data.get("author"),
            "score": data.get("score", 0),
            "upvote_ratio": data.get("upvote_ratio", 0.0),
            "num_comments": data.get("num_comments", 0),
            "over_18": data.get("over_18", False),
            "is_self": data.get("is_self", True),
            "created_utc": data.get("created_utc"),
            "permalink": permalink,
        }

        # Add flairs
        if data.get("link_flair_text"):
            base_metadata["link_flair"] = data["link_flair_text"]
        if data.get("author_flair_text"):
            base_metadata["author_flair"] = data["author_flair_text"]

        # Add awards
        awards = data.get("awards", [])
        if awards:
            base_metadata["awards"] = awards
            base_metadata["award_count"] = sum(award.get("count", 1) for award in awards)

        # Calculate engagement score
        engagement_score = self._calculate_engagement_score(data)
        base_metadata["engagement_score"] = engagement_score

        # Build category from subreddit and flair
        category = self._build_category(subreddit, data.get("link_flair_text"))
        if category:
            base_metadata["category"] = category

        # Neo4j relationship data (for comment threading)
        base_metadata["neo4j_relationships"] = self._build_relationship_data(comments)

        # Enrich metadata with source-specific fields
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=base_metadata,
            content=full_content,
        )

        # Create document
        document = await self._create_document(DocumentCreate(
            title=title,
            content=full_content,
            source_type=source_type,
            source_uri=source_uri,
            metadata=enriched_metadata,
        ))

        logger.info(
            f"Successfully ingested Reddit post {post_id} "
            f"as document {document.id} ({len(comments)} comments)"
        )

        return document

    def _format_comments_hierarchical(
        self,
        comments: List[Dict[str, Any]],
        depth: int = 0,
    ) -> str:
        """
        Format comments with hierarchical indentation.

        Args:
            comments: List of comment dictionaries
            depth: Current nesting depth

        Returns:
            Formatted comment text
        """
        formatted = []
        indent = "  " * depth

        for comment in comments:
            # Skip deleted/removed comments
            body = comment.get("body", "")
            if body in ["[deleted]", "[removed]"]:
                continue

            # Skip low-quality comments
            if comment.get("score", 0) < self.min_comment_score:
                continue

            # Format comment header
            author = comment.get("author", "[deleted]")
            score = comment.get("score", 0)
            edited = " (edited)" if comment.get("edited") else ""

            header = f"{indent}**u/{author}** ({score} points){edited}:"
            formatted.append(header)

            # Format comment body
            body_lines = body.split("\n")
            for line in body_lines:
                formatted.append(f"{indent}> {line}")

            formatted.append("")  # Blank line

            # Recursively format replies
            replies = comment.get("replies", [])
            if replies:
                replies_text = self._format_comments_hierarchical(replies, depth + 1)
                formatted.append(replies_text)

        return "\n".join(formatted)

    def _build_relationship_data(
        self,
        comments: List[Dict[str, Any]],
    ) -> Dict[str, List[Dict[str, str]]]:
        """
        Build Neo4j relationship data for comment threading.

        Relationships:
        - precedes: Sequential order in thread
        - depends_on: Parent-child relationships
        - contradicts: Detected disagreements
        - co_occurs_with: Co-mentioned entities

        Args:
            comments: List of comment dictionaries

        Returns:
            Dict of relationship types to relationship lists
        """
        relationships = {
            "precedes": [],
            "depends_on": [],
            "contradicts": [],
            "co_occurs_with": [],
        }

        def process_thread(comments_list: List[Dict[str, Any]], parent_id: Optional[str] = None):
            """Recursively process comment thread"""
            prev_comment_id = None

            for comment in comments_list:
                comment_id = comment.get("id")

                # Parent-child dependency
                if parent_id:
                    relationships["depends_on"].append({
                        "source": comment_id,
                        "target": parent_id,
                        "type": "parent_comment"
                    })

                # Sequential order (precedes)
                if prev_comment_id:
                    relationships["precedes"].append({
                        "source": prev_comment_id,
                        "target": comment_id,
                        "type": "comment_order"
                    })

                # Detect contradictions (simple heuristic)
                body = comment.get("body", "").lower()
                contradiction_markers = ["but ", "however ", "actually ", "no, ", "wrong", "incorrect"]
                if any(marker in body for marker in contradiction_markers) and parent_id:
                    relationships["contradicts"].append({
                        "source": comment_id,
                        "target": parent_id,
                        "type": "disagreement"
                    })

                prev_comment_id = comment_id

                # Recursively process replies
                replies = comment.get("replies", [])
                if replies:
                    process_thread(replies, comment_id)

        process_thread(comments)

        return relationships

    def _calculate_engagement_score(self, data: Dict[str, Any]) -> float:
        """
        Calculate engagement score (0-1) for Reddit post.

        Factors:
        - Score/upvotes (40%)
        - Number of comments (30%)
        - Upvote ratio (20%)
        - Awards (10%)

        Args:
            data: Post data

        Returns:
            Engagement score (0-1)
        """
        score = 0.0

        # Score component (max 0.4)
        post_score = data.get("score", 0)
        if post_score > 1000:
            score += 0.4
        elif post_score > 500:
            score += 0.3
        elif post_score > 100:
            score += 0.2
        elif post_score > 10:
            score += 0.1

        # Comments component (max 0.3)
        num_comments = data.get("num_comments", 0)
        if num_comments > 500:
            score += 0.3
        elif num_comments > 100:
            score += 0.2
        elif num_comments > 20:
            score += 0.1

        # Upvote ratio component (max 0.2)
        upvote_ratio = data.get("upvote_ratio", 0.5)
        score += upvote_ratio * 0.2

        # Awards component (max 0.1)
        awards = data.get("awards", [])
        if awards:
            award_count = sum(award.get("count", 1) for award in awards)
            if award_count > 5:
                score += 0.1
            elif award_count > 0:
                score += 0.05

        return min(1.0, score)

    def _map_post_type_to_source(self, data: Dict[str, Any]) -> SourceType:
        """
        Map Reddit post type to SourceType.

        Args:
            data: Post data

        Returns:
            Appropriate SourceType enum value
        """
        if data.get("is_self"):
            return SourceType.TEXT
        else:
            return SourceType.WEB

    def _build_category(
        self,
        subreddit: str,
        flair: Optional[str]
    ) -> Optional[str]:
        """
        Build category from subreddit and flair.

        Args:
            subreddit: Subreddit name
            flair: Link flair text

        Returns:
            Category string
        """
        if flair:
            return f"{subreddit}/{flair}"
        return subreddit

    async def ingest_post(
        self,
        post: RedditPost,
    ) -> Document:
        """
        Ingest RedditPost object directly.

        Args:
            post: RedditPost instance

        Returns:
            Created Document object
        """
        # Convert post to data dictionary
        data = {
            "post_id": post.id,
            "id": post.id,
            "title": post.title,
            "author": post.author,
            "subreddit": post.subreddit,
            "selftext": post.selftext,
            "url": post.url,
            "permalink": post.permalink,
            "created_utc": post.created_utc.isoformat(),
            "score": post.score,
            "upvote_ratio": post.upvote_ratio,
            "num_comments": post.num_comments,
            "over_18": post.over_18,
            "is_self": post.is_self,
            "link_flair_text": post.link_flair_text,
            "author_flair_text": post.author_flair_text,
            "awards": post.awards,
            "comments": self._convert_comments_to_dict(post.comments),
        }

        return await self.ingest_with_validation(
            source=IngestionSource.REDDIT,
            data=data
        )

    def _convert_comments_to_dict(
        self,
        comments: List[RedditComment],
    ) -> List[Dict[str, Any]]:
        """Convert RedditComment objects to dictionaries"""
        result = []

        for comment in comments:
            comment_dict = {
                "id": comment.id,
                "author": comment.author,
                "body": comment.body,
                "created_utc": comment.created_utc.isoformat(),
                "score": comment.score,
                "is_submitter": comment.is_submitter,
                "edited": comment.edited,
                "depth": comment.depth,
                "parent_id": comment.parent_id,
                "permalink": comment.permalink,
                "awards": comment.awards,
                "replies": self._convert_comments_to_dict(comment.replies),
            }
            result.append(comment_dict)

        return result

    async def batch_ingest_posts(
        self,
        posts: List[RedditPost],
    ) -> List[Document]:
        """
        Batch ingest multiple Reddit posts.

        Args:
            posts: List of RedditPost objects

        Returns:
            List of created Document objects
        """
        logger.info(f"Batch ingesting {len(posts)} Reddit posts")

        # Convert posts to data dicts
        data_batch = []
        for post in posts:
            data = {
                "post_id": post.id,
                "id": post.id,
                "title": post.title,
                "author": post.author,
                "subreddit": post.subreddit,
                "selftext": post.selftext,
                "url": post.url,
                "permalink": post.permalink,
                "created_utc": post.created_utc.isoformat(),
                "score": post.score,
                "upvote_ratio": post.upvote_ratio,
                "num_comments": post.num_comments,
                "over_18": post.over_18,
                "is_self": post.is_self,
                "link_flair_text": post.link_flair_text,
                "author_flair_text": post.author_flair_text,
                "awards": post.awards,
                "comments": self._convert_comments_to_dict(post.comments),
            }
            data_batch.append(data)

        # Use parent batch_ingest method
        return await self.batch_ingest(
            source=IngestionSource.REDDIT,
            data_batch=data_batch
        )

    async def sync_subreddit(
        self,
        subreddit_name: str,
        sort: str = 'hot',
        limit: int = 25,
    ) -> List[Document]:
        """
        Sync posts from subreddit.

        Args:
            subreddit_name: Subreddit name
            sort: Sort method ('hot', 'new', 'top')
            limit: Maximum posts to sync

        Returns:
            List of created Document objects

        Raises:
            RuntimeError: If Reddit client not configured
        """
        if not self.reddit_client:
            raise RuntimeError(
                "Reddit client not configured. "
                "Pass RedditClient to constructor."
            )

        logger.info(f"Syncing {limit} posts from r/{subreddit_name}")

        async with self.reddit_client as client:
            posts = await client.get_subreddit_posts(
                subreddit_name=subreddit_name,
                sort=sort,
                limit=limit,
                filter_nsfw=self.filter_nsfw,
            )

        logger.info(f"Found {len(posts)} posts in r/{subreddit_name}")

        return await self.batch_ingest_posts(posts)
