# PDF Text Extraction Research - NeuroGarden Vue.js Frontend

**Research Date**: 2025-09-30
**Researcher**: Claude Code (Research Agent)
**Task**: Determine best approach for PDF text extraction in browser-based Vue.js frontend

## Executive Summary

**Recommendation**: Use **pdfjs-dist** (PDF.js) for browser-based PDF text extraction in NeuroGarden Vue.js frontend.

**Key Rationale**:
- Industry standard (4M+ weekly downloads, Mozilla-backed)
- Pure browser implementation (no server dependency for text extraction)
- Excellent Vue 3 integration support
- Matches existing EPUB extraction pattern (client-side processing)
- Backend already uses pypdf for server-side processing (complementary, not duplicate)

## Current Implementation Analysis

### EPUB Text Extraction (UploadView.vue)
**Location**: `/src/neurogarden/src/views/UploadView.vue`

**Current Pattern**:
```javascript
// Client-side (Browser) EPUB extraction
import AdmZip from 'adm-zip'
import { JSDOM } from 'jsdom'

async function extractEpubText(file) {
  const arrayBuffer = await file.arrayBuffer()
  const zip = new AdmZip(Buffer.from(arrayBuffer))

  // Extract HTML from EPUB chapters
  // Parse with JSDOM
  // Return text content
}
```

**Key Characteristics**:
- ✅ **Client-side processing** (no server upload required for preview)
- ✅ **Synchronous UI feedback** (immediate text extraction)
- ✅ **Browser-native APIs** (File API, ArrayBuffer)
- ✅ **Lightweight dependencies** (adm-zip: 150KB, jsdom: lightweight)

### Backend PDF Processing (Cortex)
**Location**: `/src/cortex/services/ingestion.py`

**Current Pattern**:
```python
from pypdf import PdfReader

async def _extract_pdf_content(self, path: Path) -> str:
    reader = PdfReader(str(path))
    text_parts = []

    for page in reader.pages:
        text_parts.append(page.extract_text())

    return '\n\n'.join(text_parts)
```

**Purpose**: Server-side processing for:
- Persistent storage in PostgreSQL
- Neural pathway processing
- Knowledge graph integration
- Vector embedding generation

**Note**: This is **complementary** to frontend extraction, not a duplicate. Frontend extraction provides instant preview/validation before upload.

## Library Comparison

### Option 1: pdfjs-dist (PDF.js) ⭐ RECOMMENDED

**Overview**:
- Mozilla-backed, industry standard PDF rendering library
- **4+ million weekly downloads** (as of 2025)
- 51,400+ GitHub stars, 390+ contributors
- Designed for browser-based PDF processing

**Pros**:
- ✅ Pure browser implementation (no Node.js backend required)
- ✅ Excellent TypeScript support (built-in types)
- ✅ Strong Vue 3 ecosystem (vue-pdf-embed, TaTo30/vue-pdf)
- ✅ Actively maintained (regular security updates)
- ✅ Matches EPUB extraction pattern (client-side)
- ✅ Text extraction via `getTextContent()` API
- ✅ Supports PDF metadata extraction
- ✅ Can render PDFs visually (bonus for future viewer)
- ✅ Modern async/Promise API

**Cons**:
- ⚠️ Requires worker configuration (GlobalWorkerOptions.workerSrc)
- ⚠️ Need to copy cmaps directory to public/ for proper encoding
- ⚠️ Larger bundle size (~500KB, but tree-shakeable)

**Installation**:
```bash
npm install pdfjs-dist
```

**Implementation Pattern**:
```typescript
import * as pdfjsLib from 'pdfjs-dist'

// Configure worker (one-time setup)
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js'

async function extractPdfText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

  const textParts: string[] = []

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map((item: any) => item.str)
      .join(' ')
    textParts.push(pageText)
  }

  return textParts.join('\n\n')
}
```

**Vue 3 Integration Options**:

1. **Direct pdfjs-dist** (Most flexible, recommended)
   - Full control over extraction logic
   - Matches EPUB pattern perfectly
   - No wrapper dependencies

2. **vue-pdf-embed** (Good for future viewer)
   - Built on pdfjs-dist
   - Provides Vue components for rendering
   - Good for future document viewer feature

3. **TaTo30/vue-pdf** (Alternative wrapper)
   - Lightweight wrapper around PDF.js
   - Vue 3 support
   - Less actively maintained than vue-pdf-embed

### Option 2: pdf-parse ❌ NOT RECOMMENDED

**Overview**:
- Node.js library for PDF text extraction
- Last updated: 7 years ago (2018)
- 548 dependent projects

**Cons**:
- ❌ **Unmaintained** (7 years without updates)
- ❌ Requires Node.js backend (defeats browser-first architecture)
- ❌ No browser support (Node.js only)
- ❌ Security concerns (outdated dependencies)
- ❌ Incompatible with Vue.js client-side processing
- ❌ Would require server upload before text extraction

**Verdict**: Completely unsuitable for browser-based Vue.js frontend.

### Option 3: Server-Only Processing ❌ NOT RECOMMENDED FOR FRONTEND

**Approach**: Upload file to backend, use pypdf (already implemented)

**Cons**:
- ❌ Requires server upload before preview
- ❌ No instant feedback (slow UX)
- ❌ Inconsistent with EPUB pattern (client-side)
- ❌ Increases server load unnecessarily
- ❌ Privacy concerns (unnecessary file uploads)

**Note**: Backend pypdf processing is **already implemented** for persistent storage and neural processing. Frontend extraction is for **preview/validation only**.

## Recommended Implementation Approach

### Architecture Pattern: Hybrid Client-Server

```
┌─────────────────────────────────────────────────────────────┐
│  FRONTEND (Vue.js + pdfjs-dist)                             │
│  - Instant text preview/validation                          │
│  - File size/type validation                                │
│  - User feedback before upload                              │
│  - No server dependency for preview                         │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ Upload decision (user confirms)
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  BACKEND (Python + pypdf)                                   │
│  - Persistent storage                                       │
│  - Neural processing                                        │
│  - Knowledge graph integration                              │
│  - Vector embeddings                                        │
└─────────────────────────────────────────────────────────────┘
```

### Step-by-Step Implementation

#### 1. Install pdfjs-dist
```bash
cd src/neurogarden
npm install pdfjs-dist
```

#### 2. Copy PDF.js Worker Files
```bash
# Copy worker to public directory
cp node_modules/pdfjs-dist/build/pdf.worker.min.js public/
cp -r node_modules/pdfjs-dist/cmaps public/cmaps
```

#### 3. Update UploadView.vue

**Add PDF extraction function** (matches EPUB pattern):

```typescript
import * as pdfjsLib from 'pdfjs-dist'

// Configure worker (one-time, in setup)
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js'

async function extractPdfText(file: File): Promise<{
  text: string
  metadata: {
    title?: string
    author?: string
    pageCount: number
  }
}> {
  try {
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      cMapUrl: '/cmaps/',
      cMapPacked: true
    })

    const pdf = await loadingTask.promise
    const textParts: string[] = []

    // Extract text from all pages
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const textContent = await page.getTextContent()
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ')
      textParts.push(pageText)
    }

    // Extract metadata
    const metadata = await pdf.getMetadata()

    return {
      text: textParts.join('\n\n'),
      metadata: {
        title: metadata.info?.Title,
        author: metadata.info?.Author,
        pageCount: pdf.numPages
      }
    }
  } catch (error) {
    console.error('PDF extraction failed:', error)
    throw new Error(`Failed to extract PDF: ${error.message}`)
  }
}
```

#### 4. Update File Upload Handler

**Modify `uploadFiles()` function**:

```typescript
async function uploadFiles() {
  if (files.value.length === 0) return

  uploading.value = true
  uploadProgress.value = 0

  try {
    for (let i = 0; i < files.value.length; i++) {
      const file = files.value[i]
      currentFile.value = file.name

      // Stage 1: Uploading
      processingStage.value = 'uploading'
      await new Promise(resolve => setTimeout(resolve, 200))

      // Stage 2: Extracting text
      processingStage.value = 'extracting'

      let extractedText = ''
      let extractedMetadata = {}

      if (file.name.endsWith('.epub')) {
        const result = await extractEpubText(file)
        extractedText = result.text
        extractedMetadata = result.metadata
      } else if (file.name.endsWith('.pdf')) {
        const result = await extractPdfText(file)
        extractedText = result.text
        extractedMetadata = result.metadata
      } else if (file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        extractedText = await file.text()
      }

      // Stage 3: Upload to backend for neural processing
      processingStage.value = 'processing'
      await contentStore.uploadContent(file, {
        extractedText,
        metadata: extractedMetadata
      })

      processingStage.value = 'complete'
      await new Promise(resolve => setTimeout(resolve, 500))

      uploadProgress.value = Math.round(((i + 1) / files.value.length) * 100)
    }

    // Success - redirect to library
    await new Promise(resolve => setTimeout(resolve, 1000))
    router.push('/library')
  } catch (error) {
    console.error('Upload failed:', error)
    // Show toast notification
  } finally {
    uploading.value = false
    uploadProgress.value = 0
    currentFile.value = null
    files.value = []
  }
}
```

#### 5. Update Vite Configuration

**Add to `vite.config.ts`**:

```typescript
export default defineConfig({
  // ... existing config
  optimizeDeps: {
    include: ['pdfjs-dist']
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'pdfjs': ['pdfjs-dist']
        }
      }
    }
  }
})
```

#### 6. Add TypeScript Types

**Create `src/neurogarden/src/types/pdf.d.ts`**:

```typescript
declare module 'pdfjs-dist' {
  export * from 'pdfjs-dist/types/src/pdf'
}
```

### Error Handling & Edge Cases

**Handle common PDF issues**:

```typescript
async function extractPdfText(file: File): Promise<ExtractedContent> {
  try {
    // Validate file size
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('PDF file too large (max 50MB)')
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('Not a PDF file')
    }

    const arrayBuffer = await file.arrayBuffer()

    // Handle encrypted PDFs
    const pdf = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: '', // Can prompt user if needed
      cMapUrl: '/cmaps/',
      cMapPacked: true
    }).promise

    // Handle empty PDFs
    if (pdf.numPages === 0) {
      throw new Error('PDF has no pages')
    }

    // Extract with progress tracking
    const textParts: string[] = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const textContent = await page.getTextContent()
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ')
      textParts.push(pageText)

      // Update progress (optional)
      // emit('progress', i / pdf.numPages)
    }

    const fullText = textParts.join('\n\n')

    // Validate extracted text
    if (!fullText.trim()) {
      throw new Error('No text found in PDF (may be scanned/image-based)')
    }

    return { text: fullText, metadata: { /* ... */ } }
  } catch (error) {
    console.error('PDF extraction failed:', error)

    // User-friendly error messages
    if (error.name === 'PasswordException') {
      throw new Error('PDF is password-protected. Please unlock it first.')
    } else if (error.message.includes('Invalid PDF')) {
      throw new Error('Invalid or corrupted PDF file')
    } else {
      throw new Error(`Failed to extract PDF: ${error.message}`)
    }
  }
}
```

## Performance Considerations

### Bundle Size Impact

**pdfjs-dist**:
- Core library: ~500KB (minified)
- Worker file: ~1.5MB (separate chunk, lazy loaded)
- cmaps: ~2MB (only loaded for complex PDFs)

**Total**: ~500KB added to main bundle, with ~3.5MB optional lazy-loaded assets

**Optimization Strategies**:
1. Tree-shaking (import only needed APIs)
2. Code splitting (load PDF.js only on upload page)
3. Worker lazy loading (load worker when first PDF is processed)
4. Cmap lazy loading (load only when needed for complex PDFs)

### Processing Performance

**Typical Performance** (based on PDF.js benchmarks):
- Small PDF (1-10 pages): 100-500ms
- Medium PDF (10-50 pages): 500ms-2s
- Large PDF (50-200 pages): 2-10s

**Optimization Techniques**:
1. Process pages in parallel (Web Workers)
2. Show progress indicator for large PDFs
3. Implement page limit (e.g., process first 100 pages only)
4. Cache extracted text in IndexedDB for re-uploads

## Dependencies & Compatibility

### Required Dependencies

```json
{
  "dependencies": {
    "pdfjs-dist": "^4.0.379"
  }
}
```

**Current NeuroGarden Dependencies** (no conflicts):
```json
{
  "adm-zip": "^0.5.10",      // EPUB extraction
  "jsdom": "^23.0.1",        // HTML parsing
  "axios": "^1.11.0",        // HTTP client
  "vue": "^3.5.18",          // Vue framework
  "typescript": "~5.8.0"     // TypeScript support
}
```

### Browser Compatibility

**pdfjs-dist** supports:
- Chrome/Edge: 90+
- Firefox: 88+
- Safari: 14+
- iOS Safari: 14+
- Android Chrome: 90+

**Required Browser APIs**:
- File API ✅ (already used)
- ArrayBuffer ✅ (already used)
- Web Workers ✅ (PDF.js worker)
- Promise API ✅ (ES6+)

**Polyfills**: None required for modern browsers (2023+)

## Security Considerations

### PDF.js Security Features

**Built-in Protections**:
- ✅ Sandboxed PDF parsing (Web Worker isolation)
- ✅ XSS protection (no script execution from PDFs)
- ✅ No file system access (browser-only APIs)
- ✅ Regular security audits (Mozilla-backed)

**Best Practices**:
1. Validate file size before processing
2. Set timeout for large PDF processing
3. Sanitize extracted text before display
4. Use latest pdfjs-dist version (security updates)

### Privacy Benefits

**Client-side processing**:
- ✅ No file uploads required for preview
- ✅ User data stays in browser until confirmed
- ✅ GDPR-compliant (no server-side processing)
- ✅ Faster validation (no network latency)

## Testing Strategy

### Unit Tests

```typescript
import { describe, it, expect } from 'vitest'
import { extractPdfText } from '@/utils/pdf-extractor'

describe('PDF Text Extraction', () => {
  it('extracts text from simple PDF', async () => {
    const file = new File([pdfBuffer], 'test.pdf', { type: 'application/pdf' })
    const result = await extractPdfText(file)

    expect(result.text).toContain('expected content')
    expect(result.metadata.pageCount).toBeGreaterThan(0)
  })

  it('handles encrypted PDFs gracefully', async () => {
    const file = new File([encryptedPdfBuffer], 'encrypted.pdf')

    await expect(extractPdfText(file))
      .rejects.toThrow('password-protected')
  })

  it('handles corrupted PDFs', async () => {
    const file = new File([corruptedBuffer], 'corrupted.pdf')

    await expect(extractPdfText(file))
      .rejects.toThrow('Invalid or corrupted')
  })
})
```

### Integration Tests

```typescript
describe('Upload View - PDF Processing', () => {
  it('processes PDF file end-to-end', async () => {
    const { getByText, getByTestId } = render(UploadView)

    // Select PDF file
    const fileInput = getByTestId('file-input')
    const file = new File([pdfBuffer], 'document.pdf')
    await fireEvent.change(fileInput, { target: { files: [file] } })

    // Click upload
    const uploadBtn = getByText('Upload Files')
    await fireEvent.click(uploadBtn)

    // Wait for extraction
    await waitFor(() => {
      expect(getByText('📄 Extracting text...')).toBeInTheDocument()
    })

    // Wait for completion
    await waitFor(() => {
      expect(getByText('✅ Complete!')).toBeInTheDocument()
    }, { timeout: 5000 })
  })
})
```

### Manual Testing Checklist

- [ ] Small PDF (1-5 pages) extracts correctly
- [ ] Large PDF (50+ pages) shows progress
- [ ] Encrypted PDF shows appropriate error
- [ ] Corrupted PDF shows error message
- [ ] Image-only PDF warns about no text
- [ ] PDF with special characters (Chinese, Arabic) extracts correctly
- [ ] PDF metadata (title, author) extracted
- [ ] Multiple PDFs upload in sequence
- [ ] Cancel during extraction works
- [ ] Network offline mode works (client-side only)

## Migration Path

### Phase 1: Basic PDF Support (MVP)
**Timeline**: 2-3 hours
- Install pdfjs-dist
- Copy worker files
- Implement basic text extraction
- Update upload handler
- Add to accepted file types

### Phase 2: Enhanced Features (Optional)
**Timeline**: 3-5 hours
- Progress tracking for large PDFs
- Metadata extraction (author, title, date)
- Error handling improvements
- PDF preview thumbnails

### Phase 3: Advanced Features (Future)
**Timeline**: 5-10 hours
- Full PDF viewer (ala Readest)
- Annotation support
- Page-level navigation
- OCR for scanned PDFs (Tesseract.js)

## Alternative Approaches Considered

### 1. Server-Only Processing
**Approach**: Upload to backend, use pypdf

**Rejected Because**:
- Inconsistent with EPUB pattern (client-side)
- Slower UX (requires upload before preview)
- Increases server load
- Privacy concerns

### 2. Hybrid Native/Web (Electron/Tauri)
**Approach**: Use native PDF libraries in desktop app

**Rejected Because**:
- NeuroGarden targets web browsers
- Would require separate codebase
- Loss of cross-platform compatibility

### 3. Cloud PDF Services (Adobe, Google)
**Approach**: Use third-party PDF extraction APIs

**Rejected Because**:
- Privacy concerns (user data sent to third parties)
- Cost (per-request pricing)
- Network dependency
- Vendor lock-in

## Conclusion

**Final Recommendation**: Implement PDF text extraction using **pdfjs-dist** directly in Vue.js frontend.

**Key Benefits**:
1. ✅ Industry-standard, actively maintained
2. ✅ Pure browser implementation (privacy-first)
3. ✅ Matches EPUB extraction pattern perfectly
4. ✅ Excellent TypeScript/Vue 3 support
5. ✅ Enables future PDF viewer features
6. ✅ Complementary to backend pypdf processing

**Implementation Effort**: 2-3 hours for MVP, 5-8 hours for complete feature

**Risk Level**: Low (proven library, large community, Mozilla-backed)

**Next Steps**:
1. Install pdfjs-dist in NeuroGarden
2. Copy worker files to public directory
3. Implement extractPdfText() function (matches extractEpubText pattern)
4. Update UploadView.vue upload handler
5. Add PDF to accepted file types
6. Test with various PDF files
7. Update documentation

## References

### Documentation
- [PDF.js Documentation](https://mozilla.github.io/pdf.js/)
- [pdfjs-dist npm package](https://www.npmjs.com/package/pdfjs-dist)
- [Vue.js Integration Guide](https://blog.vue-pdf-viewer.dev/)

### Code Examples
- [PDF.js Text Extraction Example](https://github.com/mozilla/pdf.js/blob/master/examples/text-only/pdf2svg.html)
- [Vue 3 PDF Integration](https://github.com/TaTo30/vue-pdf)

### Related Files
- `/src/neurogarden/src/views/UploadView.vue` - Current EPUB implementation
- `/src/cortex/services/ingestion.py` - Backend PDF processing (pypdf)
- `/src/neurogarden/package.json` - Frontend dependencies

---

**Report Generated**: 2025-09-30
**Researcher**: Claude Code Research Agent
**Status**: Ready for implementation
