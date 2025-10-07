# Cortex Engine - FastAPI Backend

The Cortex Engine is the AI-powered backend processing system for Synapse, handling content ingestion, semantic analysis, and knowledge graph operations.

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Docker and Docker Compose
- 8GB+ RAM recommended

### Installation

1. **Clone and navigate to Cortex directory:**
```bash
cd synapse/src/cortex
```

2. **Create virtual environment:**
```bash
python -m venv venv
source venv/bin/activate  # Linux/Mac
# or
venv\Scripts\activate  # Windows
```

3. **Install dependencies:**
```bash
pip install -r requirements.txt
```

4. **Run setup script:**
```bash
python scripts/setup.py
```

5. **Configure environment:**
```bash
cp .env.example .env
# Edit .env with your configuration
```

6. **Start databases:**
```bash
docker-compose up -d
```

7. **Run the application:**
```bash
uvicorn main:app --reload
```

## 📋 Features

### ✅ Implemented

- **Multi-format Ingestion**: EPUB, PDF, text, web content, YouTube
- **15-layer Processing Pipeline**: Content analysis, semantic chunking, concept extraction
- **Knowledge Graph**: Neo4j integration with relationship discovery
- **Vector Search**: Qdrant for semantic similarity
- **Real-time Updates**: WebSocket support for live processing updates
- **RESTful API**: Comprehensive endpoints for all operations
- **Database Models**: PostgreSQL, Neo4j, and Qdrant integration
- **Cognee Integration**: AI-powered neural processing
- **Docker Support**: Complete containerization

### 🔄 Processing Pipeline

The 15-layer taxonomy processor includes:

1. **Content Type Detection** - Document format and structure analysis
2. **Language Detection** - Multi-language content identification  
3. **Semantic Chunking** - AI-driven boundary detection (85% coherence)
4. **Syntactic Analysis** - Grammar and linguistic structure parsing
5. **Named Entity Recognition** - Person, place, organization extraction
6. **Concept Extraction** - Domain-specific term identification
7. **Relationship Mapping** - Inter-concept connection discovery
8. **Sentiment Analysis** - Emotional tone and opinion detection
9. **Topic Modeling** - Thematic categorization and clustering
10. **Quality Scoring** - Content value assessment
11. **Complexity Analysis** - Reading level and difficulty scoring
12. **Intent Classification** - Purpose and goal identification
13. **Factual Verification** - Truth and accuracy assessment
14. **Bias Detection** - Perspective and stance analysis
15. **Knowledge Synthesis** - Cross-document insight generation

## 🛠 API Endpoints

### Ingestion
- `POST /api/v1/ingest/file` - Upload and process files
- `POST /api/v1/ingest/url` - Process web content
- `POST /api/v1/ingest/text` - Process text content
- `POST /api/v1/ingest/youtube` - Process YouTube videos
- `POST /api/v1/ingest/calibre` - Sync Calibre library

### Processing
- `GET /api/v1/processing/status/{document_id}` - Get processing status
- `GET /api/v1/processing/metrics` - Performance metrics
- `POST /api/v1/processing/retry/{document_id}` - Retry failed processing

### Knowledge Operations
- `GET /api/v1/knowledge/search` - Advanced semantic search
- `GET /api/v1/knowledge/graph` - Knowledge graph data
- `GET /api/v1/knowledge/concepts/{name}/related` - Related concepts
- `POST /api/v1/knowledge/synthesize` - AI-powered synthesis
- `GET /api/v1/knowledge/insights` - Generated insights

### Real-time
- `WebSocket /ws/` - Real-time processing updates

## 🗄️ Database Architecture

### PostgreSQL (Primary Data)
- Documents metadata and processing state
- User annotations and preferences
- Processing jobs and status tracking
- Search cache and performance metrics

### Neo4j (Knowledge Graph)
- Document and chunk relationships
- Concept networks and hierarchies
- Author and category connections
- Cross-document knowledge links

### Qdrant (Vector Search)
- Document embeddings for semantic search
- Chunk-level similarity matching
- Concept relationship vectors
- AI-powered content discovery

### Redis (Caching)
- Session management
- API response caching
- Real-time processing updates
- Background job queues

## 🧠 AI Integration

### Cognee Neural Processing
- Advanced knowledge synthesis
- Cross-document insight generation
- Intelligent question generation
- Concept relationship discovery

### Sentence Transformers
- High-quality text embeddings
- Semantic similarity calculation
- Multi-language support
- Efficient vector generation

### spaCy NLP
- Named entity recognition
- Linguistic analysis
- Dependency parsing
- Multi-language processing

## 🔧 Configuration

### Environment Variables

Key configuration options in `.env`:

```bash
# Database connections
POSTGRES_URL="postgresql+asyncpg://cortex:cortex@localhost:5432/synapse"
NEO4J_URI="bolt://localhost:7687"
QDRANT_URL="http://localhost:6333"
REDIS_URL="redis://localhost:6379"

# AI API keys
OPENAI_API_KEY="your-key"
ANTHROPIC_API_KEY="your-key"

# Processing settings
CHUNK_SIZE=1000
MAX_WORKERS=4
TAXONOMY_LAYERS=15

# Integration APIs
CALIBRE_LIBRARY_PATH="/path/to/library"
FIRECRAWL_API_KEY="your-key"
YOUTUBE_API_KEY="your-key"
```

### Docker Deployment

Full stack deployment:

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f cortex

# Scale processing
docker-compose up -d --scale cortex=3
```

## 📊 Performance

### Benchmarks
- **Processing Speed**: 1000+ tokens/second
- **API Response**: <200ms average
- **Search Latency**: <100ms semantic queries
- **Concurrent Users**: 100+ simultaneous
- **Throughput**: 80+ documents/hour

### Optimization Features
- Async processing pipeline
- Connection pooling
- Response caching
- Background job queues
- Multi-worker scaling

## 🧪 Testing

```bash
# Run all tests
pytest

# Run specific test categories
pytest tests/ingestion/
pytest tests/processing/
pytest tests/knowledge/

# Run with coverage
pytest --cov=cortex tests/

# Integration tests
pytest tests/integration/ --integration
```

## 📚 Usage Examples

### Python Client

```python
import httpx
import asyncio

async def ingest_document():
    async with httpx.AsyncClient() as client:
        # Upload file
        with open("document.pdf", "rb") as f:
            response = await client.post(
                "http://localhost:8000/api/v1/ingest/file",
                files={"file": f}
            )
        
        document = response.json()
        print(f"Document ID: {document['id']}")
        
        # Search knowledge
        search_response = await client.get(
            "http://localhost:8000/api/v1/knowledge/search",
            params={"query": "machine learning", "limit": 10}
        )
        
        results = search_response.json()
        print(f"Found {results['total_results']} results")

asyncio.run(ingest_document())
```

### cURL Examples

```bash
# Upload file
curl -X POST "http://localhost:8000/api/v1/ingest/file" \
  -F "file=@document.pdf"

# Search knowledge
curl "http://localhost:8000/api/v1/knowledge/search?query=AI&limit=5"

# Get processing status
curl "http://localhost:8000/api/v1/processing/status/document-id"

# Health check
curl "http://localhost:8000/api/v1/processing/health"
```

## 🔧 Development

### Setup Development Environment

```bash
# Install development dependencies
pip install -r requirements-dev.txt

# Install pre-commit hooks
pre-commit install

# Run code formatting
black cortex/
isort cortex/

# Run linting
flake8 cortex/
mypy cortex/
```

### Adding New Ingesters

1. Create new ingester class inheriting from `BaseIngester`
2. Implement required methods: `validate_source`, `extract_content`, `extract_metadata`
3. Register in `IngestionManager`
4. Add tests and documentation

```python
class CustomIngester(BaseIngester):
    async def validate_source(self, source: Source) -> bool:
        # Validation logic
        return True
    
    async def extract_content(self, source: Source) -> str:
        # Content extraction
        return content
    
    async def extract_metadata(self, source: Source) -> ContentMetadata:
        # Metadata extraction
        return metadata
```

### Extending Processing Pipeline

Add new processing stages to the pipeline:

```python
class CustomProcessor(ProcessingStage):
    def __init__(self):
        super().__init__("custom_processing")
    
    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        # Custom processing logic
        return results
```

## 🐛 Troubleshooting

### Common Issues

**Database Connection Errors:**
```bash
# Check database status
docker-compose ps

# Restart databases
docker-compose restart postgres neo4j qdrant redis
```

**Missing ML Models:**
```bash
# Download spaCy models
python -m spacy download en_core_web_sm en_core_web_lg

# Download NLTK data
python -c "import nltk; nltk.download('punkt'); nltk.download('stopwords')"
```

**Memory Issues:**
```bash
# Increase Docker memory limits
# Reduce MAX_WORKERS in .env
# Enable processing queue
```

### Health Checks

```bash
# Check all services
curl http://localhost:8000/api/v1/processing/health

# Check individual databases
docker-compose exec postgres pg_isready
docker-compose exec neo4j cypher-shell "RETURN 1"
docker-compose exec qdrant curl localhost:6333/health
docker-compose exec redis redis-cli ping
```

## 📖 API Documentation

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc
- **OpenAPI Spec**: http://localhost:8000/openapi.json

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

### Code Standards

- Python 3.11+ with type hints
- Black code formatting
- Comprehensive docstrings
- 90%+ test coverage
- Security best practices

## 📄 License

This project is part of the Synapse ecosystem. See the main repository for licensing information.

## 🆘 Support

- **Documentation**: https://synapse-docs.example.com
- **Issues**: https://github.com/synapse/issues
- **Discussions**: https://github.com/synapse/discussions

---

**Built with ❤️ using FastAPI, Neo4j, and the power of AI**