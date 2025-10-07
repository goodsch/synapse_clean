# Manual PDF Upload Test - Quick Instructions

## Test Status: Ready to Execute

### Prerequisites ✅
- [x] All Docker services running (8/8 healthy)
- [x] Database connections verified (PostgreSQL, Neo4j, Redis, Qdrant)
- [x] Test PDF downloaded: `attention-paper.pdf` (2.2 MB, 5 pages)

---

## Step-by-Step Test Procedure

### Step 1: Access Upload Page
```bash
# Open in browser:
http://localhost:5173/upload
```

**Expected Result:**
- Upload interface loads with drag-and-drop zone
- File type filters show PDF support
- No errors in browser console

---

### Step 2: Upload Test PDF

**File Location:**
```
/home/chris/dev/projects/claude/synapse/test-documents/attention-paper.pdf
```

**Actions:**
1. Drag the PDF file to the upload zone OR click to browse
2. Select `attention-paper.pdf`
3. Observe upload progress

**Expected Behavior:**
```
Phase 1: Upload (0-25%)
- Progress bar animates
- Status: "Uploading..."

Phase 2: Extract (25-50%)
- Client-side PDF.js extraction
- Status: "Extracting text..."

Phase 3: Process (50-100%)
- Backend neural processing
- Status: "Processing..."

Phase 4: Complete (100%)
- Status: "Complete!"
- Auto-redirect to library
```

**Timing Expectations:**
- Upload: < 1 second (local file)
- Extraction: 1-2 seconds (5 pages)
- Processing: 3-5 seconds (neural API)
- **Total: 5-8 seconds**

---

### Step 3: Verify in Library

**URL after redirect:**
```
http://localhost:5173/library
```

**Verify the following:**
1. **Document appears in library grid**
2. **Metadata displayed:**
   - Title: "Attention Is All You Need" (or filename)
   - Type: PDF icon
   - Page count: 5 pages
   - File size: 2.2 MB
   - Upload date: Today's date

3. **Click to open:** Document should open in reader view

---

### Step 4: Verify Processing in Databases

**PostgreSQL - Check document record:**
```bash
docker exec synapse-postgres psql -U cortex -d synapse \
  -c "SELECT title, file_type, page_count, status FROM documents ORDER BY created_at DESC LIMIT 1;"
```

**Expected Output:**
```
title                    | file_type | page_count | status
-------------------------+-----------+------------+---------
Attention Is All You Need| pdf       | 5          | completed
```

**Neo4j - Check knowledge graph:**
```bash
docker exec synapse-neo4j cypher-shell -u neo4j -p synapse \
  "MATCH (n) RETURN count(n) as total_nodes;"
```

**Expected:** Node count should increase (pathways created)

**Qdrant - Check vector embeddings:**
```bash
curl -s http://localhost:6333/collections | \
  jq -r '.result.collections[] | "\(.name): \(.points_count) points"'
```

**Expected:** Points added to `chunks`, `documents`, `concepts` collections

---

## Success Criteria ✅

### Functional Requirements:
- [ ] PDF uploads without errors
- [ ] Text extraction completes (5 pages)
- [ ] Progress indicator shows all phases
- [ ] Document appears in library
- [ ] Metadata displays correctly
- [ ] Reader opens PDF successfully

### Performance Requirements:
- [ ] Total processing time: < 10 seconds
- [ ] No browser console errors
- [ ] No backend API errors
- [ ] Database records created

### Data Integrity:
- [ ] PostgreSQL: Document record with status="completed"
- [ ] Neo4j: Knowledge pathways created
- [ ] Qdrant: Vector embeddings stored
- [ ] Redis: Session data cached (if applicable)

---

## Troubleshooting

### Issue: Upload Fails
**Check:**
1. Browser console for JavaScript errors
2. Network tab for API failures
3. Backend logs: `docker logs synapse-cortex-api`

### Issue: Extraction Hangs
**Check:**
1. PDF.js worker loaded correctly
2. File is valid PDF (already verified ✅)
3. Browser memory (5-page PDF is small, shouldn't be an issue)

### Issue: Processing Never Completes
**Check:**
1. Neural API status: `curl http://localhost:8001/health`
2. Background worker logs: `docker logs synapse-worker`
3. Database connections (already verified ✅)

### Issue: Document Not in Library
**Check:**
1. PostgreSQL for document record
2. Processing status in database
3. Frontend state management (Pinia store)

---

## Quick Verification Commands

```bash
# 1. Check latest document in database
docker exec synapse-postgres psql -U cortex -d synapse \
  -c "SELECT * FROM documents ORDER BY created_at DESC LIMIT 1;"

# 2. Check text content was extracted
docker exec synapse-postgres psql -U cortex -d synapse \
  -c "SELECT LENGTH(content) as content_length FROM content ORDER BY created_at DESC LIMIT 1;"

# 3. Check vector embeddings count
curl -s http://localhost:6333/collections/documents | jq '.result.points_count'

# 4. Check processing job status
docker exec synapse-postgres psql -U cortex -d synapse \
  -c "SELECT job_id, status, progress FROM processing_jobs ORDER BY created_at DESC LIMIT 1;"
```

---

## Test PDF Details

**File:** `attention-paper.pdf`
**Source:** https://arxiv.org/pdf/1706.03762.pdf
**Title:** "Attention Is All You Need"
**Authors:** Vaswani et al.
**Pages:** 5
**Size:** 2.2 MB
**Type:** Research paper (NLP/Transformers)

**Why This PDF:**
- Well-formatted academic paper
- Contains tables, equations, references
- Good test of text extraction quality
- Reasonable size for quick testing

---

## Next Steps After Success

1. ✅ Mark manual test as passed
2. Run automated test suite (unit, integration, E2E)
3. Generate test coverage report
4. Create final testing summary
5. Update SYNAP-55 with test results

---

**Test prepared:** 2025-10-02
**Test file ready:** `/home/chris/dev/projects/claude/synapse/test-documents/attention-paper.pdf`
**Systems verified:** All operational ✅
