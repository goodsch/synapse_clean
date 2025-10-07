# Synapse Neural Processing - Complete API Reference

## Table of Contents
1. [Document Processing API](#document-processing-api)
2. [Knowledge Graph API](#knowledge-graph-api)
3. [Neural Pathway API](#neural-pathway-api)
4. [Cognee Integration API](#cognee-integration-api)
5. [WebSocket Events](#websocket-events)
6. [Error Codes](#error-codes)

---

## Document Processing API

### Upload Document
```http
POST /api/cortex/documents/upload
Content-Type: multipart/form-data

file: <binary>
title: string (optional)
metadata: JSON object (optional)
```

**Response**:
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "job_id": "660e8400-e29b-41d4-a716-446655440001",
  "estimated_time": 8
}
```

**Supported Formats**: PDF, EPUB, TXT, MD, HTML

**Limits**:
- Max file size: 50MB
- Max processing time: 5 minutes
- Rate limit: 10 uploads/minute

---

### Get Document
```http
GET /api/cortex/documents/{document_id}
```

**Response**:
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Introduction to AI",
  "source_type": "pdf",
  "chunk_count": 45,
  "quality_score": 0.78,
  "quality_level": "GOOD",
  "processed": true,
  "word_count": 5234,
  "language": "en",
  "created_at": "2025-01-15T10:00:00Z",
  "updated_at": "2025-01-15T10:00:08Z",
  "metadata": {
    "author": "John Doe",
    "filename": "ai_intro.pdf",
    "file_size": 1048576
  }
}
```

---

### Get Processing Status
```http
GET /api/cortex/documents/{document_id}/status
```

**Response**:
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "processing",
  "progress": 0.65,
  "current_stage": "relationship_discovery",
  "stages_completed": [
    "content_type_detection",
    "language_detection",
    "semantic_chunking",
    "named_entity_recognition",
    "concept_extraction",
    "taxonomy_classification"
  ],
  "stages_remaining": [
    "sentiment_analysis",
    "topic_modeling",
    "quality_assessment"
  ],
  "estimated_completion": "2025-01-15T10:00:15Z"
}
```

---

### List Documents
```http
GET /api/cortex/documents?offset=0&limit=20&processed=true&source_type=pdf
```

**Query Parameters**:
- `offset` (int): Pagination offset (default: 0)
- `limit` (int): Results per page (default: 20, max: 100)
- `processed` (bool): Filter by processing status
- `source_type` (string): Filter by source type
- `created_after` (ISO 8601): Filter by creation date
- `search_text` (string): Full-text search

**Response**:
```json
{
  "documents": [ /* array of document objects */ ],
  "total": 142,
  "offset": 0,
  "limit": 20,
  "has_more": true
}
```

---

### Get Document Chunks
```http
GET /api/cortex/documents/{document_id}/chunks?offset=0&limit=10
```

**Response**:
```json
{
  "chunks": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440002",
      "document_id": "550e8400-e29b-41d4-a716-446655440000",
      "content": "Machine learning is a subset of artificial intelligence...",
      "chunk_index": 0,
      "token_count": 128,
      "start_char": 0,
      "end_char": 512,
      "semantic_score": 0.85,
      "coherence_score": 0.89,
      "embedding_id": "emb_12345",
      "created_at": "2025-01-15T10:00:02Z"
    }
  ],
  "total": 45,
  "offset": 0,
  "limit": 10
}
```

---

## Knowledge Graph API

### Get Concepts
```http
GET /api/cortex/knowledge/concepts?document_id={uuid}&min_confidence=0.7&limit=20
```

**Query Parameters**:
- `document_id` (UUID): Filter by document
- `min_confidence` (float): Minimum confidence (0-1)
- `concept_type` (string): Filter by type (PERSON, ORGANIZATION, TECHNOLOGY, etc.)
- `limit` (int): Max results (default: 20)

**Response**:
```json
{
  "concepts": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440003",
      "label": "machine learning",
      "normalized_name": "machine learning",
      "concept_type": "TECHNOLOGY",
      "confidence": 0.92,
      "frequency": 15,
      "mention_count": 8,
      "created_at": "2025-01-15T10:00:03Z"
    }
  ],
  "total": 47
}
```

---

### Search Concepts
```http
GET /api/cortex/knowledge/concepts/search?query=neural&concept_types=TECHNOLOGY,CONCEPT&limit=20
```

**Response**:
```json
{
  "results": [
    {
      "id": "990e8400-e29b-41d4-a716-446655440004",
      "label": "neural networks",
      "concept_type": "TECHNOLOGY",
      "confidence": 0.88,
      "frequency": 12,
      "relevance_score": 0.95
    }
  ],
  "total": 23,
  "query": "neural"
}
```

---

### Get Related Concepts
```http
GET /api/cortex/knowledge/concepts/{concept_id}/related?max_depth=2&min_confidence=0.5
```

**Response**:
```json
{
  "concept": {
    "id": "880e8400-e29b-41d4-a716-446655440003",
    "label": "machine learning"
  },
  "related": [
    {
      "label": "deep learning",
      "concept_type": "TECHNOLOGY",
      "confidence": 0.90,
      "distance": 1,
      "relationship_types": ["PART_OF"],
      "strengths": [0.85]
    },
    {
      "label": "artificial intelligence",
      "concept_type": "TECHNOLOGY",
      "confidence": 0.95,
      "distance": 1,
      "relationship_types": ["INSTANCE_OF"],
      "strengths": [0.92]
    }
  ],
  "total": 34
}
```

---

### Get Relationships
```http
GET /api/cortex/knowledge/relationships?source_id={uuid}&relationship_type=CAUSES&min_strength=0.5
```

**11 Relationship Types**:
- `CONTAINS` - Hierarchical containment
- `MENTIONS` - Entity mentions
- `RELATED_TO` - General similarity
- `DERIVES_FROM` - Derivation/origin
- `CONTRADICTS` - Opposition
- `SUPPORTS` - Evidence/reinforcement
- `CAUSES` - Causal relationship
- `PRECEDES` - Temporal ordering
- `PART_OF` - Composition
- `INSTANCE_OF` - Type-instance
- `SIMILAR_TO` - Analogy

**Response**:
```json
{
  "relationships": [
    {
      "id": "aa0e8400-e29b-41d4-a716-446655440005",
      "source_id": "880e8400-e29b-41d4-a716-446655440003",
      "target_id": "990e8400-e29b-41d4-a716-446655440004",
      "relationship_type": "ENABLES",
      "strength": 0.85,
      "confidence": 0.92,
      "decay_rate": 0.01,
      "last_activated": "2025-01-15T14:30:00Z",
      "activation_count": 12,
      "metadata": {
        "evidence": "Mentioned in paragraphs 4, 7, and 12",
        "context": "AI applications discussion"
      },
      "created_at": "2025-01-15T10:00:04Z"
    }
  ],
  "total": 89
}
```

---

### Find Paths Between Concepts
```http
GET /api/cortex/knowledge/paths?start={concept_label}&end={concept_label}&max_depth=4
```

**Response**:
```json
{
  "paths": [
    {
      "nodes": [
        "climate change",
        "carbon emissions",
        "renewable energy"
      ],
      "relationships": [
        {"type": "CAUSES", "strength": 0.9},
        {"type": "SUPPORTS", "strength": 0.85}
      ],
      "length": 2,
      "total_strength": 0.875
    }
  ],
  "total": 5,
  "shortest_path_length": 2
}
```

---

### Get Graph Statistics
```http
GET /api/cortex/knowledge/statistics
```

**Response**:
```json
{
  "documents": 142,
  "chunks": 6390,
  "concepts": 3847,
  "relationships": 12459,
  "concept_types": {
    "TECHNOLOGY": 1234,
    "PERSON": 567,
    "ORGANIZATION": 432,
    "LOCATION": 289,
    "CONCEPT": 1325
  },
  "density": 0.0017,
  "avg_pathway_strength": 0.76,
  "last_updated": "2025-01-15T15:00:00Z"
}
```

---

## Neural Pathway API

### Get Content Pathways
```http
GET /api/pathways/{content_id}?min_strength=0.3&limit=50
```

**Response**:
```json
[
  {
    "id": "bb0e8400-e29b-41d4-a716-446655440006",
    "source_id": "880e8400-e29b-41d4-a716-446655440003",
    "target_id": "990e8400-e29b-41d4-a716-446655440004",
    "relationship_type": "RELATED_TO",
    "strength": 0.78,
    "confidence": 0.85,
    "decay_rate": 0.01,
    "last_activated": "2025-01-15T14:30:00Z",
    "activation_count": 8,
    "metadata": {}
  }
]
```

---

### Get Pathway Graph
```http
GET /api/pathways/{content_id}/graph?max_depth=2&min_strength=0.3
```

**Response**:
```json
{
  "nodes": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "type": "document",
      "label": "Introduction to AI",
      "strength": 0.85,
      "metadata": {"node_type": "document"}
    },
    {
      "id": "880e8400-e29b-41d4-a716-446655440003",
      "type": "concept",
      "label": "machine learning",
      "strength": 0.92,
      "metadata": {
        "concept_type": "TECHNOLOGY",
        "mention_count": 15,
        "level": 2
      }
    }
  ],
  "edges": [
    {
      "id": "edge-1",
      "source": "550e8400-e29b-41d4-a716-446655440000",
      "target": "880e8400-e29b-41d4-a716-446655440003",
      "type": "MENTIONS",
      "weight": 0.88,
      "decay": 0.12,
      "created_at": "2025-01-15T10:00:00Z"
    }
  ],
  "meta": {
    "total_nodes": 47,
    "total_edges": 89,
    "last_updated": "2025-01-15T14:30:00Z",
    "avg_strength": 0.76,
    "max_depth": 2
  }
}
```

---

### Get Pathway Details
```http
GET /api/pathways/{pathway_id}/details
```

**Response**:
```json
{
  "id": "bb0e8400-e29b-41d4-a716-446655440006",
  "source_id": "880e8400-e29b-41d4-a716-446655440003",
  "target_id": "990e8400-e29b-41d4-a716-446655440004",
  "relationship_type": "ENABLES",
  "strength": 0.78,
  "confidence": 0.85,
  "decay_rate": 0.01,
  "last_activated": "2025-01-15T14:30:00Z",
  "activation_count": 8,
  "metadata": {
    "evidence": "Co-mentioned in 8 chunks",
    "first_seen": "2025-01-15T10:00:04Z"
  }
}
```

---

### Get Pathway Strength History
```http
GET /api/pathways/{pathway_id}/strength?days=30
```

**Response**:
```json
{
  "pathway_id": "bb0e8400-e29b-41d4-a716-446655440006",
  "data_points": [
    {
      "timestamp": "2025-01-01T00:00:00Z",
      "strength": 0.90,
      "decay_applied": 0.009,
      "activation_event": false
    },
    {
      "timestamp": "2025-01-02T00:00:00Z",
      "strength": 0.891,
      "decay_applied": 0.00891,
      "activation_event": false
    },
    {
      "timestamp": "2025-01-08T00:00:00Z",
      "strength": 0.92,
      "decay_applied": 0.0,
      "activation_event": true
    }
  ],
  "current_strength": 0.78,
  "initial_strength": 0.90,
  "total_decay": 0.12
}
```

---

### Activate Pathway (Manual Reinforcement)
```http
POST /api/pathways/{pathway_id}/activate
Content-Type: application/json

{
  "strength_boost": 0.1,
  "reason": "User clicked related content"
}
```

**Response**:
```json
{
  "pathway_id": "bb0e8400-e29b-41d4-a716-446655440006",
  "previous_strength": 0.78,
  "new_strength": 0.82,
  "activated_at": "2025-01-15T15:00:00Z",
  "success": true,
  "message": "Pathway strengthened by 0.10"
}
```

---

### Batch Activate Pathways
```http
POST /api/pathways/batch/activate
Content-Type: application/json

{
  "pathway_ids": [
    "bb0e8400-e29b-41d4-a716-446655440006",
    "cc0e8400-e29b-41d4-a716-446655440007"
  ],
  "strength_boost": 0.1
}
```

**Response**:
```json
{
  "success": true,
  "updated_count": 2,
  "requested_count": 2,
  "strength_boost": 0.1
}
```

---

## Cognee Integration API

### Process with Cognee
```http
POST /api/cortex/cognee/process/{document_id}
```

**Response**:
```json
{
  "insights": [
    {
      "type": "ai_insight",
      "content": "This document primarily discusses neural networks and their applications...",
      "confidence": 0.89,
      "source": "cognee"
    }
  ],
  "concepts": [
    {
      "name": "neural networks",
      "type": "CONCEPT",
      "confidence": 0.88,
      "definition": "Computing systems inspired by biological neural networks"
    }
  ],
  "relationships": [
    {
      "source_concept": "neural networks",
      "target_concept": "deep learning",
      "relationship_type": "enables",
      "confidence": 0.85
    }
  ],
  "processing_metadata": {
    "cognee_version": "1.0.0",
    "processed_chunks": 45,
    "total_tokens": 5234
  }
}
```

---

### Synthesize Knowledge
```http
POST /api/cortex/cognee/synthesize
Content-Type: application/json

{
  "concepts": ["machine learning", "healthcare", "diagnosis"],
  "context": "medical applications"
}
```

**Response**:
```json
{
  "query": "How are machine learning, healthcare, and diagnosis related in medical applications?",
  "synthesis": [
    {
      "content": "Machine learning algorithms are increasingly used in healthcare for automated diagnosis...",
      "confidence": 0.89,
      "type": "knowledge_synthesis"
    }
  ],
  "connections": [
    {
      "source": "machine learning",
      "target": "diagnosis",
      "type": "enables",
      "evidence": "15 research papers"
    }
  ],
  "metadata": {
    "source": "cognee",
    "generated_at": "2025-01-15T15:00:00Z",
    "method": "neural_synthesis"
  }
}
```

---

### Generate Questions
```http
POST /api/cortex/cognee/questions/{document_id}
```

**Response**:
```json
{
  "questions": [
    {
      "question": "How do neural networks differ from traditional machine learning approaches?",
      "type": "analytical",
      "confidence": 0.85,
      "source": "cognee"
    },
    {
      "question": "What are the limitations of current deep learning methods?",
      "type": "critical_thinking",
      "confidence": 0.78,
      "source": "cognee"
    }
  ],
  "total": 8
}
```

---

## WebSocket Events

### Connect to Processing Stream
```javascript
const ws = new WebSocket('ws://localhost:8000/api/ws/processing/{document_id}');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log(`${update.stage}: ${update.progress}%`);
};
```

**Event Format**:
```json
{
  "type": "processing_update",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "stage": "semantic_chunking",
  "status": "processing",
  "progress": 0.35,
  "timestamp": "2025-01-15T10:00:03Z"
}
```

---

### Pathway Updates Stream
```javascript
const ws = new WebSocket('ws://localhost:8000/api/ws/pathways/{content_id}');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  if (update.type === 'pathway_activated') {
    console.log(`Pathway ${update.pathway_id} strength: ${update.new_strength}`);
  }
};
```

**Event Types**:
- `pathway_created` - New pathway formed
- `pathway_activated` - Pathway strengthened
- `pathway_decayed` - Pathway weakened
- `pathway_pruned` - Pathway removed (strength < threshold)
- `consolidation_complete` - Consolidation cycle finished

---

## Error Codes

### HTTP Status Codes
- `200 OK` - Success
- `201 Created` - Resource created
- `400 Bad Request` - Invalid input
- `404 Not Found` - Resource doesn't exist
- `413 Payload Too Large` - File too large (>50MB)
- `422 Unprocessable Entity` - Validation error
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error
- `503 Service Unavailable` - Service temporarily unavailable

### Application Error Codes
```json
{
  "error": {
    "code": "PROCESSING_FAILED",
    "message": "Document processing failed at stage: semantic_chunking",
    "details": {
      "stage": "semantic_chunking",
      "reason": "Embedding generation timeout",
      "document_id": "550e8400-e29b-41d4-a716-446655440000"
    },
    "timestamp": "2025-01-15T10:00:05Z"
  }
}
```

**Common Error Codes**:
- `INVALID_FILE_FORMAT` - Unsupported file type
- `FILE_TOO_LARGE` - Exceeds 50MB limit
- `PROCESSING_TIMEOUT` - Processing took >5 minutes
- `PROCESSING_FAILED` - Pipeline stage failed
- `RESOURCE_NOT_FOUND` - Document/concept/pathway not found
- `INVALID_PARAMETER` - Query parameter validation failed
- `NEO4J_CONNECTION_ERROR` - Graph database unavailable
- `QDRANT_ERROR` - Vector database error
- `COGNEE_TIMEOUT` - AI service timeout

---

## Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| Upload documents | 10 requests | 1 minute |
| Get document | 100 requests | 1 minute |
| Knowledge graph queries | 50 requests | 1 minute |
| Pathway activation | 100 requests | 1 minute |
| Cognee synthesis | 5 requests | 1 minute |
| WebSocket connections | 10 concurrent | per user |

**Rate Limit Headers**:
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1705329600
```

---

## Authentication (Future)

Currently, the API is unauthenticated for development. Production deployment will use:

```http
Authorization: Bearer <jwt_token>
```

Or API key:
```http
X-API-Key: <api_key>
```

---

## SDKs & Client Libraries

### Python Client
```python
from synapse_client import SynapseClient

client = SynapseClient(base_url="http://localhost:8000")

# Upload document
doc = await client.documents.upload("/path/to/file.pdf")

# Get pathways
pathways = await client.pathways.get_graph(doc.id, max_depth=2)

# Activate pathway
await client.pathways.activate(pathway_id, strength_boost=0.1)
```

### JavaScript Client
```javascript
import { SynapseClient } from '@synapse/client';

const client = new SynapseClient({ baseUrl: 'http://localhost:8000' });

// Upload document
const doc = await client.documents.upload(fileBlob);

// Stream processing updates
client.documents.streamProcessing(doc.id, (update) => {
  console.log(`Progress: ${update.progress}%`);
});

// Get pathway graph
const graph = await client.pathways.getGraph(doc.id, { maxDepth: 2 });
```

---

## cURL Examples

### Upload Document
```bash
curl -X POST http://localhost:8000/api/cortex/documents/upload \
  -F "file=@document.pdf" \
  -F "title=My Research Paper" \
  -F 'metadata={"author":"John Doe"}'
```

### Get Pathway Graph
```bash
curl "http://localhost:8000/api/pathways/550e8400-e29b-41d4-a716-446655440000/graph?max_depth=2&min_strength=0.3"
```

### Activate Pathway
```bash
curl -X POST http://localhost:8000/api/pathways/bb0e8400-e29b-41d4-a716-446655440006/activate \
  -H "Content-Type: application/json" \
  -d '{"strength_boost": 0.1, "reason": "User interaction"}'
```

### Synthesize Knowledge
```bash
curl -X POST http://localhost:8000/api/cortex/cognee/synthesize \
  -H "Content-Type: application/json" \
  -d '{
    "concepts": ["machine learning", "healthcare"],
    "context": "medical applications"
  }'
```

---

## Next Steps

- **Complete Guide**: See `TEXT_ANALYSIS_WORKFLOW.md`
- **Quick Start**: See `NEURAL_PROCESSING_QUICKSTART.md`
- **Integration**: See `docs/integration/`
- **Examples**: See `src/cortex/api/examples/`
