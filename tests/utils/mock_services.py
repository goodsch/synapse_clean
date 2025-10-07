"""
Mock services for testing external dependencies.
Provides consistent mock implementations for Anthropic API, databases, and other services.
"""
import asyncio
import json
import random
import time
from typing import Dict, Any, List, Optional, Union
from unittest.mock import AsyncMock, MagicMock, Mock
from datetime import datetime, timedelta
import uuid


class MockAnthropicClient:
    """Mock Anthropic API client for testing."""
    
    def __init__(self, simulate_delays: bool = False, failure_rate: float = 0.0):
        """
        Initialize mock client.
        
        Args:
            simulate_delays: Whether to simulate network delays
            failure_rate: Probability of API failures (0.0 to 1.0)
        """
        self.simulate_delays = simulate_delays
        self.failure_rate = failure_rate
        self.call_count = 0
        self.messages = MockMessages(simulate_delays, failure_rate)
    
    async def create_message(self, **kwargs) -> Dict[str, Any]:
        """Mock message creation."""
        return await self.messages.create(**kwargs)


class MockMessages:
    """Mock Anthropic messages API."""
    
    def __init__(self, simulate_delays: bool = False, failure_rate: float = 0.0):
        self.simulate_delays = simulate_delays
        self.failure_rate = failure_rate
        self.call_count = 0
    
    async def create(self, **kwargs) -> Dict[str, Any]:
        """Mock message creation with realistic responses."""
        self.call_count += 1
        
        # Simulate API failures
        if random.random() < self.failure_rate:
            raise Exception(f"Anthropic API error (simulated failure #{self.call_count})")
        
        # Simulate network delays
        if self.simulate_delays:
            delay = random.uniform(0.5, 2.0)  # 0.5-2 second delay
            await asyncio.sleep(delay)
        
        # Generate mock response based on request content
        messages = kwargs.get("messages", [])
        model = kwargs.get("model", "claude-3-sonnet-20240229")
        max_tokens = kwargs.get("max_tokens", 1000)
        
        # Extract user message for context-aware responses
        user_message = ""
        for msg in messages:
            if msg.get("role") == "user":
                user_message = msg.get("content", "")
                break
        
        # Generate contextually appropriate response
        response_text = self._generate_contextual_response(user_message)
        
        return MockMessageResponse(
            content=[MockContentBlock(text=response_text)],
            model=model,
            usage=MockUsage(
                input_tokens=len(user_message.split()),
                output_tokens=len(response_text.split())
            )
        )
    
    def _generate_contextual_response(self, user_message: str) -> str:
        """Generate contextually appropriate mock responses."""
        message_lower = user_message.lower()
        
        # Content analysis requests
        if any(word in message_lower for word in ["analyze", "extract", "identify", "classify"]):
            if "concept" in message_lower:
                return json.dumps({
                    "concepts": [
                        {"name": "machine learning", "importance": 0.9, "frequency": 5},
                        {"name": "data analysis", "importance": 0.8, "frequency": 3},
                        {"name": "algorithms", "importance": 0.7, "frequency": 4}
                    ]
                })
            
            elif "sentiment" in message_lower:
                return json.dumps({
                    "sentiment": {
                        "overall": "positive",
                        "confidence": 0.85,
                        "scores": {"positive": 0.7, "neutral": 0.2, "negative": 0.1}
                    }
                })
            
            elif "quality" in message_lower or "assess" in message_lower:
                return json.dumps({
                    "quality_assessment": {
                        "overall_score": 0.82,
                        "readability": 0.78,
                        "coherence": 0.85,
                        "structure": 0.80,
                        "quality_level": "good"
                    }
                })
            
            elif "relationship" in message_lower or "connection" in message_lower:
                return json.dumps({
                    "relationships": [
                        {"source": "machine learning", "target": "data analysis", "strength": 0.8, "type": "enables"},
                        {"source": "algorithms", "target": "machine learning", "strength": 0.9, "type": "implements"}
                    ]
                })
        
        # Summarization requests
        elif any(word in message_lower for word in ["summarize", "summary", "key points"]):
            return json.dumps({
                "summary": "This document discusses key concepts in data science and machine learning, "
                          "focusing on algorithmic approaches to data analysis and pattern recognition.",
                "key_points": [
                    "Machine learning algorithms enable automated pattern recognition",
                    "Data quality is crucial for accurate analysis",
                    "Various techniques exist for different problem types"
                ]
            })
        
        # Classification requests
        elif any(word in message_lower for word in ["classify", "category", "type"]):
            categories = ["academic", "technical", "business", "educational", "research"]
            return json.dumps({
                "classification": {
                    "primary_category": random.choice(categories),
                    "confidence": round(random.uniform(0.7, 0.95), 2),
                    "secondary_categories": random.sample(categories, 2)
                }
            })
        
        # Default response for unrecognized requests
        else:
            return json.dumps({
                "response": "This is a mock response for testing purposes. "
                           "The content has been processed successfully.",
                "confidence": 0.85,
                "processing_time": round(random.uniform(0.5, 2.0), 2)
            })


class MockContentBlock:
    """Mock content block in Anthropic response."""
    
    def __init__(self, text: str):
        self.text = text
        self.type = "text"


class MockUsage:
    """Mock usage statistics."""
    
    def __init__(self, input_tokens: int, output_tokens: int):
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens


class MockMessageResponse:
    """Mock message response from Anthropic API."""
    
    def __init__(self, content: List[MockContentBlock], model: str, usage: MockUsage):
        self.content = content
        self.model = model
        self.usage = usage
        self.id = f"msg_{uuid.uuid4().hex[:8]}"
        self.created_at = datetime.now().isoformat()


class MockDatabaseSession:
    """Mock database session for testing."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
        self.transaction_active = False
        self.data_store = {}
        self.call_count = 0
    
    async def __aenter__(self):
        """Async context manager entry."""
        self.transaction_active = True
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit."""
        self.transaction_active = False
        if exc_type:
            await self.rollback()
        else:
            await self.commit()
    
    async def execute(self, query, params=None):
        """Mock query execution."""
        self.call_count += 1
        
        if self.simulate_errors and random.random() < 0.1:  # 10% error rate
            raise Exception(f"Database error (simulated) on call #{self.call_count}")
        
        # Simulate query processing delay
        await asyncio.sleep(random.uniform(0.01, 0.1))
        
        # Return mock result
        return MockQueryResult()
    
    async def commit(self):
        """Mock transaction commit."""
        if self.simulate_errors and random.random() < 0.05:  # 5% commit error rate
            raise Exception("Transaction commit failed (simulated)")
    
    async def rollback(self):
        """Mock transaction rollback."""
        pass
    
    async def close(self):
        """Mock session close."""
        pass


class MockQueryResult:
    """Mock database query result."""
    
    def __init__(self):
        self.rowcount = random.randint(0, 10)
        self.rows = [{"id": i, "data": f"mock_data_{i}"} for i in range(self.rowcount)]
    
    def fetchall(self):
        """Fetch all rows."""
        return self.rows
    
    def fetchone(self):
        """Fetch one row."""
        return self.rows[0] if self.rows else None


class MockNeo4jDriver:
    """Mock Neo4j driver for testing."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
        self.graph_data = {
            "nodes": [],
            "relationships": []
        }
    
    def session(self, **kwargs):
        """Create mock session."""
        return MockNeo4jSession(self.simulate_errors, self.graph_data)
    
    async def close(self):
        """Close mock driver."""
        pass


class MockNeo4jSession:
    """Mock Neo4j session."""
    
    def __init__(self, simulate_errors: bool = False, graph_data: Dict = None):
        self.simulate_errors = simulate_errors
        self.graph_data = graph_data or {"nodes": [], "relationships": []}
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        pass
    
    def run(self, query: str, parameters: Dict = None):
        """Mock query execution."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Neo4j query failed (simulated)")
        
        # Return mock result based on query type
        if "CREATE" in query.upper():
            return MockNeo4jResult([{"created": True}])
        elif "MATCH" in query.upper():
            return MockNeo4jResult(self.graph_data.get("nodes", [])[:5])  # Return up to 5 nodes
        else:
            return MockNeo4jResult([])


class MockNeo4jResult:
    """Mock Neo4j query result."""
    
    def __init__(self, data: List[Dict]):
        self.data = data
    
    def data(self):
        """Return result data."""
        return [{"record": item} for item in self.data]


class MockQdrantClient:
    """Mock Qdrant vector database client."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
        self.collections = {}
        self.vectors = {}
    
    async def search(self, collection_name: str, query_vector: List[float], limit: int = 10, **kwargs):
        """Mock vector search."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Qdrant search failed (simulated)")
        
        # Return mock search results
        results = []
        for i in range(min(limit, 5)):  # Return up to 5 results
            results.append({
                "id": f"doc_{i}",
                "score": round(random.uniform(0.7, 0.98), 3),
                "payload": {
                    "title": f"Mock Document {i}",
                    "content": f"Mock content for document {i}"
                }
            })
        
        return results
    
    async def upsert(self, collection_name: str, points: List[Dict], **kwargs):
        """Mock vector insertion/update."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Qdrant upsert failed (simulated)")
        
        # Store vectors in mock storage
        if collection_name not in self.vectors:
            self.vectors[collection_name] = []
        
        self.vectors[collection_name].extend(points)
        return {"status": "success", "count": len(points)}
    
    async def create_collection(self, collection_name: str, config: Dict):
        """Mock collection creation."""
        self.collections[collection_name] = config
        return {"status": "success"}


class MockRedisClient:
    """Mock Redis client for testing."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
        self.data_store = {}
    
    async def get(self, key: str) -> Optional[str]:
        """Mock GET operation."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Redis GET failed (simulated)")
        
        return self.data_store.get(key)
    
    async def set(self, key: str, value: str, expire: Optional[int] = None) -> bool:
        """Mock SET operation."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Redis SET failed (simulated)")
        
        self.data_store[key] = value
        # Note: Expiration not implemented in mock
        return True
    
    async def delete(self, key: str) -> int:
        """Mock DELETE operation."""
        if self.simulate_errors and random.random() < 0.1:
            raise Exception("Redis DELETE failed (simulated)")
        
        if key in self.data_store:
            del self.data_store[key]
            return 1
        return 0
    
    async def exists(self, key: str) -> bool:
        """Mock EXISTS operation."""
        return key in self.data_store
    
    async def close(self):
        """Mock connection close."""
        pass


class MockWebScraper:
    """Mock web scraper for URL ingestion testing."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
        self.mock_content = {
            "https://example.com": {
                "title": "Example Article",
                "content": "This is example web content for testing purposes.",
                "author": "Test Author",
                "published_date": "2023-01-15"
            },
            "https://news.example.com": {
                "title": "Breaking News",
                "content": "Important news content for testing news ingestion.",
                "author": "News Reporter",
                "published_date": "2023-01-20"
            }
        }
    
    async def extract_content(self, url: str) -> str:
        """Mock content extraction from URL."""
        if self.simulate_errors and random.random() < 0.2:
            raise Exception(f"Failed to fetch content from {url} (simulated)")
        
        # Simulate network delay
        await asyncio.sleep(random.uniform(0.5, 2.0))
        
        # Return mock content or generate generic content
        if url in self.mock_content:
            return self.mock_content[url]["content"]
        else:
            return f"Mock web content extracted from {url}. This is generated content for testing purposes."
    
    async def extract_metadata(self, url: str) -> Dict[str, Any]:
        """Mock metadata extraction from URL."""
        if url in self.mock_content:
            return {k: v for k, v in self.mock_content[url].items() if k != "content"}
        else:
            return {
                "title": f"Mock Title from {url}",
                "author": "Unknown",
                "published_date": datetime.now().isoformat()
            }


class MockYouTubeTranscriber:
    """Mock YouTube transcription service."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
    
    async def get_transcript(self, video_id: str, language: str = "en") -> str:
        """Mock transcript extraction."""
        if self.simulate_errors and random.random() < 0.2:
            raise Exception(f"Failed to get transcript for {video_id} (simulated)")
        
        # Simulate processing delay
        await asyncio.sleep(random.uniform(1.0, 3.0))
        
        return f"""
        Welcome to this educational video about {video_id.replace('_', ' ')}.
        
        In this video, we'll explore key concepts and provide detailed explanations.
        
        The main topics covered include:
        - Introduction to the subject
        - Key principles and methodologies
        - Practical applications and examples
        - Conclusion and next steps
        
        This is a mock transcript generated for testing purposes.
        """
    
    async def get_video_metadata(self, video_id: str) -> Dict[str, Any]:
        """Mock video metadata extraction."""
        return {
            "title": f"Educational Video: {video_id}",
            "author": "Test Channel",
            "duration": f"{random.randint(300, 3600)} seconds",
            "upload_date": datetime.now().isoformat(),
            "view_count": random.randint(1000, 1000000),
            "description": f"This is a mock description for video {video_id}"
        }


class MockFileProcessor:
    """Mock file processor for different document formats."""
    
    def __init__(self, simulate_errors: bool = False):
        self.simulate_errors = simulate_errors
    
    async def process_pdf(self, file_path: str) -> Dict[str, Any]:
        """Mock PDF processing."""
        if self.simulate_errors and random.random() < 0.15:
            raise Exception(f"PDF processing failed for {file_path} (simulated)")
        
        return {
            "content": "This is mock text extracted from a PDF document. "
                      "The content includes multiple paragraphs and formatting.",
            "metadata": {
                "pages": random.randint(1, 50),
                "author": "Document Author",
                "creation_date": "2023-01-01",
                "title": "Mock PDF Document"
            }
        }
    
    async def process_epub(self, file_path: str) -> Dict[str, Any]:
        """Mock EPUB processing."""
        if self.simulate_errors and random.random() < 0.15:
            raise Exception(f"EPUB processing failed for {file_path} (simulated)")
        
        return {
            "content": "This is mock text extracted from an EPUB book. "
                      "It contains chapters and structured content.",
            "metadata": {
                "title": "Mock EPUB Book",
                "author": "Book Author",
                "publisher": "Test Publisher",
                "isbn": "978-0000000000",
                "chapter_count": random.randint(5, 20)
            }
        }
    
    async def process_docx(self, file_path: str) -> Dict[str, Any]:
        """Mock DOCX processing."""
        if self.simulate_errors and random.random() < 0.15:
            raise Exception(f"DOCX processing failed for {file_path} (simulated)")
        
        return {
            "content": "This is mock text extracted from a Word document. "
                      "It includes formatted text and structure.",
            "metadata": {
                "title": "Mock Word Document",
                "author": "Document Creator",
                "created": datetime.now().isoformat(),
                "word_count": random.randint(500, 5000)
            }
        }


# Utility functions for creating mock services
def create_mock_anthropic_client(failure_rate: float = 0.0, delays: bool = False) -> MockAnthropicClient:
    """Create mock Anthropic client with specified failure rate."""
    return MockAnthropicClient(simulate_delays=delays, failure_rate=failure_rate)


def create_mock_database_session(errors: bool = False) -> MockDatabaseSession:
    """Create mock database session."""
    return MockDatabaseSession(simulate_errors=errors)


def create_mock_neo4j_driver(errors: bool = False) -> MockNeo4jDriver:
    """Create mock Neo4j driver."""
    return MockNeo4jDriver(simulate_errors=errors)


def create_mock_qdrant_client(errors: bool = False) -> MockQdrantClient:
    """Create mock Qdrant client."""
    return MockQdrantClient(simulate_errors=errors)


def create_mock_redis_client(errors: bool = False) -> MockRedisClient:
    """Create mock Redis client."""
    return MockRedisClient(simulate_errors=errors)


def create_full_mock_environment(error_rate: float = 0.0) -> Dict[str, Any]:
    """Create complete mock environment for testing."""
    has_errors = error_rate > 0.0
    
    return {
        "anthropic_client": create_mock_anthropic_client(failure_rate=error_rate),
        "database_session": create_mock_database_session(errors=has_errors),
        "neo4j_driver": create_mock_neo4j_driver(errors=has_errors),
        "qdrant_client": create_mock_qdrant_client(errors=has_errors),
        "redis_client": create_mock_redis_client(errors=has_errors),
        "web_scraper": MockWebScraper(simulate_errors=has_errors),
        "youtube_transcriber": MockYouTubeTranscriber(simulate_errors=has_errors),
        "file_processor": MockFileProcessor(simulate_errors=has_errors)
    }


# Context managers for easy testing
class MockServiceContext:
    """Context manager for mock services."""
    
    def __init__(self, services: Dict[str, Any]):
        self.services = services
        self.patches = []
    
    def __enter__(self):
        """Enter context and apply patches."""
        # Apply patches for each service
        # Note: This would need to be customized based on actual service imports
        return self.services
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        """Exit context and clean up patches."""
        for patch in self.patches:
            patch.stop()


def mock_services(error_rate: float = 0.0):
    """Decorator for applying mock services to test functions."""
    def decorator(func):
        def wrapper(*args, **kwargs):
            mock_env = create_full_mock_environment(error_rate)
            # Apply mock environment to function
            # This would need integration with the actual service injection system
            return func(*args, mock_env=mock_env, **kwargs)
        return wrapper
    return decorator


if __name__ == "__main__":
    # Example usage
    import asyncio
    
    async def test_mock_services():
        """Test mock services functionality."""
        # Test Anthropic client
        client = create_mock_anthropic_client()
        response = await client.messages.create(
            model="claude-3-sonnet-20240229",
            messages=[{"role": "user", "content": "Analyze this content for concepts."}]
        )
        print("Anthropic response:", response.content[0].text[:100])
        
        # Test database session
        async with create_mock_database_session() as session:
            result = await session.execute("SELECT * FROM documents")
            print("Database result count:", result.rowcount)
        
        # Test Qdrant client
        qdrant = create_mock_qdrant_client()
        search_results = await qdrant.search("test_collection", [0.1, 0.2, 0.3], limit=3)
        print("Search results:", len(search_results))
        
        print("Mock services test completed successfully!")
    
    asyncio.run(test_mock_services())