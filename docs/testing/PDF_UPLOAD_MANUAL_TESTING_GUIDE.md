# PDF Upload Workflow - Manual Testing Guide

**Version**: 1.0
**Last Updated**: October 1, 2025
**Status**: Production Ready (85/100)

---

## Table of Contents

1. [Prerequisites Check](#1-prerequisites-check)
2. [Test Scenarios](#2-test-scenarios)
3. [What to Verify](#3-what-to-verify)
4. [Expected Results](#4-expected-results)
5. [Test Data](#5-test-data)
6. [Troubleshooting](#6-troubleshooting)

---

## 1. Prerequisites Check

### 1.1 Required Services

Before testing, verify all services are running:

```bash
# Check Docker containers
docker ps

# Expected services:
# - synapse-postgres-1     (Port 5432)
# - synapse-redis-1        (Port 6381)
# - synapse-neo4j-1        (Port 7687, 7474)
# - synapse-qdrant-1       (Port 6337)
# - synapse-cortex-1       (Port 8000)
# - synapse-neurogarden-1  (Port 5173)
```

**If services are not running:**
```bash
# Start all services
docker-compose up -d

# Or use production setup
docker-compose -f docker-compose.prod.yml up -d

# Check service logs
docker-compose logs -f cortex      # Backend API
docker-compose logs -f neurogarden # Frontend UI
```

### 1.2 Database Connections

**Verify PostgreSQL:**
```bash
docker exec -it synapse-postgres-1 psql -U cortex -d synapse -c "SELECT COUNT(*) FROM documents;"
```
Expected: Connection successful, returns count (0 or more)

**Verify Redis:**
```bash
docker exec -it synapse-redis-1 redis-cli -a redis_prod_secure_2025 PING
```
Expected: `PONG`

**Verify Neo4j:**
```bash
# Open Neo4j Browser at http://localhost:7474
# Username: neo4j
# Password: neo4j_prod_secure_2025
```

**Verify Qdrant:**
```bash
curl http://localhost:6337/collections
```
Expected: JSON response with collections list

### 1.3 File Upload Limits

Check configured file size limits:

**Frontend Config** (`src/neurogarden/src/views/UploadView.vue`):
- Accepted formats: `.pdf`, `.txt`, `.md`, `.docx`, `.epub`
- No hardcoded size limit in UI

**Backend Config** (check in `.env`):
```bash
grep -E "MAX_FILE_SIZE|UPLOAD_LIMIT" .env
```
Expected: 50MB default limit (configurable)

**Test with:**
```bash
# Create a test file at size limit
dd if=/dev/zero of=test-50mb.pdf bs=1M count=50
```

### 1.4 Access URLs

Verify you can access:
- **NeuroGarden UI**: http://localhost:5173
- **Cortex API**: http://localhost:8000/health
- **API Documentation**: http://localhost:8000/docs

---

## 2. Test Scenarios

### Scenario 1: Small PDF Upload (1-10 pages)

**Test File**: Academic paper, article, or simple document
**Expected Processing Time**: 2-5 seconds

**Steps:**
1. Navigate to http://localhost:5173/upload
2. Click "Select Files" or drag-and-drop a small PDF
3. Verify file appears in "Selected Files" list
4. Check file size displays correctly
5. Click "Upload Files" button
6. Observe processing stages:
   - 📤 **Uploading...** (~200ms)
   - 📄 **Extracting text...** (~1-3s)
   - 🧠 **Neural processing...** (~1-2s)
   - ✅ **Complete!** (500ms pause)
7. Verify automatic redirect to Library page
8. Check document appears in library grid

**What to Check:**
- ✅ Progress bar animates smoothly (0% → 100%)
- ✅ Stage indicators update in correct order
- ✅ No console errors in browser DevTools (F12)
- ✅ Processing completes in <5 seconds
- ✅ Page count displays correctly in library

---

### Scenario 2: Medium PDF Upload (50 pages)

**Test File**: Technical manual, e-book chapter, research paper
**Expected Processing Time**: 5-15 seconds

**Steps:**
1. Upload a 50-page PDF (5-10MB)
2. Monitor processing stages more carefully
3. Check browser memory usage (DevTools → Memory)
4. Verify no UI freezing during extraction
5. Check final document displays all pages

**Performance Checks:**
- ✅ UI remains responsive during upload
- ✅ Progress updates smoothly (no jumps)
- ✅ Memory usage stays reasonable (<100MB increase)
- ✅ Processing time within 5-15s range

---

### Scenario 3: Large PDF Upload (100+ pages)

**Test File**: Technical book, comprehensive manual
**Expected Processing Time**: 20-45 seconds

**Steps:**
1. Upload a 100+ page PDF (10-20MB)
2. Watch for any timeout errors
3. Monitor backend logs:
   ```bash
   docker-compose logs -f cortex
   ```
4. Verify complete text extraction
5. Check neural pathway creation in library

**Stress Test:**
- ✅ No timeout errors (<60s total)
- ✅ Backend logs show progress
- ✅ All pages extracted successfully
- ✅ Neural pathways created

---

### Scenario 4: Encrypted PDF (Should Fail Gracefully)

**Test File**: Password-protected PDF

**Steps:**
1. Try uploading an encrypted/password-protected PDF
2. Verify graceful error handling

**Expected Behavior:**
- ❌ Extraction fails with clear error message
- ⚠️ User sees notification: "Failed to extract PDF text"
- ✅ Upload can continue (backend fallback may process)
- ✅ No browser crash or UI freeze

**Error Message Examples:**
```
"PDF extraction failed: Document is encrypted"
"Failed to extract PDF text: Password required"
```

---

### Scenario 5: Corrupted PDF (Should Show Error)

**Test File**: Truncated or malformed PDF file

**Create Test File:**
```bash
# Create corrupted PDF
echo "This is not a real PDF" > corrupted.pdf
```

**Steps:**
1. Upload the corrupted file
2. Verify error handling

**Expected Behavior:**
- ❌ Extraction fails with error
- ⚠️ User sees error notification
- ✅ Can retry or upload different file
- ✅ Application remains stable

---

### Scenario 6: Multiple Files Upload

**Test Files**: 3-5 PDFs of varying sizes

**Steps:**
1. Select multiple PDFs at once
2. Verify all appear in file list
3. Remove one file from list (click X)
4. Upload remaining files
5. Watch batch processing

**What to Check:**
- ✅ Progress shows correct file count (e.g., "2/4")
- ✅ Each file processes sequentially
- ✅ Overall progress updates correctly
- ✅ All files appear in library after completion

---

### Scenario 7: Unsupported File Type

**Test File**: `.docx`, `.jpg`, or other non-PDF

**Steps:**
1. Try uploading unsupported file type
2. Check if file picker allows selection
3. Verify error message if uploaded

**Expected Behavior:**
- File picker may allow selection (accepts .docx, .epub, .txt, .md)
- Backend may reject or handle gracefully
- Clear error message displayed

---

## 3. What to Verify

### 3.1 Frontend UI Indicators

**During Upload:**
- [ ] **Progress Bar**: Animates smoothly from 0% to 100%
- [ ] **Stage Indicator**: Shows correct emoji and text
  - 📤 Uploading...
  - 📄 Extracting text...
  - 🧠 Neural processing...
  - ✅ Complete!
- [ ] **Current File Name**: Displays being processed
- [ ] **Spinner Animation**: Smooth rotation (no jank)

**After Upload:**
- [ ] **Automatic Redirect**: Goes to /library after 1s delay
- [ ] **Library Grid**: Shows uploaded document
- [ ] **Thumbnail**: Displays (if available)
- [ ] **Metadata**: Title, author, page count visible

### 3.2 Backend Processing

**Check Cortex API Logs:**
```bash
docker-compose logs -f cortex | grep -E "upload|ingest|extract"
```

**Look For:**
- [ ] Upload received log
- [ ] PDF extraction start
- [ ] Page count logged
- [ ] Text extraction complete
- [ ] Neural API called
- [ ] Document saved to database

**Example Log Sequence:**
```
INFO: POST /api/content/upload - 200 OK
INFO: Extracting PDF: example.pdf (15 pages)
INFO: PDF extracted: 15 pages, 12,543 characters
INFO: Neural processing started for document 123e4567-e89b-12d3-a456-426614174000
INFO: Document saved: example.pdf
```

### 3.3 Database Verification

**PostgreSQL - Check Documents:**
```bash
docker exec -it synapse-postgres-1 psql -U cortex -d synapse

# Inside psql:
SELECT id, title, content_type, page_count, created_at
FROM documents
ORDER BY created_at DESC
LIMIT 5;
```

Expected columns:
- `id`: UUID
- `title`: Extracted or filename
- `content_type`: "application/pdf"
- `page_count`: Number of pages
- `created_at`: Recent timestamp

**Neo4j - Check Neural Pathways:**
```bash
# Open Neo4j Browser: http://localhost:7474
# Run Cypher query:

MATCH (d:Document)-[r:HAS_PATHWAY]->(p:Pathway)
WHERE d.created_at > datetime() - duration('PT1H')
RETURN d.title, count(p) as pathway_count
ORDER BY d.created_at DESC
LIMIT 5;
```

Expected: Document node with relationships to Pathway nodes

**Qdrant - Check Embeddings:**
```bash
curl http://localhost:6337/collections/document_embeddings/points \
  -H "Content-Type: application/json" \
  -d '{"limit": 5, "with_payload": true}'
```

Expected: Vector embeddings for document chunks

### 3.4 Library Display State

**In Library View:**
- [ ] **Document Card**: Shows in grid
- [ ] **Title**: Displays correctly (extracted or filename)
- [ ] **Author**: Shows if extracted from PDF metadata
- [ ] **Page Count**: Displays "X pages"
- [ ] **Upload Date**: Shows relative time ("2 minutes ago")
- [ ] **Processing Status**: Shows "Processed" or green checkmark
- [ ] **Thumbnail**: Generated if available
- [ ] **Click Handler**: Opens document viewer (if implemented)

**Check Statistics Panel:**
- [ ] Total documents count increased
- [ ] Processing status updated
- [ ] Neural pathways count updated (if displayed)

---

## 4. Expected Results

### 4.1 Performance Benchmarks

| PDF Size | Pages | Expected Time | Max Acceptable |
|----------|-------|---------------|----------------|
| **Small** | 1-10 | 2-5s | <10s |
| **Medium** | 50 | 5-15s | <20s |
| **Large** | 100-200 | 20-45s | <60s |

**API Response Times:**
- Upload endpoint: <500ms
- Extract text: Variable (depends on pages)
- Neural processing: <200ms per page

**UI Performance:**
- FPS: 60 FPS sustained
- Memory increase: <100MB during processing
- No UI freezing or janky animations

### 4.2 Text Extraction Quality

**For Test PDFs, verify:**
- [ ] **Page Count**: Matches actual PDF pages
- [ ] **Text Accuracy**: Sample text matches PDF content
- [ ] **Metadata**: Title, author, dates extracted
- [ ] **Page Order**: Sequential text extraction
- [ ] **Special Characters**: Unicode/symbols preserved

**Check Extracted Text:**
```bash
# Query PostgreSQL for extracted text
docker exec -it synapse-postgres-1 psql -U cortex -d synapse

SELECT title,
       length(extracted_text) as text_length,
       LEFT(extracted_text, 200) as sample
FROM documents
WHERE content_type = 'application/pdf'
ORDER BY created_at DESC
LIMIT 1;
```

### 4.3 Neural Pathway Creation

**Verify Neural Processing:**
```bash
# Check Neo4j pathways
# Neo4j Browser: http://localhost:7474

MATCH (d:Document {title: 'your-pdf-name.pdf'})-[:HAS_PATHWAY]->(p:Pathway)
RETURN p.pathway_type, p.strength, p.decay_rate
LIMIT 10;
```

**Expected Pathway Types:**
- `temporal_decay`: Time-based pathway
- `usage_decay`: Usage-based pathway
- `semantic_decay`: Meaning-based pathway
- `confidence_decay`: Confidence-based pathway

**Pathway Properties:**
- `strength`: 0.0 - 1.0
- `decay_rate`: 0.01 (temporal), varies for others
- `created_at`: Recent timestamp

---

## 5. Test Data

### 5.1 Sample PDFs to Use

**Small PDFs (1-10 pages):**
1. **Academic Article**: https://arxiv.org/pdf/1706.03762.pdf (Attention Is All You Need - 15 pages)
2. **RFC Document**: https://www.rfc-editor.org/rfc/rfc1945.pdf (HTTP/1.0 - 60 pages, but test first 10)
3. **User Manual**: Search for "sample PDF manual" online
4. **Invoice/Receipt**: Generate from online tools

**Medium PDFs (30-50 pages):**
1. **Technical Report**: Government or research reports
2. **White Paper**: Technology white papers (AWS, Azure, etc.)
3. **E-book Chapter**: Public domain e-books from Project Gutenberg

**Large PDFs (100+ pages):**
1. **Book**: Public domain books (Pride & Prejudice, Moby Dick)
2. **Technical Manual**: Open-source software documentation
3. **Research Compilation**: Combined research papers

### 5.2 Where to Find Test PDFs

**If No Sample PDFs Available:**

1. **Project Gutenberg** (Public domain books):
   - https://www.gutenberg.org/
   - Download EPUB, convert to PDF if needed

2. **arXiv** (Academic papers):
   - https://arxiv.org/
   - Search any topic, download PDF

3. **Government Documents**:
   - https://www.usa.gov/government-publications
   - Free, well-formatted PDFs

4. **Create Your Own**:
   ```bash
   # Install pandoc
   sudo apt-get install pandoc texlive

   # Convert markdown to PDF
   echo "# Test Document\n\nThis is a test PDF with multiple pages.\n\n$(seq 1 100 | sed 's/^/Page /g' | sed 's/$/ content here/g')" > test.md
   pandoc test.md -o test.pdf
   ```

### 5.3 Special Test Cases

**Encrypted PDF:**
```bash
# Create password-protected PDF (requires pdftk)
pdftk input.pdf output encrypted.pdf user_pw password123
```

**Corrupted PDF:**
```bash
# Truncate a valid PDF
head -c 1000 valid.pdf > corrupted.pdf
```

**Empty PDF:**
```bash
# Create minimal valid PDF with no text
echo "%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj
xref
0 3
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
trailer<</Size 3/Root 1 0 R>>
startxref
108
%%EOF" > empty.pdf
```

**Large Text PDF** (stress test):
```bash
# Create 500-page PDF programmatically
# Use Python script with reportlab or similar
```

---

## 6. Troubleshooting

### 6.1 Common Issues

**❌ "Upload Failed" Error**

**Possible Causes:**
- Backend service not running
- Database connection failed
- File size exceeds limit
- Network timeout

**Debug Steps:**
```bash
# Check backend health
curl http://localhost:8000/health

# Check backend logs
docker-compose logs cortex | tail -50

# Check database connection
docker exec -it synapse-postgres-1 psql -U cortex -d synapse -c "SELECT 1;"

# Check file size limit
ls -lh your-file.pdf
```

**❌ "PDF Extraction Failed" Error**

**Possible Causes:**
- Encrypted/password-protected PDF
- Corrupted PDF file
- Unsupported PDF version
- PDF.js library issue

**Debug Steps:**
```bash
# Check browser console (F12)
# Look for PDF.js errors

# Test PDF manually with pypdf
docker exec -it synapse-cortex-1 python3 -c "
from pypdf import PdfReader
reader = PdfReader('/path/to/test.pdf')
print(f'Pages: {len(reader.pages)}')
"

# Try different PDF version
pdftk input.pdf output output-v1.4.pdf pdf_version 1.4
```

**❌ Processing Hangs/Never Completes**

**Possible Causes:**
- Neural API not responding
- Database deadlock
- Memory exhaustion
- Infinite loop in processing

**Debug Steps:**
```bash
# Check all services
docker-compose ps

# Check memory usage
docker stats

# Restart stuck services
docker-compose restart cortex

# Check for deadlocks in PostgreSQL
docker exec -it synapse-postgres-1 psql -U cortex -d synapse -c "
SELECT pid, query, state, wait_event
FROM pg_stat_activity
WHERE state != 'idle';"
```

**❌ Document Not Appearing in Library**

**Possible Causes:**
- Database write failed
- Frontend cache not refreshed
- WebSocket disconnect
- Query filter excluding document

**Debug Steps:**
```bash
# Check if document in database
docker exec -it synapse-postgres-1 psql -U cortex -d synapse -c "
SELECT id, title, created_at
FROM documents
ORDER BY created_at DESC
LIMIT 5;"

# Force frontend refresh
# Hard reload: Ctrl+Shift+R (Linux/Windows) or Cmd+Shift+R (Mac)

# Check browser network tab for API calls
# Should see: GET /api/content/library
```

### 6.2 Performance Issues

**Slow Upload (>60s for 100 pages)**

**Optimization Steps:**
```bash
# Check CPU usage
docker stats synapse-cortex-1

# Check database indexes
docker exec -it synapse-postgres-1 psql -U cortex -d synapse -c "
SELECT schemaname, tablename, indexname
FROM pg_indexes
WHERE tablename IN ('documents', 'chunks');"

# Increase worker threads (if applicable)
# Edit docker-compose.yml, add:
# environment:
#   - WORKERS=4
```

**High Memory Usage**

**Mitigation:**
```bash
# Set memory limits in docker-compose.yml
# cortex:
#   mem_limit: 2g
#   mem_reservation: 1g

# Clear Redis cache
docker exec -it synapse-redis-1 redis-cli -a redis_prod_secure_2025 FLUSHDB

# Compact Qdrant
curl -X POST http://localhost:6337/collections/document_embeddings/optimize
```

### 6.3 Getting Help

**Log Collection:**
```bash
# Collect all relevant logs
docker-compose logs cortex > cortex.log
docker-compose logs neurogarden > neurogarden.log
docker-compose logs postgres > postgres.log

# Browser console logs
# F12 → Console → Right-click → Save As
```

**System Information:**
```bash
# Docker version
docker --version
docker-compose --version

# Container status
docker-compose ps

# Disk space
df -h

# Memory
free -h
```

**Report Issues:**
- GitHub Issues: [Project Repository]
- Slack: #synapse-support
- Plane: Create issue in SYNAP project

---

## Quick Reference

### Minimum Test Checklist

- [ ] Services running (docker-compose ps)
- [ ] Upload small PDF (<10 pages)
- [ ] Verify progress indicators
- [ ] Check library display
- [ ] Verify page count correct
- [ ] Upload medium PDF (50 pages)
- [ ] Check processing time <15s
- [ ] Test encrypted PDF (graceful error)
- [ ] Test multiple file upload
- [ ] Verify database entries
- [ ] Check neural pathways created

### Key URLs

- Frontend: http://localhost:5173/upload
- Library: http://localhost:5173/library
- API Docs: http://localhost:8000/docs
- Neo4j: http://localhost:7474
- Qdrant: http://localhost:6337/dashboard

### Key Commands

```bash
# Start system
docker-compose up -d

# Check logs
docker-compose logs -f cortex

# Check database
docker exec -it synapse-postgres-1 psql -U cortex -d synapse

# Restart service
docker-compose restart cortex

# Stop system
docker-compose down
```

---

**Testing Complete!** 🎉

If all scenarios pass, the PDF upload workflow is production-ready at **85/100** quality level.
