# PDF Extraction Testing Guide

## Quick Start Testing

### Prerequisites
1. NeuroGarden development server running:
   ```bash
   cd src/neurogarden
   npm run dev
   ```

2. Backend API running (if testing full integration):
   ```bash
   cd /home/chris/dev/projects/claude/synapse
   python3 src/api/neural_standalone.py
   ```

### Simple Browser Test

1. **Open NeuroGarden**: Navigate to `http://localhost:5173`

2. **Go to Upload Page**: Click "Upload" in navigation

3. **Select PDF File**:
   - Use the test PDF: `/NeuroGarden - Home.pdf` (in repository root)
   - Or any PDF file you have available

4. **Upload and Monitor**:
   - Watch the console (F12 → Console tab)
   - Should see: "PDF extracted: X pages"
   - Watch processing stages: uploading → extracting → processing → complete

5. **Expected Results**:
   - ✅ No errors in console
   - ✅ "PDF extracted: X pages" log message
   - ✅ Upload completes successfully
   - ✅ Redirect to Library page

## Detailed Test Cases

### Test Case 1: Small PDF with Text
**File**: `/NeuroGarden - Home.pdf` or any small PDF (< 1MB)

**Steps**:
1. Open NeuroGarden upload page
2. Select small PDF file
3. Click "Upload Files"
4. Observe processing stages

**Expected Results**:
- ✅ File appears in selected files list
- ✅ Upload progress shows 4 stages
- ✅ Console shows "PDF extracted: N pages"
- ✅ No errors in console
- ✅ Redirect to library after completion

**Console Output**:
```
[ApiClient] Request: POST http://localhost:8080/content/upload
PDF extracted: 5 pages
[ContentStore] API Response: {...}
```

### Test Case 2: PDF with Metadata
**File**: Professional PDF with title, author, etc.

**Steps**:
1. Select PDF with metadata (e.g., book, report)
2. Open browser console
3. Add console.log in extractPdfText to see metadata
4. Upload file

**Expected Results**:
- ✅ Metadata extracted (title, author, etc.)
- ✅ All metadata fields populated
- ✅ Console shows extracted metadata object

**Console Output**:
```javascript
{
  title: "Document Title",
  author: "Author Name",
  pageCount: 25,
  subject: "Document Subject",
  keywords: "keyword1, keyword2"
}
```

### Test Case 3: PDF without Metadata
**File**: PDF created by scanning or simple conversion

**Steps**:
1. Select PDF with minimal/no metadata
2. Upload file

**Expected Results**:
- ✅ Title defaults to filename
- ✅ Author defaults to "Unknown"
- ✅ Text still extracted correctly
- ✅ Upload succeeds

### Test Case 4: Large PDF
**File**: PDF > 10MB with many pages

**Steps**:
1. Select large PDF file
2. Upload and monitor performance

**Expected Results**:
- ✅ Extraction takes 5-15 seconds
- ✅ Progress indicator shows extracting stage longer
- ✅ No memory errors
- ✅ Upload completes successfully

**Note**: May need to increase timeout on mobile devices

### Test Case 5: Corrupted PDF (Error Handling)
**File**: Intentionally corrupted PDF or incomplete download

**Steps**:
1. Create corrupted PDF (truncate a valid PDF file)
2. Try to upload

**Expected Results**:
- ✅ Console shows "PDF extraction failed: ..."
- ✅ Alert shown to user
- ✅ Upload continues without extracted text
- ✅ Backend may have fallback extraction

**Console Output**:
```
PDF extraction failed: Error: Invalid PDF structure
```

### Test Case 6: Image-only PDF (No Text)
**File**: Scanned document with no OCR

**Steps**:
1. Select image-only PDF
2. Upload

**Expected Results**:
- ✅ Extraction succeeds
- ✅ Extracted text is empty or minimal
- ✅ Upload completes
- ✅ Backend should handle empty text gracefully

## Manual Testing Checklist

### Frontend Testing

- [ ] PDF file appears in accepted file types (.pdf)
- [ ] File selection works (click or drag-drop)
- [ ] Multiple PDFs can be queued
- [ ] File list shows PDF files correctly
- [ ] File extension shows "PDF"
- [ ] Remove file button works
- [ ] Clear all files works

### Extraction Testing

- [ ] PDF.js worker loads without errors
- [ ] Small PDF extraction completes in < 1 second
- [ ] Medium PDF extraction completes in 1-5 seconds
- [ ] Large PDF extraction completes without crash
- [ ] Metadata extracted correctly
- [ ] Text extracted from all pages
- [ ] Page breaks preserved (double newline)
- [ ] Console shows "PDF extracted: X pages"

### Upload Flow Testing

- [ ] Processing stages show correct order
- [ ] Progress bar advances correctly
- [ ] Current file name displays
- [ ] Stage indicators animate properly
- [ ] Upload completes successfully
- [ ] Redirect to library happens
- [ ] No JavaScript errors in console

### Error Handling Testing

- [ ] Corrupted PDF shows error message
- [ ] Error doesn't crash application
- [ ] Upload continues after extraction failure
- [ ] User receives feedback on failure
- [ ] Console logs error details

### Backend Integration Testing

- [ ] Metadata sent in upload request
- [ ] extractedText included in metadata
- [ ] Backend receives and processes content
- [ ] Content appears in library
- [ ] Neural processing handles PDF text
- [ ] Database stores PDF metadata

## Browser Console Testing

### Enable Verbose Logging

Add this to UploadView.vue temporarily:

```javascript
async function extractPdfText(file) {
  console.log('📄 Starting PDF extraction:', file.name)

  try {
    const arrayBuffer = await file.arrayBuffer()
    console.log('✅ ArrayBuffer loaded:', arrayBuffer.byteLength, 'bytes')

    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    console.log('✅ PDF loaded:', pdf.numPages, 'pages')

    const metadata = await pdf.getMetadata()
    console.log('✅ Metadata:', metadata.info)

    // ... rest of extraction

    console.log('✅ Extraction complete:', {
      textLength: fullText.length,
      pageCount: numPages,
      metadata: result.metadata
    })

    return result
  } catch (error) {
    console.error('❌ PDF extraction error:', error)
    throw error
  }
}
```

### Expected Console Output

```
📄 Starting PDF extraction: NeuroGarden - Home.pdf
✅ ArrayBuffer loaded: 245678 bytes
✅ PDF loaded: 5 pages
✅ Metadata: {Title: "NeuroGarden", Author: "System", ...}
✅ Extraction complete: {textLength: 1234, pageCount: 5, ...}
[ApiClient] Request: POST http://localhost:8080/content/upload
PDF extracted: 5 pages
```

## Performance Testing

### Measure Extraction Time

```javascript
async function extractPdfText(file) {
  const startTime = performance.now()

  try {
    // ... extraction code ...

    const endTime = performance.now()
    const durationMs = endTime - startTime
    console.log(`⏱️ Extraction took ${durationMs.toFixed(0)}ms`)

    return result
  } catch (error) {
    // ...
  }
}
```

### Performance Benchmarks

| PDF Size | Pages | Expected Time | Acceptable Range |
|----------|-------|---------------|------------------|
| < 1 MB | 1-10 | < 1 sec | 0.5 - 2 sec |
| 1-5 MB | 10-50 | 1-3 sec | 1 - 5 sec |
| 5-10 MB | 50-100 | 3-7 sec | 3 - 10 sec |
| > 10 MB | 100+ | 7-15 sec | 7 - 20 sec |

## Integration Testing

### Full End-to-End Test

1. **Start Backend**:
   ```bash
   cd /home/chris/dev/projects/claude/synapse
   python3 src/api/neural_standalone.py
   ```

2. **Start Frontend**:
   ```bash
   cd src/neurogarden
   npm run dev
   ```

3. **Upload PDF**:
   - Open http://localhost:5173
   - Navigate to Upload
   - Select PDF file
   - Upload

4. **Verify in Library**:
   - Check content appears in library
   - Click to view document
   - Verify content is readable
   - Check metadata displays correctly

5. **Verify in Backend**:
   - Check console logs from neural_standalone.py
   - Verify processing completed
   - Check database for stored content

### API Testing with curl

```bash
# Create a test upload
curl -X POST http://localhost:8080/content/upload \
  -F "file=@/path/to/test.pdf" \
  -F 'metadata={"extractedText":"Test content","title":"Test PDF","pageCount":5}'

# Check processing status
curl http://localhost:8080/processing/{content_id}/status

# Get content
curl http://localhost:8080/content/{content_id}
```

## Troubleshooting

### Common Issues

**Issue**: "Failed to load PDF worker"
- **Solution**: Check pdf.worker.mjs path in configuration
- **Solution**: Clear browser cache and reload

**Issue**: "PDF extraction failed: Invalid PDF structure"
- **Cause**: Corrupted or incomplete PDF file
- **Solution**: Try a different PDF file

**Issue**: Long extraction time (> 30 seconds)
- **Cause**: Very large PDF or slow device
- **Solution**: Expected for large PDFs, wait for completion

**Issue**: "Upload failed" after extraction succeeds
- **Cause**: Backend not running or not accepting metadata
- **Solution**: Start backend server, check API endpoint

**Issue**: Memory error on mobile
- **Cause**: Large PDF exceeding device memory
- **Solution**: Try smaller PDF or desktop browser

## Next Steps After Testing

### If Tests Pass ✅
1. Mark feature as complete
2. Deploy to testing environment
3. Gather user feedback
4. Plan enhancements (OCR, password support)

### If Tests Fail ❌
1. Review console errors
2. Check network requests (Network tab)
3. Verify backend is running
4. Check API endpoint compatibility
5. Test with different PDF files
6. Review implementation code

## Test Results Template

```markdown
# PDF Extraction Test Results

**Date**: 2025-01-30
**Tester**: [Your name]
**Environment**:
- Browser: Chrome 121
- OS: Ubuntu 22.04
- Node: 20.19.0

## Test Results

| Test Case | Status | Notes |
|-----------|--------|-------|
| Small PDF | ✅ Pass | 0.8s extraction |
| Large PDF | ✅ Pass | 12s extraction |
| Metadata | ✅ Pass | All fields extracted |
| Error handling | ✅ Pass | Alert shown |
| Backend integration | ⏳ Pending | Backend not started |

## Issues Found

1. [Issue description]
   - Severity: High/Medium/Low
   - Steps to reproduce
   - Expected vs actual behavior

## Recommendations

- [Recommendation 1]
- [Recommendation 2]
```

---

**Ready to test!** Start with Test Case 1 (small PDF) and work through the checklist.
