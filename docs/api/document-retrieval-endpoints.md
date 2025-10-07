# Document Retrieval API Endpoints

## Overview
This document describes the API endpoints for retrieving document content, neural pathways, and knowledge graph relationships.

## Base URL
```
http://localhost:8080/api/ui/documents
```

---

## 1. Get Document Content

### Endpoint
```
GET /api/ui/documents/:id/content
```

### Description
Retrieves document content with optional format conversion and metadata. Supports EPUB, TXT, MD, and PDF formats with proper metadata extraction.

### Parameters

#### Path Parameters
- `id` (UUID, required) - Document ID

#### Query Parameters
- `format` (string, optional) - Output format
  - `raw` (default) - Original content
  - `markdown` - Convert to markdown with heading detection
  - `html` - Convert to HTML with proper escaping
  - `text` - Plain text with HTML tags stripped
  - `json` - JSON structure with content statistics
- `include_overlays` (boolean, optional) - Include neural overlays (default: false)
- `include_metadata` (boolean, optional) - Include document metadata (default: true)

### Response Format
```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "title": "Document Title",
    "content_type": "text/plain",
    "format": "raw",
    "content": "Document content here...",
    "metadata": {
      "author": "Author Name",
      "created_at": "2025-09-30T10:00:00Z",
      "updated_at": "2025-09-30T12:00:00Z",
      "file_size": 12345,
      "status": "uploaded",
      "processing_status": "completed"
    },
    "statistics": {
      "characters": 12345,
      "words": 2000,
      "lines": 150,
      "reading_time_minutes": 10
    },
    "progress": {
      "overall": 100,
      "status": "completed",
      "tasks_completed": 5,
      "tasks_total": 5
    }
  },
  "message": "Document content retrieved successfully"
}
```

### Example Requests

#### Get raw content
```bash
curl http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content
```

#### Get markdown formatted content with metadata
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content?format=markdown&include_metadata=true"
```

#### Get HTML formatted content without metadata
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content?format=html&include_metadata=false"
```

---

## 2. Get Neural Pathways

### Endpoint
```
GET /api/ui/documents/:id/pathways
```

### Description
Retrieves neural pathways for a document with strength, decay rates, and optional activation history. Shows how concepts in the document are connected through neural pathways that strengthen with use and decay over time.

### Parameters

#### Path Parameters
- `id` (UUID, required) - Document ID

#### Query Parameters
- `min_strength` (float, optional) - Minimum pathway strength (0-1, default: 0.1)
- `pathway_type` (string, optional) - Filter by pathway type
  - `semantic` - Semantic relationships
  - `temporal` - Time-based connections
  - `usage` - Usage-based pathways
  - `confidence` - Confidence-based connections
- `include_history` (boolean, optional) - Include activation history (default: false)
- `limit` (integer, optional) - Maximum pathways to return (1-1000, default: 100)

### Response Format
```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "pathways": [
      {
        "id": "pathway-uuid",
        "type": "semantic",
        "from_entity": {
          "id": "entity-uuid-1",
          "name": "Neural Networks",
          "type": "concept"
        },
        "to_entity": {
          "id": "entity-uuid-2",
          "name": "Machine Learning",
          "type": "concept"
        },
        "strength": {
          "original": 0.85,
          "current": 0.72,
          "decay_rate": 0.01
        },
        "activation": {
          "last_activated": "2025-09-30T10:00:00Z",
          "count": 15,
          "days_since": 2.5
        },
        "metadata": {
          "context": "frequently co-occur",
          "source": "text_analysis"
        },
        "created_at": "2025-09-25T10:00:00Z",
        "activation_history": [
          {
            "activated_at": "2025-09-30T10:00:00Z",
            "source": "user_interaction",
            "strength_change": 0.05
          }
        ]
      }
    ],
    "summary": {
      "total_pathways": 42,
      "avg_strength": "0.6523",
      "active_pathways": 28,
      "decaying_pathways": 14,
      "pathway_types": ["semantic", "temporal", "usage"]
    }
  },
  "message": "Neural pathways retrieved successfully"
}
```

### Example Requests

#### Get all pathways with default strength
```bash
curl http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/pathways
```

#### Get strong semantic pathways only
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/pathways?pathway_type=semantic&min_strength=0.7"
```

#### Get pathways with activation history
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/pathways?include_history=true&limit=50"
```

---

## 3. Get Knowledge Graph Relationships

### Endpoint
```
GET /api/ui/documents/:id/relationships
```

### Description
Retrieves entities and their relationships extracted from the document. Shows the knowledge graph structure including entities (concepts, people, places) and how they relate to each other.

### Parameters

#### Path Parameters
- `id` (UUID, required) - Document ID

#### Query Parameters
- `min_confidence` (float, optional) - Minimum entity/relationship confidence (0-1, default: 0.3)
- `relationship_types` (string, optional) - Comma-separated relationship types to include
  - Examples: `relates_to`, `part_of`, `causes`, `contradicts`, `supports`
- `entity_types` (string, optional) - Comma-separated entity types to include
  - Examples: `person`, `concept`, `organization`, `location`, `event`
- `include_properties` (boolean, optional) - Include entity/relationship properties (default: true)
- `limit` (integer, optional) - Maximum relationships to return (1-1000, default: 200)

### Response Format
```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "document_title": "Document Title",
    "entities": [
      {
        "id": "entity-uuid",
        "name": "Neural Networks",
        "type": "concept",
        "confidence": 0.92,
        "properties": {
          "category": "artificial_intelligence",
          "domain": "computer_science"
        },
        "created_at": "2025-09-25T10:00:00Z",
        "updated_at": "2025-09-30T10:00:00Z"
      }
    ],
    "relationships": [
      {
        "id": "relationship-uuid",
        "type": "relates_to",
        "from": {
          "id": "entity-uuid-1",
          "name": "Neural Networks",
          "type": "concept",
          "confidence": 0.92
        },
        "to": {
          "id": "entity-uuid-2",
          "name": "Deep Learning",
          "type": "concept",
          "confidence": 0.88
        },
        "weight": 0.85,
        "properties": {
          "context": "subset_relationship",
          "bidirectional": true
        },
        "created_at": "2025-09-25T10:00:00Z"
      }
    ],
    "summary": {
      "total_entities": 25,
      "total_relationships": 42,
      "entity_types": [
        { "type": "concept", "count": 15 },
        { "type": "person", "count": 8 },
        { "type": "organization", "count": 2 }
      ],
      "relationship_types": [
        { "type": "relates_to", "count": 20 },
        { "type": "part_of", "count": 12 },
        { "type": "causes", "count": 10 }
      ],
      "avg_confidence": "0.8234",
      "avg_relationship_weight": "0.7521"
    }
  },
  "message": "Knowledge graph relationships retrieved successfully"
}
```

### Example Requests

#### Get all relationships
```bash
curl http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/relationships
```

#### Get high-confidence concept relationships
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/relationships?entity_types=concept&min_confidence=0.8"
```

#### Get specific relationship types without properties
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/relationships?relationship_types=causes,contradicts,supports&include_properties=false"
```

#### Get limited relationships for visualization
```bash
curl "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/relationships?limit=50&min_confidence=0.7"
```

---

## Error Responses

All endpoints return consistent error responses:

### Document Not Found (404)
```json
{
  "success": false,
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "Document not found"
  }
}
```

### Invalid Parameters (400)
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "min_confidence",
        "message": "Min confidence must be between 0 and 1"
      }
    ]
  }
}
```

### Server Error (500)
```json
{
  "success": false,
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "An internal server error occurred"
  }
}
```

---

## Integration Notes

### Database Schema Requirements

These endpoints expect the following database schema:

#### Neural Pathways
```sql
CREATE TABLE neural.pathways (
  id UUID PRIMARY KEY,
  pathway_type VARCHAR(50),
  from_entity_id UUID REFERENCES knowledge.entities(id),
  to_entity_id UUID REFERENCES knowledge.entities(id),
  strength FLOAT,
  decay_rate FLOAT,
  last_activation TIMESTAMP,
  activation_count INTEGER,
  properties JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE neural.pathway_activations (
  id UUID PRIMARY KEY,
  pathway_id UUID REFERENCES neural.pathways(id),
  activated_at TIMESTAMP,
  activation_source VARCHAR(100),
  strength_before FLOAT,
  strength_after FLOAT
);
```

#### Knowledge Graph
```sql
CREATE TABLE knowledge.entities (
  id UUID PRIMARY KEY,
  document_id UUID REFERENCES documents.documents(id),
  name VARCHAR(500),
  type VARCHAR(100),
  confidence FLOAT,
  properties JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE knowledge.relationships (
  id UUID PRIMARY KEY,
  from_entity_id UUID REFERENCES knowledge.entities(id),
  to_entity_id UUID REFERENCES knowledge.entities(id),
  relationship_type VARCHAR(100),
  weight FLOAT,
  properties JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Performance Considerations

1. **Indexing**: Ensure proper indexes on:
   - `neural.pathways(from_entity_id, to_entity_id, strength)`
   - `knowledge.entities(document_id, confidence)`
   - `knowledge.relationships(from_entity_id, to_entity_id, weight)`

2. **Caching**: Consider caching frequently accessed pathways and relationships

3. **Pagination**: Use the `limit` parameter appropriately to avoid large result sets

4. **Query Optimization**: The pathway strength calculation includes exponential decay computation - consider pre-computing for very active documents

### Frontend Integration

Example TypeScript/JavaScript usage:

```typescript
// Get document content
const content = await fetch(`/api/ui/documents/${docId}/content?format=markdown`)
  .then(res => res.json());

// Get neural pathways for visualization
const pathways = await fetch(`/api/ui/documents/${docId}/pathways?min_strength=0.5&limit=100`)
  .then(res => res.json());

// Get knowledge graph for document
const knowledge = await fetch(`/api/ui/documents/${docId}/relationships?min_confidence=0.7`)
  .then(res => res.json());

// Use in visualization
if (knowledge.data.entities.length > 0) {
  renderKnowledgeGraph(knowledge.data.entities, knowledge.data.relationships);
}

if (pathways.data.pathways.length > 0) {
  renderNeuralPathways(pathways.data.pathways);
}
```

---

## Testing

### cURL Test Script
```bash
#!/bin/bash
DOC_ID="123e4567-e89b-12d3-a456-426614174000"
BASE_URL="http://localhost:8080/api/ui/documents"

# Test content endpoint
echo "Testing content endpoint..."
curl -s "${BASE_URL}/${DOC_ID}/content?format=markdown" | jq .

# Test pathways endpoint
echo "Testing pathways endpoint..."
curl -s "${BASE_URL}/${DOC_ID}/pathways?min_strength=0.5" | jq .

# Test relationships endpoint
echo "Testing relationships endpoint..."
curl -s "${BASE_URL}/${DOC_ID}/relationships?min_confidence=0.7" | jq .
```

### Integration Test
See `tests/integration/api/document-retrieval.test.js` for comprehensive integration tests.
