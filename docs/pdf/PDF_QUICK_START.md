# PDF Text Extraction - Quick Start Guide

## 🚀 Quick Start

### Upload PDF via UI (NeuroGarden)

1. Navigate to NeuroGarden: `http://localhost:5173`
2. Click "Upload" in navigation
3. Drag & drop PDF or click "Select Files"
4. Watch progress: Uploading → Extracting → Processing → Complete
5. View in Library

### Upload PDF via API (Cortex)

```bash
curl -X POST "http://localhost:8000/api/v1/ingest/file" \
  -H "accept: application/json" \
  -F "file=@/path/to/document.pdf" \
  -F "title=My Research Paper"
```

### Check Processing Status

```bash
curl "http://localhost:8000/api/v1/ingest/status/{job_id}"
```

## 📦 Requirements

### Frontend
- PDF.js v5.4.149 (already installed)
- Modern browser with Web Worker support

### Backend
- Python 3.10+
- pypdf v5.5.0 (already installed)
- PostgreSQL database
- 50MB+ disk space per PDF

## ✅ What's Working

- ✅ PDF text extraction (frontend + backend)
- ✅ Metadata extraction (title, author, pages)
- ✅ Multi-page PDFs
- ✅ Large files (up to 50MB)
- ✅ Progress tracking
- ✅ Error handling
- ✅ Neural processing integration
- ✅ Database persistence

## 🔧 Configuration

### Adjust Max File Size (Backend)

Edit `src/cortex/services/ingestion.py`:
```python
manager = IngestionManager(
    max_file_size=100 * 1024 * 1024  # 100MB
)
```

### Adjust Chunk Size

Edit `src/cortex/services/ingestion.py`:
```python
manager = IngestionManager(
    chunk_size=1024,  # Larger chunks
    chunk_overlap=100  # More overlap
)
```

## 📊 Supported PDF Types

✅ **Fully Supported:**
- Text-based PDFs (created from Word, LaTeX, etc.)
- Multi-page documents
- PDFs with embedded fonts
- PDFs with metadata
- Encrypted PDFs (if password-free)

⚠️ **Partially Supported:**
- Image-only PDFs (minimal text extraction)
- Scanned documents (no OCR yet)

❌ **Not Supported:**
- Password-protected PDFs
- Heavily corrupted PDFs

## 🧪 Testing

### Run Backend Tests
```bash
cd /home/chris/dev/projects/claude/synapse
pytest tests/pdf/test_pdf_extraction.py -v
```

### Run Frontend Tests
```bash
cd src/neurogarden
npm run test:unit
```

## ⚠️ Common Issues

### "Failed to extract PDF text"
**Solution**: Check PDF is not corrupted, try opening in PDF viewer first

### "File too large"
**Solution**: Compress PDF or increase `max_file_size` in backend config

### "Processing stuck"
**Solution**: Check backend logs, ensure PostgreSQL is running

### "No text extracted"
**Solution**: PDF may be image-based, OCR support coming soon

## 🎓 Examples

### Minimal Example (Python)
```python
from src.cortex.services.ingestion import IngestionManager

manager = IngestionManager()
document = await manager.ingest_file("/path/to/paper.pdf")
print(f"Document ID: {document.id}")
await manager.close()
```

### With Custom Metadata (Python)
```python
document = await manager.ingest_file(
    file_path="/path/to/paper.pdf",
    title="My Research Paper",
    metadata={
        "author": "John Doe",
        "category": "research",
        "tags": ["AI", "ML"]
    }
)
```

### Frontend Upload (JavaScript)
```javascript
const file = event.target.files[0]
const extractedData = await extractPdfText(file)
await contentStore.uploadContent(file, {
  extractedText: extractedData.text,
  ...extractedData.metadata
})
```

## 📚 Next Steps

1. **View Extracted Content**: Go to Library → Click document
2. **Search Content**: Use search to find text in PDFs
3. **View Knowledge Graph**: See relationships extracted from PDF
4. **Neural Pathways**: Explore neural connections

## 🆘 Get Help

- Documentation: `docs/pdf/PDF_EXTRACTION_IMPLEMENTATION.md`
- API Docs: `http://localhost:8000/docs` (when running)
- Tests: `tests/pdf/`
- Issues: Create issue in Plane (SYNAP-55)

## ✨ Features Coming Soon

- 🔮 OCR for scanned PDFs
- 📊 Table extraction
- 🖼️ Image extraction
- 📝 Form field extraction
- 🎨 PDF structure preservation
- ⚡ Streaming uploads
- 💾 Incremental processing

---

**Status**: ✅ Production Ready
**Version**: 1.0
**Last Updated**: 2025-10-01
