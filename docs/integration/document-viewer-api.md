# Document Viewer API Integration

Complete documentation for the document viewer backend integration.

## Architecture

```
User Action → Library View → Router → Reader View → API Client → Backend API → Content Store
```

## API Endpoints

### 1. Upload Content
**POST** `/content/upload`

Uploads a document and processes it for viewing.

**Request:**
```javascript
// multipart/form-data
{
  file: File,
  metadata: JSON // optional
}
```

**Response:**
```json
{
  "success": true,
  "id": "content_1234567890",
  "filename": "document.txt",
  "size": 12345,
  "type": "txt",
  "status": "processed",
  "processing_complete": true,
  "text_content": "Full document text...",
  "neural_result": {
    "entities": [...],
    "pathways": 5,
    "pathway_id": "pathway_id"
  },
  "created_at": "2025-09-30T12:00:00.000Z",
  "metadata": {}
}
```

**Supported File Types:**
- `.txt` - Plain text
- `.md` - Markdown
- `.epub` - EPUB ebooks (text extracted)
- `.pdf` - PDF documents (future)
- `.docx` - Word documents (future)

### 2. List Content
**GET** `/content?page=1&limit=20`

Retrieves paginated list of uploaded documents.

**Response:**
```json
{
  "success": true,
  "contents": [
    {
      "id": "content_1234567890",
      "filename": "document.txt",
      "size": 12345,
      "type": "txt",
      "status": "processed",
      "processing_complete": true,
      "neural_result": {
        "pathways": 5
      },
      "created_at": "2025-09-30T12:00:00.000Z"
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

### 3. Get Content Details
**GET** `/content/:id`

Retrieves full content details including text for reader display.

**Response:**
```json
{
  "success": true,
  "id": "content_1234567890",
  "filename": "document.txt",
  "size": 12345,
  "type": "txt",
  "status": "processed",
  "processing_complete": true,
  "title": "document",
  "author": "Unknown",
  "word_count": 500,
  "content": "Full document text for display...",
  "processed_content": "Full document text for display...",
  "text_content": "Full document text for display...",
  "neural_result": {
    "entities": [...],
    "pathways": 5,
    "pathway_id": "pathway_id"
  },
  "created_at": "2025-09-30T12:00:00.000Z"
}
```

**Reader-Required Fields:**
- `title` - Document title (derived from filename)
- `author` - Document author (from metadata or "Unknown")
- `word_count` - Number of words in document
- `content` - Full text content for display
- `processed_content` - Processed/formatted content

## Frontend Integration

### API Client (`src/neurogarden/src/services/api.js`)

```javascript
import apiClient from '../services/api.js'

// Upload document
const response = await apiClient.uploadContent(file, { author: 'John Doe' })

// List documents
const response = await apiClient.getContentList(page, limit)

// Get document for reading
const response = await apiClient.getContent(contentId)
```

### Content Store (`src/neurogarden/src/stores/content.js`)

```javascript
import { useContentStore } from '../stores/content'

const contentStore = useContentStore()

// Fetch content list
await contentStore.fetchContents()

// Get specific content for reader
await contentStore.fetchContent(contentId)

// Access current content
const content = contentStore.currentContent
```

### Library View (`src/neurogarden/src/views/LibraryView.vue`)

Displays list of documents with click-to-open functionality:

```vue
<template>
  <div
    v-for="content in contents"
    :key="content.id"
    @click="openDocument(content)"
    class="cursor-pointer"
  >
    <h3>{{ content.filename }}</h3>
    <span>{{ content.status }}</span>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useContentStore } from '../stores/content'

const router = useRouter()
const contentStore = useContentStore()

function openDocument(content) {
  if (content.processing_complete) {
    router.push({ name: 'reader', params: { id: content.id } })
  }
}
</script>
```

### Reader View (`src/neurogarden/src/components/Reader/ReaderView.vue`)

Displays document content with reading features:

```vue
<template>
  <div class="reader-container">
    <!-- Loading state -->
    <div v-if="loading">Loading...</div>

    <!-- Error state -->
    <div v-else-if="error">
      <p>{{ error }}</p>
      <button @click="loadContent">Retry</button>
    </div>

    <!-- Content display -->
    <article v-else-if="currentContent">
      <header>
        <h1>{{ currentContent.title }}</h1>
        <div>{{ currentContent.author }}</div>
        <div>{{ currentContent.word_count }} words</div>
      </header>

      <div v-html="processedContent"></div>
    </article>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useContentStore } from '../../stores/content.js'

const props = defineProps({ id: String })
const contentStore = useContentStore()

const currentContent = computed(() => contentStore.currentContent)
const loading = computed(() => contentStore.loading)
const error = computed(() => contentStore.error)

const processedContent = computed(() => {
  return currentContent.value?.processed_content ||
         currentContent.value?.content || ''
})

async function loadContent() {
  await contentStore.fetchContent(props.id)
}

onMounted(() => {
  loadContent()
})
</script>
```

## User Flow

### Complete Workflow

1. **Upload Document** (Home/Upload View)
   - User selects file
   - File uploaded to backend
   - Backend extracts text (if EPUB/PDF)
   - Backend processes with neural API
   - Content stored with full text

2. **View Library** (Library View)
   - Fetch content list from API
   - Display documents with status
   - Show processing state if incomplete

3. **Open Document** (Library → Reader)
   - User clicks document card
   - Check `processing_complete` status
   - Navigate to `/reader/:id` if ready
   - Show message if still processing

4. **Read Content** (Reader View)
   - Fetch full content from API
   - Display title, author, word count
   - Render document text
   - Track reading progress
   - Enable annotations, sidebar features

5. **Navigate Back** (Reader → Library)
   - User clicks back button or breadcrumb
   - Return to library view
   - Preserve reading progress in API

## Error Handling

### Backend Errors

```javascript
// Upload errors
{
  success: false,
  error: "No file provided" | "Invalid file type" | "Upload failed"
}

// Not found errors
{
  success: false,
  error: "Content not found"
}

// Processing errors
{
  success: true,
  status: "error" | "uploaded",
  processing_complete: false,
  error: "Failed to extract text from EPUB" | "Neural processing failed"
}
```

### Frontend Error Handling

```javascript
try {
  await contentStore.fetchContent(contentId)
} catch (error) {
  if (error.response?.status === 404) {
    // Show "Content not found" message
  } else if (error.response?.status === 500) {
    // Show "Server error" message
  } else {
    // Show generic error with retry option
  }
}
```

## Testing

### Integration Tests

```bash
# Run full integration test suite
npm test -- tests/integration/document-viewer

# Test specific flows
npm test -- tests/integration/document-viewer/viewer-integration.test.js
npm test -- tests/integration/document-viewer/reader-view.test.js
```

### Manual Testing Checklist

- [ ] Upload TXT document
- [ ] Upload MD document
- [ ] Upload EPUB document
- [ ] View document list in library
- [ ] Click document to open reader
- [ ] Verify content displays correctly
- [ ] Test back navigation to library
- [ ] Test with processing incomplete
- [ ] Test with upload errors
- [ ] Test with network errors
- [ ] Verify loading states
- [ ] Verify error states with retry

## Performance

### API Response Times

- Content list: < 1000ms
- Individual content: < 500ms
- Upload: < 30000ms (depends on file size)

### Frontend Loading

- Show loading spinner immediately
- Debounce progress saves (1000ms)
- Cache content in store
- Lazy load reader components

## Security

### Backend

- File type validation
- File size limits (50MB)
- Content sanitization
- No script execution in content

### Frontend

- XSS prevention in v-html
- Sanitize user-provided content
- Validate content IDs
- CORS configuration

## Future Enhancements

- [ ] PDF text extraction
- [ ] DOCX support
- [ ] Full-text search in content
- [ ] Content annotations storage
- [ ] Reading progress persistence
- [ ] Offline reading support
- [ ] Content sharing/export
- [ ] Multiple language support