# Document Content API Endpoint

## Overview

The Document Content endpoint provides access to document text content with multiple format options, metadata, and reading statistics. It supports EPUB, TXT, MD, PDF, and other document formats.

## Endpoint

```
GET /api/ui/documents/:id/content
```

## Parameters

### Path Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | UUID | Yes | Document ID |

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `format` | string | `raw` | Output format: `raw`, `markdown`, `html`, `text`, `json` |
| `include_metadata` | boolean | `true` | Include document metadata in response |
| `include_overlays` | boolean | `false` | Include neural overlays (entities, relationships) |

## Response Format

### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "title": "Document Title",
    "content_type": "text/plain",
    "format": "raw",
    "content": "Full document text content...",
    "metadata": {
      "author": "Author Name",
      "created_at": "2025-09-30T12:00:00Z",
      "updated_at": "2025-09-30T12:30:00Z",
      "file_size": 15420,
      "status": "uploaded",
      "processing_status": "completed",
      "custom_field": "custom_value"
    },
    "progress": {
      "overall": 100,
      "status": "completed",
      "tasks_completed": 5,
      "tasks_total": 5
    },
    "statistics": {
      "characters": 15420,
      "words": 2850,
      "lines": 420,
      "reading_time_minutes": 15
    },
    "overlays": []
  },
  "message": "Document content retrieved successfully",
  "meta": {
    "timestamp": "2025-09-30T12:30:00Z",
    "request_id": "req_123",
    "version": "1.0.0"
  }
}
```

### Error Responses

#### Document Not Found (404)

```json
{
  "success": false,
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "Document not found"
  },
  "meta": {
    "timestamp": "2025-09-30T12:30:00Z",
    "request_id": "req_124"
  }
}
```

#### Invalid Format (400)

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid format",
    "details": [
      {
        "field": "format",
        "message": "Invalid format",
        "value": "invalid_format"
      }
    ]
  }
}
```

#### File Read Error (500)

```json
{
  "success": false,
  "error": {
    "code": "FILE_READ_ERROR",
    "message": "Could not read document file"
  }
}
```

## Format Options

### Raw (`format=raw`)

Returns content exactly as stored in the database or file. No transformations applied.

**Use case**: Direct content access, original formatting preservation

### Text (`format=text`)

Strips all HTML tags and returns plain text. Useful for extracting pure text content.

**Use case**: Plain text extraction, search indexing

### HTML (`format=html`)

Converts content to HTML with proper escaping, paragraph breaks, and line breaks.

**Use case**: Web display, email formatting

### Markdown (`format=markdown`)

Converts content to Markdown format with automatic heading detection:
- Lines starting with "Chapter X" become `# Chapter X`
- All-caps section titles become `## SECTION TITLE`

**Use case**: Markdown editors, documentation systems

### JSON (`format=json`)

Returns structured JSON with content and statistics:

```json
{
  "text": "Full content...",
  "length": 15420,
  "lines": 420,
  "words": 2850
}
```

**Use case**: API integration, data analysis

## File Type Support

### Supported Formats

| Format | Content Type | Extraction Method |
|--------|--------------|-------------------|
| TXT | `text/plain` | Direct read |
| MD | `text/markdown` | Direct read |
| EPUB | `application/epub+zip` | HTML extraction from `.txt` cache |
| PDF | `application/pdf` | Requires processing |
| DOCX | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | Requires processing |

### EPUB Handling

EPUB files require special handling:

1. **If `.txt` extraction exists**: Returns extracted text
2. **If extraction pending**: Returns helpful message with file info
3. **Processing required**: User must process document to extract content

## Metadata Fields

When `include_metadata=true`, the following fields are included:

| Field | Type | Description |
|-------|------|-------------|
| `author` | string | Document author (from metadata or "Unknown") |
| `created_at` | timestamp | Document creation timestamp |
| `updated_at` | timestamp | Last update timestamp |
| `file_size` | integer | File size in bytes |
| `status` | string | Document status: `uploaded`, `processing`, `completed`, `failed` |
| `processing_status` | string | Processing status: `pending`, `running`, `completed`, `failed` |
| Custom fields | any | Additional metadata from upload |

## Progress Tracking

When document has processing tasks, includes progress information:

```json
{
  "progress": {
    "overall": 60,
    "status": "running",
    "tasks_completed": 3,
    "tasks_total": 5
  }
}
```

## Statistics

Reading statistics calculated from content:

- **characters**: Total character count
- **words**: Word count (whitespace-separated)
- **lines**: Line count (newline-separated)
- **reading_time_minutes**: Estimated reading time (200 words/min average)

## Usage Examples

### Basic Content Retrieval

```bash
curl -X GET "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content"
```

### HTML Format with Metadata

```bash
curl -X GET "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content?format=html&include_metadata=true"
```

### Markdown with Overlays

```bash
curl -X GET "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content?format=markdown&include_overlays=true"
```

### Complete Information

```bash
curl -X GET "http://localhost:8080/api/ui/documents/123e4567-e89b-12d3-a456-426614174000/content?format=html&include_metadata=true&include_overlays=true"
```

## Integration with NeuroGarden UI

### Reader Component Example

```javascript
async function loadDocumentContent(documentId) {
  const response = await fetch(
    `/api/ui/documents/${documentId}/content?format=html&include_metadata=true`
  );

  const { data } = await response.json();

  // Display content
  document.getElementById('reader-content').innerHTML = data.content;

  // Display metadata
  document.getElementById('title').textContent = data.title;
  document.getElementById('author').textContent = data.metadata.author;

  // Show progress
  if (data.progress) {
    document.getElementById('progress').textContent =
      `${data.progress.overall}% processed`;
  }

  // Display statistics
  document.getElementById('reading-time').textContent =
    `${data.statistics.reading_time_minutes} min read`;
}
```

### Vue.js Integration

```vue
<template>
  <div class="document-reader">
    <header>
      <h1>{{ document.title }}</h1>
      <p class="author">by {{ document.metadata?.author }}</p>
      <p class="stats">
        {{ document.statistics?.reading_time_minutes }} min read
        • {{ document.statistics?.words }} words
      </p>
    </header>

    <main v-html="document.content"></main>

    <footer v-if="document.progress">
      <progress-bar
        :value="document.progress.overall"
        :status="document.progress.status"
      />
    </footer>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const document = ref(null);

onMounted(async () => {
  const response = await fetch(
    `/api/ui/documents/${route.params.id}/content?format=html&include_metadata=true`
  );
  const { data } = await response.json();
  document.value = data;
});
</script>
```

## Performance Considerations

### Response Size

- **Small documents** (< 100KB): Instant response
- **Medium documents** (100KB - 1MB): < 100ms response
- **Large documents** (> 1MB): Consider pagination or streaming

### Caching

The endpoint includes cache headers:
- Content is cached for 5 minutes
- ETag support for conditional requests
- 304 Not Modified responses for unchanged content

### Rate Limiting

- **Standard tier**: 1000 requests per 15 minutes
- **Rate limit headers** included in response:
  - `X-RateLimit-Limit`
  - `X-RateLimit-Remaining`
  - `X-RateLimit-Reset`

## Testing

Use the provided test script:

```bash
# Test all endpoints with a specific document
./tests/api/test-document-content-endpoint.sh <document-id>

# Auto-create test document and run all tests
./tests/api/test-document-content-endpoint.sh
```

## Related Endpoints

- `GET /api/ui/documents` - List all documents
- `GET /api/ui/documents/:id` - Get document metadata
- `POST /api/ui/documents` - Create new document
- `POST /api/ui/documents/upload` - Upload document file
- `POST /api/ui/documents/:id/process` - Trigger document processing

## Security

- **Authentication**: Required for production (API key or JWT)
- **Authorization**: User must have read access to document
- **Input validation**: All parameters validated before processing
- **Path traversal protection**: File paths sanitized
- **XSS prevention**: HTML output properly escaped