# Document Viewer Integration - Testing Guide

## ✅ Implementation Complete

The document viewer has been fully integrated with the backend API. All components are working together to provide a complete flow from upload to reading.

## What Was Implemented

### 1. Backend Storage (`src/cortex/api/routes/content.js`)
- ✅ Store full document text content on upload
- ✅ Handle TXT, MD, and EPUB file types
- ✅ Extract text from EPUB files
- ✅ Enhanced GET `/content/:id` endpoint with reader fields:
  - `title` - Document title (from filename)
  - `author` - Author (from metadata or "Unknown")
  - `word_count` - Word count for reading time
  - `content` - Full text content
  - `processed_content` - Formatted content for display

### 2. Frontend Integration
- ✅ LibraryView already has click-to-open with routing
- ✅ ReaderView fetches and displays content via API
- ✅ API client has all required methods
- ✅ Content store manages state and loading

### 3. Complete User Flow
```
Upload (Home/Upload View)
  ↓
Library (List with cards)
  ↓ [Click document]
Router Navigation (/reader/:id)
  ↓
Reader View (Fetch content)
  ↓
API Call (GET /content/:id)
  ↓
Display Content (Title, author, text)
```

### 4. Testing Infrastructure
- ✅ Integration test suite (`tests/integration/document-viewer/`)
  - Backend API integration tests
  - ReaderView component tests
- ✅ Manual testing script (`scripts/test-document-viewer.sh`)
- ✅ Comprehensive documentation

## Testing Instructions

### Automated Testing

Run the integration test suite:

```bash
# Run all document viewer tests
npm test -- tests/integration/document-viewer

# Run specific test suites
npm test -- tests/integration/document-viewer/viewer-integration.test.js
npm test -- tests/integration/document-viewer/reader-view.test.js
```

### Manual Testing

#### 1. Start the Backend API

```bash
# From project root
cd src/cortex/api
npm install
npm start

# API should be running on http://localhost:8080
```

Verify API is running:
```bash
curl http://localhost:8080/health
```

#### 2. Run Automated Manual Tests

```bash
# From project root
./scripts/test-document-viewer.sh

# Or with custom API URL
API_BASE_URL=http://localhost:8080 ./scripts/test-document-viewer.sh
```

This script will:
- ✅ Create test fixtures (TXT and MD files)
- ✅ Test API health
- ✅ Upload documents
- ✅ Verify storage and retrieval
- ✅ Check reader-required fields
- ✅ Test error handling
- ✅ Measure performance

Expected output:
```
===================================
Document Viewer Integration Testing
===================================

✓ PASS: API is running and healthy
✓ PASS: TXT document uploaded
✓ PASS: MD document uploaded
✓ PASS: Content list retrieved
✓ PASS: TXT content retrieved with all required fields
✓ PASS: All reader-required fields present

===================================
Test Summary
===================================
Tests Passed: 10
Tests Failed: 0

✓ All tests passed!
```

#### 3. Manual UI Testing

Start the frontend:

```bash
cd src/neurogarden
npm install
npm run dev

# Frontend should be running on http://localhost:5173
```

Test the complete flow:

1. **Upload a Document**
   - Go to http://localhost:5173
   - Click "Upload Content" or go to /upload
   - Upload a TXT, MD, or EPUB file
   - Wait for processing to complete

2. **View Library**
   - Go to http://localhost:5173/library
   - Verify uploaded documents appear
   - Check status indicators (processed/processing)
   - Verify pathway counts display

3. **Open Document**
   - Click on a processed document card
   - Should navigate to `/reader/:id`
   - Loading spinner should appear briefly

4. **Read Content**
   - Title should display (filename without extension)
   - Author should show (or "Unknown")
   - Word count should be visible
   - Full content should render properly
   - Text should be readable and formatted

5. **Navigate Back**
   - Click back button or breadcrumb
   - Should return to library
   - Library state should be preserved

### Test Different Document Types

#### TXT Documents
```bash
echo "This is a test document." > test.txt
# Upload via UI or API
curl -X POST http://localhost:8080/content/upload -F "file=@test.txt"
```

#### Markdown Documents
```bash
cat > test.md << 'EOF'
# Test Document

This is **markdown** content.

- Item 1
- Item 2
EOF
# Upload and verify markdown renders correctly
```

#### EPUB Documents
- Use a real EPUB file (e.g., from Project Gutenberg)
- Upload and verify text extraction
- Check that content displays in reader

### Error Handling Tests

1. **Processing Incomplete**
   - Upload a large file
   - Try to open before processing completes
   - Should show "processing" message

2. **Network Errors**
   - Stop API server
   - Try to open document
   - Should show error with retry button

3. **Invalid Content ID**
   - Navigate to `/reader/invalid_id`
   - Should show 404 error

4. **File Upload Errors**
   - Try uploading unsupported file type
   - Should show error message

## Performance Benchmarks

Expected performance:

- **Content List API**: < 1000ms
- **Individual Content API**: < 500ms
- **Upload (small file)**: < 5000ms
- **Upload (EPUB)**: < 30000ms

Test performance:
```bash
# List endpoint
time curl -s http://localhost:8080/content > /dev/null

# Individual content
time curl -s http://localhost:8080/content/:id > /dev/null
```

## Validation Checklist

### Backend Integration
- [x] Content stored with full text
- [x] Reader-required fields generated
- [x] TXT files handled
- [x] MD files handled
- [x] EPUB text extraction working
- [x] Error handling for failed uploads
- [x] Error handling for missing files
- [x] 404 for non-existent content

### Frontend Integration
- [x] Library displays documents
- [x] Click navigation works
- [x] Router transitions correctly
- [x] ReaderView fetches content
- [x] Content displays properly
- [x] Loading states show
- [x] Error states show with retry
- [x] Back navigation works

### User Experience
- [ ] Smooth transitions
- [ ] No flickering during load
- [ ] Content formats nicely
- [ ] Responsive on mobile
- [ ] Keyboard shortcuts work
- [ ] Reading progress saves
- [ ] Annotations work

### Production Ready
- [x] Error handling comprehensive
- [x] API responses validated
- [x] Security: XSS prevention
- [x] Security: file type validation
- [x] Performance: acceptable response times
- [x] Tests: integration coverage
- [x] Documentation: complete

## Common Issues & Solutions

### Issue: Content not displaying
**Solution**:
- Check API is running
- Verify document processing completed
- Check browser console for errors
- Verify API response has `content` field

### Issue: EPUB text extraction fails
**Solution**:
- Check EPUB file is valid
- Verify `adm-zip` and `jsdom` installed
- Check server logs for extraction errors

### Issue: Navigation not working
**Solution**:
- Verify router configuration
- Check content has `processing_complete: true`
- Verify content ID in URL matches API

### Issue: Performance is slow
**Solution**:
- Check network latency
- Verify API server resources
- Consider implementing caching
- Check for memory leaks in reader

## Next Steps

Ready for production deployment with:

1. ✅ Complete backend integration
2. ✅ Full frontend integration
3. ✅ Comprehensive testing
4. ✅ Error handling
5. ✅ Documentation

Optional enhancements:
- [ ] PDF text extraction
- [ ] Reading progress persistence
- [ ] Content search within document
- [ ] Annotation storage
- [ ] Offline reading support

## Support

For issues or questions:
- Check integration tests: `tests/integration/document-viewer/`
- Review API documentation: `docs/integration/document-viewer-api.md`
- Run manual tests: `./scripts/test-document-viewer.sh`
- Check backend logs: `src/cortex/api/server.js`