# NeuroGarden

AI-enhanced reading and knowledge management interface integrated with Synapse neural processing backend.

## Features

- 📚 **Document Reading**: Clean, distraction-free reading interface
- 📄 **PDF Support**: Extract text and metadata from PDF documents using PDF.js
- 🧠 **Neural Processing**: Real-time text analysis and pathway creation
- 🔍 **Knowledge Graph**: Explore relationships and connections
- 📊 **Analytics**: Track reading patterns and insights
- ⚡ **Real-time Updates**: WebSocket-powered live processing
- 🎨 **Beautiful UI**: Modern, responsive design with Vue 3

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Visit `http://localhost:5173`

## Backend Integration

The app connects to Synapse Neural API at `http://localhost:8001`.

Start the backend:
```bash
python3 src/neural_api_simple.py
```

## API Integration

```typescript
import { useNeuralAPI } from '@/composables/useNeuralAPI'

const { processText, isProcessing } = useNeuralAPI({
  autoConnect: true,
  enableWebSocket: true
})

await processText(documentText)
```

See full documentation: `/docs/neurogarden-backend-integration.md`

## Supported File Formats

### PDF Documents
NeuroGarden now supports PDF text extraction using Mozilla's PDF.js library:

**Features:**
- Extract text content from all pages
- Extract PDF metadata (title, author, subject, keywords, creator, dates)
- Handle large PDFs efficiently with streaming
- Graceful error handling for corrupted PDFs

**Technical Details:**
- Library: `pdfjs-dist` v5.4.149
- Worker: Uses Web Workers for non-blocking PDF processing
- Extraction: Page-by-page text extraction with full metadata
- Performance: Optimized for browser environment

**Usage:**
Simply upload PDF files through the Upload page - text extraction happens automatically in the browser before sending to the backend.

**Extracted Metadata:**
```javascript
{
  title: "Document Title",
  author: "Author Name",
  subject: "Document Subject",
  keywords: "keyword1, keyword2",
  creator: "Creator Application",
  producer: "PDF Producer",
  creationDate: "D:20250101120000",
  modificationDate: "D:20250115120000",
  pageCount: 25,
  pages: ["page 1 text...", "page 2 text...", ...]
}
```

### Other Formats
- TXT: Plain text files
- Markdown (.md): Markdown documents
- DOCX: Microsoft Word documents (planned)
- EPUB: Electronic publication format (planned)

## Environment Variables

Create `.env` file:

```env
VITE_NEURAL_API_URL=http://localhost:8001
VITE_NEURAL_WS_URL=ws://localhost:8001
VITE_ENABLE_WEBSOCKET=true
```

## Project Structure

```
src/neurogarden/
├── src/
│   ├── components/Neural/     # Neural processing UI
│   ├── composables/            # useNeuralAPI.ts
│   ├── services/               # api.ts client
│   └── views/                  # Page views
```

## Support

- Documentation: `/docs/neurogarden-backend-integration.md`
- Plane Issue: SYNAP-22
- API Docs: http://localhost:8001/docs
