"""
Mock External API Responses for Testing

Provides mock implementations for:
- Karakeep API
- Reddit API
- Firecrawl API
"""

from typing import Dict, Any, List, Optional
from datetime import datetime
from uuid import uuid4


class MockKarakeepAPI:
    """Mock Karakeep API for testing"""

    def __init__(self):
        self.mock_notes = self._generate_mock_notes()
        self.mock_graph = self._generate_mock_graph()

    def _generate_mock_notes(self) -> List[Dict[str, Any]]:
        """Generate sample Karakeep notes"""
        return [
            {
                "id": str(uuid4()),
                "title": "Sample Note 1",
                "content": "This is a test note about neural networks.",
                "tags": ["ai", "machine-learning"],
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
                "metadata": {
                    "author": "test_user",
                    "source": "karakeep"
                }
            },
            {
                "id": str(uuid4()),
                "title": "Sample Note 2",
                "content": "This is a test note about knowledge graphs.",
                "tags": ["graph", "knowledge"],
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
                "metadata": {
                    "author": "test_user",
                    "source": "karakeep"
                }
            }
        ]

    def _generate_mock_graph(self) -> Dict[str, Any]:
        """Generate sample Karakeep graph structure"""
        return {
            "nodes": [
                {
                    "id": "node_1",
                    "label": "Neural Networks",
                    "type": "concept",
                    "properties": {"importance": 0.9}
                },
                {
                    "id": "node_2",
                    "label": "Deep Learning",
                    "type": "concept",
                    "properties": {"importance": 0.85}
                }
            ],
            "edges": [
                {
                    "source": "node_1",
                    "target": "node_2",
                    "type": "related_to",
                    "weight": 0.8
                }
            ]
        }

    async def get_notes(self, limit: int = 10, offset: int = 0) -> Dict[str, Any]:
        """Mock get notes endpoint"""
        return {
            "notes": self.mock_notes[offset:offset + limit],
            "total": len(self.mock_notes),
            "limit": limit,
            "offset": offset
        }

    async def get_note(self, note_id: str) -> Optional[Dict[str, Any]]:
        """Mock get single note endpoint"""
        for note in self.mock_notes:
            if note["id"] == note_id:
                return note
        return None

    async def create_note(self, note_data: Dict[str, Any]) -> Dict[str, Any]:
        """Mock create note endpoint"""
        new_note = {
            "id": str(uuid4()),
            "created_at": datetime.utcnow().isoformat(),
            "updated_at": datetime.utcnow().isoformat(),
            **note_data
        }
        self.mock_notes.append(new_note)
        return new_note

    async def get_graph(self) -> Dict[str, Any]:
        """Mock get knowledge graph endpoint"""
        return self.mock_graph

    async def search_notes(self, query: str, limit: int = 10) -> Dict[str, Any]:
        """Mock search notes endpoint"""
        results = [
            note for note in self.mock_notes
            if query.lower() in note["title"].lower() or query.lower() in note["content"].lower()
        ]
        return {
            "results": results[:limit],
            "total": len(results),
            "query": query
        }


class MockRedditAPI:
    """Mock Reddit API for testing"""

    def __init__(self):
        self.mock_posts = self._generate_mock_posts()
        self.mock_comments = self._generate_mock_comments()

    def _generate_mock_posts(self) -> List[Dict[str, Any]]:
        """Generate sample Reddit posts"""
        return [
            {
                "id": f"post_{uuid4().hex[:8]}",
                "title": "Test Post 1",
                "selftext": "This is a test post about AI.",
                "author": "test_user_1",
                "subreddit": "MachineLearning",
                "score": 150,
                "num_comments": 25,
                "created_utc": datetime.utcnow().timestamp(),
                "url": "https://reddit.com/r/MachineLearning/test1",
                "permalink": "/r/MachineLearning/test1"
            },
            {
                "id": f"post_{uuid4().hex[:8]}",
                "title": "Test Post 2",
                "selftext": "This is a test post about neural networks.",
                "author": "test_user_2",
                "subreddit": "deeplearning",
                "score": 200,
                "num_comments": 40,
                "created_utc": datetime.utcnow().timestamp(),
                "url": "https://reddit.com/r/deeplearning/test2",
                "permalink": "/r/deeplearning/test2"
            }
        ]

    def _generate_mock_comments(self) -> List[Dict[str, Any]]:
        """Generate sample Reddit comments"""
        return [
            {
                "id": f"comment_{uuid4().hex[:8]}",
                "body": "Great post! Very informative.",
                "author": "commenter_1",
                "score": 10,
                "created_utc": datetime.utcnow().timestamp(),
                "parent_id": self.mock_posts[0]["id"]
            },
            {
                "id": f"comment_{uuid4().hex[:8]}",
                "body": "Thanks for sharing this.",
                "author": "commenter_2",
                "score": 5,
                "created_utc": datetime.utcnow().timestamp(),
                "parent_id": self.mock_posts[0]["id"]
            }
        ]

    async def get_subreddit_posts(
        self,
        subreddit: str,
        limit: int = 25,
        time_filter: str = "day"
    ) -> List[Dict[str, Any]]:
        """Mock get subreddit posts endpoint"""
        filtered_posts = [
            post for post in self.mock_posts
            if post["subreddit"].lower() == subreddit.lower()
        ]
        return filtered_posts[:limit]

    async def get_post(self, post_id: str) -> Optional[Dict[str, Any]]:
        """Mock get single post endpoint"""
        for post in self.mock_posts:
            if post["id"] == post_id:
                return post
        return None

    async def get_comments(self, post_id: str, limit: int = 100) -> List[Dict[str, Any]]:
        """Mock get post comments endpoint"""
        comments = [
            comment for comment in self.mock_comments
            if comment["parent_id"] == post_id
        ]
        return comments[:limit]

    async def search_posts(
        self,
        query: str,
        subreddit: Optional[str] = None,
        limit: int = 25
    ) -> List[Dict[str, Any]]:
        """Mock search posts endpoint"""
        results = [
            post for post in self.mock_posts
            if query.lower() in post["title"].lower() or query.lower() in post["selftext"].lower()
        ]

        if subreddit:
            results = [
                post for post in results
                if post["subreddit"].lower() == subreddit.lower()
            ]

        return results[:limit]


class MockFirecrawlAPI:
    """Mock Firecrawl API for testing"""

    def __init__(self):
        self.mock_crawl_results = self._generate_mock_crawl_results()

    def _generate_mock_crawl_results(self) -> Dict[str, Any]:
        """Generate sample crawl results"""
        return {
            "url": "https://example.com/article",
            "title": "Test Article",
            "content": "This is test content from a web crawl.",
            "html": "<html><body>Test content</body></html>",
            "markdown": "# Test Article\n\nThis is test content from a web crawl.",
            "metadata": {
                "author": "Test Author",
                "published_date": datetime.utcnow().isoformat(),
                "tags": ["test", "sample"]
            },
            "links": [
                {"url": "https://example.com/link1", "text": "Link 1"},
                {"url": "https://example.com/link2", "text": "Link 2"}
            ],
            "images": [
                {"url": "https://example.com/image1.jpg", "alt": "Image 1"},
                {"url": "https://example.com/image2.jpg", "alt": "Image 2"}
            ]
        }

    async def crawl_url(self, url: str, options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Mock crawl URL endpoint"""
        result = self.mock_crawl_results.copy()
        result["url"] = url

        if options:
            # Apply options if specified
            if not options.get("include_html", True):
                result.pop("html", None)
            if not options.get("include_images", True):
                result.pop("images", None)
            if not options.get("include_links", True):
                result.pop("links", None)

        return result

    async def batch_crawl(self, urls: List[str]) -> List[Dict[str, Any]]:
        """Mock batch crawl endpoint"""
        results = []
        for url in urls:
            result = await self.crawl_url(url)
            results.append(result)
        return results

    async def get_crawl_status(self, job_id: str) -> Dict[str, Any]:
        """Mock get crawl status endpoint"""
        return {
            "job_id": job_id,
            "status": "completed",
            "progress": 100,
            "urls_processed": 1,
            "urls_total": 1,
            "started_at": datetime.utcnow().isoformat(),
            "completed_at": datetime.utcnow().isoformat()
        }
