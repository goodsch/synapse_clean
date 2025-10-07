# Synapse Cortex API

Production-ready REST API for neural text processing and knowledge management.

## Quick Start

### 1. Ensure Databases are Running
```bash
docker ps | grep -E "postgres|neo4j|qdrant|redis"
```

### 2. Start API Server
```bash
# Development
cd /home/chris/dev/projects/claude/synapse
uvicorn src.api.main:app --reload --port 8000

# Production
uvicorn src.api.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### 3. Access Documentation
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- Health: http://localhost:8000/health

## Files Created

- `/src/api/main.py` - FastAPI application with lifespan management
- `/src/api/routes/ingestion.py` - Document ingestion endpoints
- `/src/api/routes/processing.py` - Job status and metrics
- `/src/api/routes/knowledge_new.py` - Knowledge graph operations
- `/src/api/models/ingestion.py` - Pydantic models

## Architecture

All routes now use real database services:
- **IngestionManager** for file/URL/text processing
- **KnowledgeGraphService** for Neo4j operations
- **Database utilities** for connection management

See `/docs/api-integration-summary.md` for complete details.
