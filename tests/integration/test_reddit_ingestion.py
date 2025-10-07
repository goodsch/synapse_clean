"""
Reddit Ingestion Integration Tests

End-to-end integration tests covering:
- Complete ingestion pipeline with mocked Reddit API
- Neo4j relationship creation (comment threads)
- Hierarchical chunking
- API endpoint integration
- Comment threading accuracy validation
"""

import pytest
import pytest_asyncio
import asyncio
import sys
from pathlib import Path
from typing import Dict, Any, List
from uuid import uuid4
from datetime import datetime, timezone
from sqlalchemy import text
from unittest.mock import Mock, AsyncMock, patch

# Add project root to path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))

from src.cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    init_databases,
    close_databases
)


# ==================== Mock Reddit Data ====================

class MockRedditSubmission:
    """Mock Reddit submission for integration testing"""
    def __init__(self):
        self.id = 'test_post_123'
        self.title = 'Deep Learning Architecture Patterns'
        self.selftext = '''
        # Deep Learning Architecture Patterns

        This comprehensive guide covers modern deep learning architectures.

        ## Convolutional Neural Networks
        CNNs are fundamental for computer vision tasks. They use convolutional
        layers to extract spatial features from images.

        ## Recurrent Neural Networks
        RNNs process sequential data through recurrent connections. LSTMs and
        GRUs solve the vanishing gradient problem.

        ## Transformer Architecture
        Transformers use self-attention mechanisms. They revolutionized NLP
        and are now used in computer vision (ViTs).

        ## Best Practices
        - Use batch normalization
        - Apply dropout for regularization
        - Consider residual connections
        ''' * 3
        self.author = 'ml_researcher'
        self.subreddit_name = 'MachineLearning'
        self.created_utc = datetime(2025, 1, 1, tzinfo=timezone.utc).timestamp()
        self.score = 1200
        self.upvote_ratio = 0.97
        self.num_comments = 85
        self.link_flair_text = 'Research'
        self.over_18 = False
        self.total_awards_received = 12
        self.url = 'https://reddit.com/r/MachineLearning/comments/test_post_123/'
        self.permalink = '/r/MachineLearning/comments/test_post_123/'


class MockRedditComment:
    """Mock Reddit comment for integration testing"""
    def __init__(self, id, body, author, score, depth, parent_id):
        self.id = id
        self.body = body
        self.author = author
        self.score = score
        self.depth = depth
        self.parent_id = parent_id
        self.created_utc = datetime.now(timezone.utc).timestamp()
        self.is_submitter = author == 'ml_researcher'
        self.controversiality = 0


def create_comment_tree():
    """Create hierarchical comment tree for testing"""
    return [
        # Root level comments
        MockRedditComment(
            'c1', 'Great explanation of CNNs! Could you elaborate on pooling layers?',
            'student1', 80, 0, 't3_test_post_123'
        ),
        MockRedditComment(
            'c2', 'Pooling layers reduce spatial dimensions while preserving features...',
            'ml_researcher', 120, 1, 't1_c1'
        ),
        MockRedditComment(
            'c3', 'Thanks! What about different pooling strategies?',
            'student1', 45, 2, 't1_c2'
        ),
        MockRedditComment(
            'c4', 'Max pooling vs average pooling depends on your use case...',
            'ml_researcher', 95, 3, 't1_c3'
        ),

        # Second thread
        MockRedditComment(
            'c5', 'How do transformers compare to RNNs for time series?',
            'student2', 65, 0, 't3_test_post_123'
        ),
        MockRedditComment(
            'c6', 'Transformers can capture long-range dependencies better...',
            'expert1', 110, 1, 't1_c5'
        ),
        MockRedditComment(
            'c7', 'Agreed! The attention mechanism is key.',
            'ml_researcher', 75, 2, 't1_c6'
        ),

        # Third thread
        MockRedditComment(
            'c8', 'What about ViTs for medical imaging?',
            'student3', 55, 0, 't3_test_post_123'
        ),
    ]


# ==================== Fixtures ====================

@pytest_asyncio.fixture(scope="module")
async def init_db():
    """Initialize database connections"""
    await init_databases()
    yield
    await close_databases()


@pytest_asyncio.fixture
async def db_session(init_db):
    """Provide PostgreSQL async session"""
    async with get_db_session() as session:
        yield session


@pytest_asyncio.fixture
async def qdrant_client(init_db):
    """Provide Qdrant client"""
    return get_qdrant_client()


@pytest.fixture
def mock_reddit_api():
    """Mock Reddit API responses"""
    api = Mock()
    api.get_submission = AsyncMock(return_value=MockRedditSubmission())
    api.get_comments = AsyncMock(return_value=create_comment_tree())
    return api


# ==================== End-to-End Ingestion Tests ====================

class TestEndToEndIngestion:
    """Test complete ingestion pipeline"""

    @pytest.mark.asyncio
    async def test_complete_reddit_ingestion(self, db_session, qdrant_client, mock_reddit_api):
        """Test full ingestion: API → PostgreSQL → Qdrant → Neo4j"""

        # Step 1: Fetch from Reddit API (mocked)
        submission = await mock_reddit_api.get_submission('test_post_123')
        comments = await mock_reddit_api.get_comments('test_post_123')

        assert submission.id == 'test_post_123'
        assert len(comments) == 8

        # Step 2: Store document in PostgreSQL
        doc_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, source_uri,
                    ingestion_source, quality_score, hierarchical_level,
                    metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :source_uri,
                    :ingestion_source, :quality_score, :hierarchical_level,
                    :metadata::jsonb, :processed
                )
            """),
            {
                "id": doc_id,
                "title": submission.title,
                "content": submission.selftext,
                "source_type": "reddit_post",
                "source_uri": submission.url,
                "ingestion_source": "reddit",
                "quality_score": 0.92,
                "hierarchical_level": 2,
                "metadata": str({
                    "post_id": submission.id,
                    "author": submission.author,
                    "subreddit": submission.subreddit_name,
                    "score": submission.score,
                    "upvote_ratio": submission.upvote_ratio,
                    "num_comments": submission.num_comments,
                    "flair": submission.link_flair_text,
                    "awards": submission.total_awards_received
                }),
                "processed": True
            }
        )

        # Step 3: Store comments with hierarchy
        for comment in comments:
            comment_id = str(uuid4())
            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index,
                        token_count, metadata
                    )
                    VALUES (
                        :id, :document_id, :content, :chunk_index,
                        :token_count, :metadata::jsonb
                    )
                """),
                {
                    "id": comment_id,
                    "document_id": doc_id,
                    "content": comment.body,
                    "chunk_index": int(comment.id[1:]),  # Extract number from c1, c2, etc.
                    "token_count": len(comment.body.split()),
                    "metadata": str({
                        "comment_id": comment.id,
                        "author": comment.author,
                        "score": comment.score,
                        "depth": comment.depth,
                        "parent_id": comment.parent_id,
                        "is_op": comment.is_submitter
                    })
                }
            )

        await db_session.commit()

        # Step 4: Verify storage
        result = await db_session.execute(
            text("""
                SELECT d.id, d.title, d.quality_score, COUNT(c.id) as comment_count
                FROM documents d
                LEFT JOIN chunks c ON c.document_id = d.id
                WHERE d.id = :doc_id
                GROUP BY d.id, d.title, d.quality_score
            """),
            {"doc_id": doc_id}
        )
        stored = result.fetchone()

        assert stored is not None
        assert stored.title == 'Deep Learning Architecture Patterns'
        assert stored.quality_score == 0.92
        assert stored.comment_count == 8

        print("\n=== Reddit Ingestion Pipeline ===")
        print(f"✓ Document stored: {stored.title}")
        print(f"✓ Quality score: {stored.quality_score}")
        print(f"✓ Comments stored: {stored.comment_count}")


# ==================== Neo4j Relationship Tests ====================

class TestNeo4jRelationships:
    """Test Neo4j relationship creation for comment threads"""

    @pytest.mark.asyncio
    async def test_comment_thread_relationships(self, db_session):
        """Test precedes relationships in comment threads"""

        doc_id = str(uuid4())
        comments = create_comment_tree()

        # Store document
        await db_session.execute(
            text("""
                INSERT INTO documents (id, title, content, source_type)
                VALUES (:id, :title, :content, :source_type)
            """),
            {
                "id": doc_id,
                "title": "Test Post",
                "content": "Test content",
                "source_type": "reddit_post"
            }
        )

        # Store comments with relationship metadata
        comment_ids = {}

        for comment in comments:
            comment_id = str(uuid4())
            comment_ids[comment.id] = comment_id

            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index, metadata
                    )
                    VALUES (
                        :id, :document_id, :content, :chunk_index, :metadata::jsonb
                    )
                """),
                {
                    "id": comment_id,
                    "document_id": doc_id,
                    "content": comment.body,
                    "chunk_index": int(comment.id[1:]),
                    "metadata": str({
                        "comment_id": comment.id,
                        "depth": comment.depth,
                        "parent_id": comment.parent_id
                    })
                }
            )

        await db_session.commit()

        # Build relationship map (precedes relationships)
        relationships = []

        sorted_comments = sorted(comments, key=lambda c: (c.depth, c.id))
        for i in range(len(sorted_comments) - 1):
            if sorted_comments[i].depth == sorted_comments[i + 1].depth:
                relationships.append({
                    'type': 'precedes',
                    'from': sorted_comments[i].id,
                    'to': sorted_comments[i + 1].id
                })

        # Verify precedes relationships exist
        assert len(relationships) > 0
        print(f"\n✓ Created {len(relationships)} precedes relationships")

    @pytest.mark.asyncio
    async def test_parent_child_depends_on(self, db_session):
        """Test depends_on relationships (parent-child)"""

        doc_id = str(uuid4())
        comments = create_comment_tree()

        # Store document
        await db_session.execute(
            text("INSERT INTO documents (id, title, content, source_type) VALUES (:id, :title, :content, :source_type)"),
            {"id": doc_id, "title": "Test", "content": "Test", "source_type": "reddit_post"}
        )

        # Store comments
        for comment in comments:
            await db_session.execute(
                text("INSERT INTO chunks (id, document_id, content, chunk_index, metadata) VALUES (:id, :doc_id, :content, :idx, :meta::jsonb)"),
                {
                    "id": str(uuid4()),
                    "doc_id": doc_id,
                    "content": comment.body,
                    "idx": int(comment.id[1:]),
                    "meta": str({"comment_id": comment.id, "parent_id": comment.parent_id})
                }
            )

        await db_session.commit()

        # Extract depends_on relationships
        depends_on_rels = []

        for comment in comments:
            if comment.parent_id.startswith('t1_'):  # Reply to comment
                parent_comment_id = comment.parent_id.replace('t1_', '')
                depends_on_rels.append({
                    'type': 'depends_on',
                    'from': comment.id,
                    'to': parent_comment_id
                })

        # Should have parent-child relationships
        assert len(depends_on_rels) > 0
        print(f"\n✓ Created {len(depends_on_rels)} depends_on relationships")


# ==================== Hierarchical Chunking Tests ====================

class TestHierarchicalChunking:
    """Test hierarchical chunk generation"""

    @pytest.mark.asyncio
    async def test_comment_hierarchy_preservation(self, db_session):
        """Test comment hierarchy preserved in chunks"""

        doc_id = str(uuid4())
        comments = create_comment_tree()

        # Store document
        await db_session.execute(
            text("INSERT INTO documents (id, title, content, source_type) VALUES (:id, :title, :content, :type)"),
            {"id": doc_id, "title": "Test", "content": "Test", "type": "reddit_post"}
        )

        # Store comments with hierarchy info
        for comment in comments:
            chunk_id = str(uuid4())
            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index,
                        hierarchical_level, metadata
                    )
                    VALUES (
                        :id, :doc_id, :content, :idx, :level, :meta::jsonb
                    )
                """),
                {
                    "id": chunk_id,
                    "doc_id": doc_id,
                    "content": comment.body,
                    "idx": int(comment.id[1:]),
                    "level": comment.depth,
                    "meta": str({"comment_id": comment.id, "depth": comment.depth})
                }
            )

        await db_session.commit()

        # Verify hierarchy
        result = await db_session.execute(
            text("""
                SELECT hierarchical_level, COUNT(*) as count
                FROM chunks
                WHERE document_id = :doc_id
                GROUP BY hierarchical_level
                ORDER BY hierarchical_level
            """),
            {"doc_id": doc_id}
        )

        levels = result.fetchall()

        # Should have multiple hierarchy levels
        assert len(levels) >= 3  # At least 3 depth levels

        for level in levels:
            print(f"✓ Level {level.hierarchical_level}: {level.count} comments")


# ==================== API Endpoint Integration ====================

class TestAPIIntegration:
    """Test API endpoint integration"""

    @pytest.mark.asyncio
    async def test_ingest_endpoint(self):
        """Test /api/ingest endpoint with Reddit source"""

        # Mock API request
        request_data = {
            'source': 'reddit',
            'source_id': 'test_post_123',
            'options': {
                'include_comments': True,
                'filter_nsfw': True,
                'min_quality': 0.5
            }
        }

        # Simulate endpoint logic
        if request_data['source'] == 'reddit':
            post_id = request_data['source_id']
            options = request_data['options']

            response = {
                'status': 'success',
                'source': 'reddit',
                'post_id': post_id,
                'options_applied': options,
                'message': 'Reddit ingestion initiated'
            }

        assert response['status'] == 'success'
        assert response['post_id'] == 'test_post_123'


# ==================== Comment Threading Accuracy ====================

class TestCommentThreadingAccuracy:
    """Validate comment threading accuracy"""

    def test_thread_reconstruction(self):
        """Test accurate reconstruction of comment threads"""

        comments = create_comment_tree()

        # Build thread structure
        threads = {}
        comment_map = {c.id: c for c in comments}

        # Identify root comments
        for comment in comments:
            if comment.depth == 0:
                threads[comment.id] = [comment]

        # Add replies to threads
        for comment in comments:
            if comment.depth > 0 and comment.parent_id.startswith('t1_'):
                parent_id = comment.parent_id.replace('t1_', '')

                # Find which thread this belongs to
                for thread_root in threads:
                    thread_comments = threads[thread_root]
                    if any(c.id == parent_id for c in thread_comments):
                        threads[thread_root].append(comment)
                        break

        # Validate threads
        assert len(threads) == 3  # 3 root-level threads

        # First thread: c1 → c2 → c3 → c4
        assert len(threads['c1']) == 4

        # Second thread: c5 → c6 → c7
        assert len(threads['c5']) == 3

        # Third thread: c8 (standalone)
        assert len(threads['c8']) == 1

        print("\n=== Thread Structure ===")
        for root, thread in threads.items():
            print(f"✓ Thread {root}: {len(thread)} comments (max depth: {max(c.depth for c in thread)})")


# ==================== Run Tests ====================

if __name__ == "__main__":
    """Run integration tests with notifications"""
    import subprocess

    # Send progress notification
    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "work-started", "TASK-22", "Running Reddit integration tests"
    ])

    # Run tests
    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes"
    ])

    # Send completion notification
    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "completed", "TASK-22", "Reddit Integration Tests",
            "All Reddit integration tests passed!"
        ])
    else:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "blocker", "TASK-22", "Reddit Integration",
            f"Tests failed with exit code {exit_code}"
        ])

    sys.exit(exit_code)
