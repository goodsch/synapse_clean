# PDF Ingestion API Reference

## Overview

The PDF Ingestion API provides endpoints for uploading, processing, and managing PDF documents in the Synapse neural processing system.

**Base URL**: `http://localhost:8000/api/v1/ingest`
**Authentication**: None (local deployment)
**Content-Type**: `multipart/form-data` for uploads, `application/json` for queries

---

## Endpoints

### Upload PDF Document

Upload a PDF file for text extraction and neural processing.

**Endpoint**: `POST /api/v1/ingest/file`

**Request**:
```http
POST /api/v1/ingest/file HTTP/1.1
Host: localhost:8000
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary

------WebKitFormBoundary
Content-Disposition: form-data; name="file"; filename="research-paper.pdf"
Content-Type: application/pdf

[Binary PDF content]
------WebKitFormBoundary
Content-Disposition: form-data; name="title"

My Research Paper
------WebKitFormBoundary--
```

**Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `file` | File | Yes | PDF file to upload (max 50MB) |
| `title` | String | No | Custom title (defaults to filename) |
| `metadata` | JSON | No | Additional metadata object |

**Example (cURL)**:
```bash
curl -X POST "http://localhost:8000/api/v1/ingest/file" \
  -H "accept: application/json" \
  -F "file=@research-paper.pdf" \
  -F "title=Neural Network Research"
```

**Example (JavaScript)**:
```javascript
const formData = new FormData()
formData.append('file', pdfFile)
formData.append('title', 'My Document')

const response = await fetch('http://localhost:8000/api/v1/ingest/file', {
  method: 'POST',
  body: formData
})

const result = await response.json()
console.log('Document ID:', result.document_id)
console.log('Job ID:', result.job_id)
```

**Example (Python)**:
```python
import requests

with open('research-paper.pdf', 'rb') as f:
    files = {'file': ('research-paper.pdf', f, 'application/pdf')}
    data = {'title': 'My Research Paper'}

    response = requests.post(
        'http://localhost:8000/api/v1/ingest/file',
        files=files,
        data=data
    )

result = response.json()
print(f"Document ID: {result['document_id']}")
print(f"Job ID: {result['job_id']}")
```

**Response** (200 OK):
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "job_id": "660e8400-e29b-41d4-a716-446655440001",
  "status": "pending",
  "message": "File 'research-paper.pdf' ingested successfully",
  "created_at": "2025-10-01T12:00:00Z",
  "metadata": {
    "filename": "research-paper.pdf",
    "file_size": 2458624,
    "page_count": 45,
    "source_type": "pdf"
  }
}
```

**Error Responses**:

| Status Code | Error | Description |
|-------------|-------|-------------|
| 400 | Invalid file type | File is not a PDF |
| 413 | File too large | File exceeds 50MB limit |
| 422 | Validation error | Missing required fields |
| 500 | Processing error | Server-side extraction failure |

**Example Error Response** (400):
```json
{
  "detail": "Invalid file type. Only PDF files are supported.",
  "error_code": "INVALID_FILE_TYPE",
  "supported_types": [".pdf"]
}
```

**Example Error Response** (413):
```json
{
  "detail": "File too large. Maximum size is 50MB.",
  "error_code": "FILE_TOO_LARGE",
  "file_size": 62914560,
  "max_size": 52428800
}
```

---

### Check Processing Status

Get the current status of a processing job.

**Endpoint**: `GET /api/v1/ingest/status/{job_id}`

**Parameters**:

| Parameter | Type | Location | Description |
|-----------|------|----------|-------------|
| `job_id` | UUID | Path | Job identifier from upload response |

**Example**:
```bash
curl "http://localhost:8000/api/v1/ingest/status/660e8400-e29b-41d4-a716-446655440001"
```

**Response** (200 OK):
```json
{
  "job_id": "660e8400-e29b-41d4-a716-446655440001",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "progress": 1.0,
  "stage": "neural_processing",
  "chunks_created": 45,
  "pathways_created": 12,
  "entities_extracted": 87,
  "relationships_created": 34,
  "error_message": null,
  "created_at": "2025-10-01T12:00:00Z",
  "updated_at": "2025-10-01T12:00:45Z",
  "completed_at": "2025-10-01T12:00:45Z"
}
```

**Status Values**:

| Status | Description |
|--------|-------------|
| `pending` | Job queued, not yet started |
| `extracting` | Extracting text from PDF |
| `chunking` | Splitting text into chunks |
| `processing` | Creating neural pathways |
| `completed` | Processing finished successfully |
| `failed` | Processing encountered an error |

**Progress Breakdown**:

| Progress | Stage | Description |
|----------|-------|-------------|
| 0.0 - 0.1 | Initialization | Job started |
| 0.1 - 0.3 | Extraction | Text extraction from PDF |
| 0.3 - 0.5 | Chunking | Text segmentation |
| 0.5 - 0.8 | Neural Processing | Pathway creation |
| 0.8 - 0.9 | Entity Extraction | Finding entities/concepts |
| 0.9 - 1.0 | Graph Updates | Knowledge graph integration |

**Example Error Response** (404):
```json
{
  "detail": "Job not found",
  "job_id": "invalid-job-id"
}
```

---

### Get Document Details

Retrieve details about an uploaded document.

**Endpoint**: `GET /api/v1/documents/{document_id}`

**Parameters**:

| Parameter | Type | Location | Description |
|-----------|------|----------|-------------|
| `document_id` | UUID | Path | Document identifier |

**Example**:
```bash
curl "http://localhost:8000/api/v1/documents/550e8400-e29b-41d4-a716-446655440000"
```

**Response** (200 OK):
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Neural Network Research",
  "source_type": "pdf",
  "filename": "research-paper.pdf",
  "file_size": 2458624,
  "created_at": "2025-10-01T12:00:00Z",
  "updated_at": "2025-10-01T12:00:45Z",
  "metadata": {
    "author": "Dr. Jane Smith",
    "page_count": 45,
    "creation_date": "2024-03-15",
    "producer": "LaTeX with hyperref",
    "subject": "Machine Learning",
    "keywords": "neural, AI, learning"
  },
  "processing_status": "completed",
  "chunks_count": 45,
  "pathways_count": 12,
  "entities_count": 87
}
```

---

### Get Document Content

Retrieve the extracted text content of a document.

**Endpoint**: `GET /api/v1/documents/{document_id}/content`

**Parameters**:

| Parameter | Type | Location | Description |
|-----------|------|----------|-------------|
| `document_id` | UUID | Path | Document identifier |
| `include_chunks` | Boolean | Query | Include chunk breakdown (default: false) |

**Example**:
```bash
curl "http://localhost:8000/api/v1/documents/550e8400-e29b-41d4-a716-446655440000/content?include_chunks=true"
```

**Response** (200 OK):
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "full_text": "Introduction\n\nNeural networks have revolutionized...",
  "text_length": 125340,
  "chunks": [
    {
      "chunk_id": "chunk-001",
      "sequence_number": 0,
      "content": "Introduction\n\nNeural networks have...",
      "token_count": 512,
      "created_at": "2025-10-01T12:00:15Z"
    },
    {
      "chunk_id": "chunk-002",
      "sequence_number": 1,
      "content": "...revolutionized the field of...",
      "token_count": 512,
      "created_at": "2025-10-01T12:00:16Z"
    }
  ],
  "total_chunks": 45
}
```

---

### List Documents

Get a paginated list of all uploaded documents.

**Endpoint**: `GET /api/v1/documents`

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | Integer | 1 | Page number |
| `page_size` | Integer | 20 | Items per page (max 100) |
| `source_type` | String | null | Filter by type (pdf, epub, text) |
| `status` | String | null | Filter by status |
| `sort_by` | String | created_at | Sort field |
| `sort_order` | String | desc | Sort direction (asc/desc) |

**Example**:
```bash
curl "http://localhost:8000/api/v1/documents?page=1&page_size=20&source_type=pdf&sort_by=created_at&sort_order=desc"
```

**Response** (200 OK):
```json
{
  "documents": [
    {
      "document_id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Neural Network Research",
      "source_type": "pdf",
      "file_size": 2458624,
      "created_at": "2025-10-01T12:00:00Z",
      "processing_status": "completed",
      "chunks_count": 45
    }
  ],
  "total_count": 150,
  "page": 1,
  "page_size": 20,
  "total_pages": 8
}
```

---

### Delete Document

Delete a document and all associated data.

**Endpoint**: `DELETE /api/v1/documents/{document_id}`

**Parameters**:

| Parameter | Type | Location | Description |
|-----------|------|----------|-------------|
| `document_id` | UUID | Path | Document identifier |

**Example**:
```bash
curl -X DELETE "http://localhost:8000/api/v1/documents/550e8400-e29b-41d4-a716-446655440000"
```

**Response** (200 OK):
```json
{
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "deleted": true,
  "message": "Document and all associated data deleted successfully",
  "deleted_items": {
    "chunks": 45,
    "pathways": 12,
    "entities": 87,
    "relationships": 34
  }
}
```

---

## Rate Limiting

**Current Limits**: No rate limiting (local deployment)

**Production Recommendations**:
- 100 uploads per hour per IP
- 1000 API requests per hour per IP
- 10 concurrent uploads per user

---

## Error Codes

### Client Errors (4xx)

| Code | Error | Description |
|------|-------|-------------|
| 400 | INVALID_FILE_TYPE | File is not a supported PDF |
| 400 | CORRUPT_PDF | PDF structure is invalid |
| 400 | ENCRYPTED_PDF | PDF is password-protected |
| 413 | FILE_TOO_LARGE | File exceeds size limit |
| 422 | VALIDATION_ERROR | Request validation failed |
| 404 | DOCUMENT_NOT_FOUND | Document ID not found |
| 404 | JOB_NOT_FOUND | Job ID not found |

### Server Errors (5xx)

| Code | Error | Description |
|------|-------|-------------|
| 500 | EXTRACTION_FAILED | Text extraction error |
| 500 | PROCESSING_FAILED | Neural processing error |
| 503 | DATABASE_UNAVAILABLE | Database connection error |

---

## Best Practices

### 1. File Validation

Always validate files client-side before upload:

```javascript
function validatePDF(file) {
  // Check file type
  if (!file.type === 'application/pdf') {
    throw new Error('Not a PDF file')
  }

  // Check file size (50MB limit)
  if (file.size > 50 * 1024 * 1024) {
    throw new Error('File too large (max 50MB)')
  }

  return true
}
```

### 2. Progress Polling

Poll status endpoint for long-running jobs:

```javascript
async function waitForCompletion(jobId, maxWait = 120000) {
  const startTime = Date.now()

  while (Date.now() - startTime < maxWait) {
    const response = await fetch(`/api/v1/ingest/status/${jobId}`)
    const status = await response.json()

    if (status.status === 'completed') {
      return status
    }

    if (status.status === 'failed') {
      throw new Error(status.error_message)
    }

    // Wait 2 seconds before next poll
    await new Promise(resolve => setTimeout(resolve, 2000))
  }

  throw new Error('Processing timeout')
}
```

### 3. Error Handling

Implement comprehensive error handling:

```javascript
async function uploadPDF(file) {
  try {
    // Validate
    validatePDF(file)

    // Upload
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch('/api/v1/ingest/file', {
      method: 'POST',
      body: formData
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail)
    }

    const result = await response.json()

    // Wait for completion
    const status = await waitForCompletion(result.job_id)

    return status
  } catch (error) {
    console.error('Upload failed:', error)
    // Show user-friendly error message
    showError(error.message)
  }
}
```

### 4. Batch Uploads

Handle multiple files efficiently:

```javascript
async function uploadBatch(files) {
  const results = []

  for (const file of files) {
    try {
      const result = await uploadPDF(file)
      results.push({ file: file.name, success: true, result })
    } catch (error) {
      results.push({ file: file.name, success: false, error: error.message })
    }
  }

  return results
}
```

---

## Performance Considerations

### Upload Optimization

- **Compression**: Compress PDFs before upload
- **Parallel uploads**: Limit to 3-5 concurrent uploads
- **Retry logic**: Implement exponential backoff
- **Progress tracking**: Show real-time feedback

### Processing Optimization

- **Chunking**: Default 512 tokens is optimal
- **Caching**: Results cached for 5 minutes
- **Background processing**: Jobs queued for async processing
- **Resource limits**: 50MB max file size

---

## WebSocket Support (Future)

Real-time processing updates via WebSocket (coming soon):

```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/ingest/ws')

ws.onmessage = (event) => {
  const update = JSON.parse(event.data)
  console.log('Progress:', update.progress)
  console.log('Stage:', update.stage)
}
```

---

## Migration Guide

### From v0.x to v1.x

**Breaking Changes**:
- Endpoint changed from `/ingest` to `/api/v1/ingest/file`
- Response structure updated with `job_id`
- Status endpoint now required for completion

**Migration**:
```javascript
// Old (v0.x)
const response = await fetch('/ingest', { method: 'POST', body: formData })
const result = await response.json()
// Result includes processed data immediately

// New (v1.x)
const response = await fetch('/api/v1/ingest/file', { method: 'POST', body: formData })
const result = await response.json()
const jobId = result.job_id
// Poll status endpoint for completion
const status = await fetch(`/api/v1/ingest/status/${jobId}`)
```

---

## Examples

### Complete Upload Flow

```javascript
// 1. Select file
const fileInput = document.querySelector('input[type="file"]')
const file = fileInput.files[0]

// 2. Validate
if (!file.name.endsWith('.pdf')) {
  alert('Please select a PDF file')
  return
}

if (file.size > 50 * 1024 * 1024) {
  alert('File too large (max 50MB)')
  return
}

// 3. Upload
const formData = new FormData()
formData.append('file', file)
formData.append('title', 'My Document')

const uploadResponse = await fetch('http://localhost:8000/api/v1/ingest/file', {
  method: 'POST',
  body: formData
})

const uploadResult = await uploadResponse.json()
console.log('Upload complete:', uploadResult.document_id)

// 4. Monitor progress
const jobId = uploadResult.job_id
let completed = false

while (!completed) {
  const statusResponse = await fetch(`http://localhost:8000/api/v1/ingest/status/${jobId}`)
  const status = await statusResponse.json()

  console.log('Progress:', status.progress * 100, '%')

  if (status.status === 'completed') {
    completed = true
    console.log('Processing complete!')
  } else if (status.status === 'failed') {
    throw new Error(status.error_message)
  }

  await new Promise(resolve => setTimeout(resolve, 2000))
}

// 5. Fetch content
const contentResponse = await fetch(
  `http://localhost:8000/api/v1/documents/${uploadResult.document_id}/content`
)
const content = await contentResponse.json()
console.log('Extracted text length:', content.text_length)
```

---

**API Version**: 1.0
**Last Updated**: 2025-10-01
**Base URL**: `http://localhost:8000/api/v1/ingest`

For implementation details, see `/docs/features/PDF-TEXT-EXTRACTION.md`
