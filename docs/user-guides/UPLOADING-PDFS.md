# Uploading PDF Documents - User Guide

## Quick Start

### Uploading Your First PDF

1. **Navigate to Upload Page**
   - Open NeuroGarden: `http://localhost:5173`
   - Click "Upload" in the navigation menu

2. **Select Your PDF**
   - **Option A**: Drag and drop PDF file onto upload area
   - **Option B**: Click "Select Files" and browse to your PDF

3. **Watch the Progress**
   - **Uploading** (1-2s): File being sent to server
   - **Extracting** (2-10s): Text being extracted from PDF
   - **Processing** (5-30s): Neural processing and analysis
   - **Complete**: Automatically redirects to Library

4. **View Your Document**
   - Click on document in Library to read
   - Explore neural pathways and connections
   - Search within document content

## What Happens During Processing

### Stage 1: Uploading (1-2 seconds)

Your PDF file is uploaded to the server. File size limit is 50MB for optimal performance.

**Progress Indicator**: Blue progress bar with "Uploading..." message

### Stage 2: Extracting (2-10 seconds)

**What's happening:**
- PDF.js extracts all text from your PDF
- Metadata is extracted (title, author, page count)
- Text is organized by page for better structure

**Progress Indicator**: "Extracting text from PDF..." with animated spinner

**What you'll see:**
```
Extracting text from PDF...
Page 1 of 50 processed
Page 2 of 50 processed
...
```

### Stage 3: Processing (5-30 seconds)

**What's happening:**
- Document is saved to database
- Text is split into 512-token chunks
- Neural pathways are created
- Entities are extracted (people, places, concepts)
- Knowledge graph is updated
- Vector embeddings are generated

**Progress Indicator**: "Processing document..." with percentage

**Processing breakdown:**
- Chunking: 10% (1-2s)
- Pathway creation: 40% (5-10s)
- Entity extraction: 30% (5-8s)
- Graph updates: 20% (2-5s)

### Stage 4: Complete (automatic redirect)

Your document is now available in the Library with full neural processing complete.

## Understanding Processing Times

### Small PDFs (1-5 pages, <1MB)

- **Upload**: 1-2 seconds
- **Extraction**: 2-3 seconds
- **Processing**: 5-10 seconds
- **Total**: ~10-15 seconds

**Best for**: Articles, blog posts, short reports

### Medium PDFs (10-50 pages, 1-5MB)

- **Upload**: 2-5 seconds
- **Extraction**: 5-10 seconds
- **Processing**: 10-20 seconds
- **Total**: ~20-35 seconds

**Best for**: Research papers, book chapters, documentation

### Large PDFs (50-200 pages, 5-20MB)

- **Upload**: 5-10 seconds
- **Extraction**: 10-20 seconds
- **Processing**: 20-45 seconds
- **Total**: ~40-75 seconds

**Best for**: Books, comprehensive reports, theses

### Very Large PDFs (200+ pages, 20-50MB)

- **Upload**: 10-20 seconds
- **Extraction**: 20-40 seconds
- **Processing**: 45-90 seconds
- **Total**: ~75-150 seconds

**Best for**: Textbooks, complete novels, large compilations

## Supported PDF Formats

### ✅ Fully Supported

| PDF Type | Extraction Quality | Example |
|----------|-------------------|---------|
| **Text-based PDFs** | Excellent | PDFs created from Word, LaTeX, Google Docs |
| **Multi-page documents** | Excellent | Books, reports, papers |
| **PDFs with metadata** | Excellent | Published papers with author/title info |
| **PDFs with embedded fonts** | Excellent | Professional publications |
| **Academic papers** | Excellent | arXiv, journal articles |
| **eBooks (text)** | Excellent | EPUB converted to PDF |

### ⚠️ Partially Supported

| PDF Type | Extraction Quality | Limitation |
|----------|-------------------|------------|
| **Image-only PDFs** | Poor | OCR not yet implemented |
| **Scanned documents** | Poor | Requires OCR processing |
| **PDFs with complex tables** | Fair | Tables extracted as text |
| **PDFs with forms** | Fair | Form fields not preserved |

### ❌ Not Supported

| PDF Type | Reason |
|----------|--------|
| **Password-protected PDFs** | Cannot access content |
| **Corrupted PDFs** | Invalid file structure |
| **PDFs > 50MB** | Server size limit |
| **Digital Rights Management (DRM)** | Encryption prevents access |

## Troubleshooting Common Issues

### "Failed to extract PDF text"

**Possible Causes:**
- Corrupted PDF file
- Encrypted/password-protected PDF
- Invalid PDF structure

**Solutions:**
1. Open PDF in a viewer (Adobe Reader, Preview) to verify it works
2. If encrypted, remove password protection first
3. Try re-downloading the PDF from original source
4. Convert PDF to text using an online tool and upload as .txt

### "File too large"

**Cause:** PDF exceeds 50MB size limit

**Solutions:**
1. Compress PDF using online tools (e.g., SmallPDF, PDF Compressor)
2. Split large PDF into smaller sections
3. Convert to lower quality (reduce image resolution)
4. Remove unnecessary pages

**How to compress:**
```bash
# Using Ghostscript (command line)
gs -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/ebook \
   -dNOPAUSE -dQUIET -dBATCH -sOutputFile=compressed.pdf input.pdf
```

### "No text extracted" or "Very little text"

**Cause:** PDF is image-based (scanned document)

**Current Solution:**
Wait for OCR feature (coming soon)

**Temporary Workaround:**
1. Use online OCR service (e.g., OnlineOCR.net)
2. Save result as .txt file
3. Upload .txt file to Synapse

### "Processing stuck at 'Extracting'"

**Possible Causes:**
- Very large PDF (200+ pages)
- Slow network connection
- Browser memory limitations

**Solutions:**
1. **Wait longer**: Large PDFs can take 30-60 seconds
2. **Check browser console**: Look for error messages
3. **Refresh and retry**: Sometimes helps with stuck processes
4. **Try smaller file**: Split PDF into sections
5. **Check network**: Ensure stable internet connection

### "Upload failed: Network error"

**Causes:**
- Server not running
- Network connectivity issues
- Firewall blocking upload

**Solutions:**
```bash
# 1. Verify Cortex API is running
curl http://localhost:8000/health

# 2. Check NeuroGarden is running
curl http://localhost:5173

# 3. Test upload endpoint directly
curl -X POST "http://localhost:8000/api/v1/ingest/file" \
  -F "file=@test.pdf"
```

### "Metadata missing" (title shows as filename)

**Cause:** PDF doesn't contain embedded metadata

**This is normal for:**
- Self-created PDFs without metadata
- PDFs from certain converters
- Screenshots saved as PDF

**Solution:**
Edit title after upload in Library view (feature coming soon)

## Best Practices

### Before Uploading

1. **Verify PDF quality**
   - Open in a PDF viewer first
   - Check text is selectable (not just images)
   - Verify file size is under 50MB

2. **Optimize file size**
   - Remove unnecessary pages
   - Compress images if needed
   - Remove embedded videos/audio

3. **Check metadata**
   - Add title, author in PDF properties (optional)
   - Better organization in Library

### During Upload

1. **Don't close browser tab** while processing
2. **Wait for completion** before uploading more
3. **Check progress** - green checkmark means success
4. **Note any errors** for troubleshooting

### After Upload

1. **Verify in Library** - document should appear
2. **Check content** - click to view extracted text
3. **Explore pathways** - see neural connections
4. **Search within document** - test text extraction quality

## Advanced Features

### Batch Upload (Multiple PDFs)

1. Select multiple PDF files at once
2. They'll process sequentially
3. Progress shown for each file
4. All added to Library when complete

**Tip:** Upload similar documents together for better knowledge graph connections

### Understanding Extracted Metadata

**What's extracted:**
```javascript
{
  title: "Research on Neural Networks",    // From PDF metadata or filename
  author: "Dr. Jane Smith",                 // From PDF metadata
  pageCount: 45,                            // Total pages
  creationDate: "2024-03-15",              // When PDF was created
  producer: "LaTeX with hyperref",         // PDF creation tool
  subject: "Machine Learning",             // PDF subject field
  keywords: "neural, AI, learning"         // PDF keywords
}
```

**How to view metadata:**
1. Click document in Library
2. Expand "Details" panel
3. View all extracted information

### Progress Tracking

**Visual indicators:**
- **Blue progress bar**: Upload in progress
- **Animated spinner**: Text extraction
- **Percentage display**: Neural processing
- **Green checkmark**: Complete
- **Red X**: Error occurred

**Console logging** (for developers):
```javascript
// Open browser console (F12) to see:
PDF extracted: 45 pages
Processing chunks: 12 created
Pathways created: 8
Entities extracted: 67
```

## Tips for Best Results

### 1. Choose Quality PDFs

**Good:**
- Text-based PDFs from Word, LaTeX
- Published papers (arXiv, journals)
- Professional documentation
- eBooks with text

**Avoid:**
- Low-quality scans
- Image-only PDFs
- Password-protected files
- Corrupted downloads

### 2. Optimize Before Upload

**Reduce file size:**
- Remove cover pages if not needed
- Delete blank pages
- Compress images
- Remove annotations/forms

**Improve extraction:**
- Use PDFs with embedded fonts
- Avoid purely graphical content
- Ensure text is selectable

### 3. Organize Your Library

**Use meaningful titles:**
- Edit filename before upload if needed
- Use consistent naming convention
- Include author/date in title

**Upload related documents together:**
- Better knowledge graph connections
- Easier to find related content
- More powerful search results

### 4. Monitor Processing

**Check for:**
- Successful completion (green checkmark)
- Correct page count
- Reasonable processing time
- No error messages

**If something seems wrong:**
- Check browser console
- Look for error notifications
- Try re-uploading
- Check server logs

## What Happens After Upload

### 1. Document Appears in Library

- Listed with title and metadata
- Shows processing status
- Clickable to view content

### 2. Neural Processing Completes

- Text chunked into sections
- Neural pathways created
- Entities extracted
- Knowledge graph updated

### 3. Content Becomes Searchable

- Full-text search across all PDFs
- Semantic search with embeddings
- Filter by type, author, date

### 4. Relationships Discovered

- Connections to other documents
- Shared concepts and entities
- Knowledge graph visualization

## Getting Help

### Documentation

- **Implementation Details**: `/docs/features/PDF-TEXT-EXTRACTION.md`
- **API Reference**: `http://localhost:8000/docs`
- **Test Examples**: `/tests/pdf/`

### Support Channels

- **Slack**: #synapse-support
- **Issues**: Create in Plane (SYNAP-55)
- **Documentation**: `/docs/user-guides/`

### Reporting Problems

When reporting upload issues, include:
1. PDF file size
2. Page count
3. Error message (exact text)
4. Browser console output
5. Processing stage where error occurred

**Example bug report:**
```
Title: Upload fails at "Extracting" stage
PDF: 25MB, 150 pages
Browser: Chrome 120
Error: "Worker failed to load"
Console: [see attached screenshot]
```

## Future Features

### Coming Soon

- **OCR Support**: Extract text from scanned PDFs
- **Table Extraction**: Preserve table structure
- **Image Extraction**: Process embedded images
- **Annotation Import**: Import PDF highlights/notes
- **Streaming Upload**: Faster large file uploads
- **Resume Interrupted Uploads**: Continue where you left off

### Planned Enhancements

- **PDF Preview**: View PDF before extracting
- **Selective Extraction**: Choose which pages to process
- **Metadata Editing**: Edit title/author after upload
- **Batch Metadata**: Apply metadata to multiple files
- **Upload Queue**: See all pending uploads

---

**Last Updated**: 2025-10-01
**Version**: 1.0
**Status**: Production Ready

**Questions?** Check `/docs/features/PDF-TEXT-EXTRACTION.md` for technical details.
