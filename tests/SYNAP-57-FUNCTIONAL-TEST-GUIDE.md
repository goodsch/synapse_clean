# SYNAP-57: Search Functionality - Functional Test Guide

**Purpose**: Practical testing guide for validating search functionality works correctly.

**Last Updated**: 2025-09-30

---

## 🎯 Quick Test Summary

**Critical Tests (Must Pass)**:
- ✅ Can enter search query and see results
- ✅ Can paginate through results
- ✅ Can filter by document type
- ✅ Can click result to open document
- ✅ Empty search shows proper message

**Time Required**: 15-20 minutes for full manual testing

---

## 📋 1. Manual Test Procedures

### Test 1.1: Basic Search (Critical)

**Steps**:
1. Navigate to http://localhost:5173/search
2. Enter "test" in search box
3. Click search button or press Enter

**Expected Result**:
- Search results appear below
- Shows "X results for 'test'"
- Each result shows title, excerpt, document type
- Loading spinner shows briefly during search

**Pass Criteria**:
- Results load within 2 seconds
- Results match search query
- UI updates smoothly

**Actual Result**: _______________

---

### Test 1.2: Pagination (Critical)

**Pre-requisite**: Have >20 search results

**Steps**:
1. Search for common term (e.g., "the")
2. Scroll to bottom of results
3. Click "Next" or page 2
4. Verify new results load
5. Click "Previous"

**Expected Result**:
- New results load on page change
- Page number updates in URL (?page=2)
- Scroll returns to top of results
- "Previous" disabled on page 1
- "Next" disabled on last page

**Pass Criteria**:
- Pagination works without errors
- Results change between pages
- No duplicate results

**Actual Result**: _______________

---

### Test 1.3: Document Type Filter (Critical)

**Steps**:
1. Perform search with multiple results
2. Click "Filters" (mobile) or use sidebar (desktop)
3. Check "Text" document type
4. Apply filter

**Expected Result**:
- Results refresh to show only TXT files
- Filter count badge appears (e.g., "1 filter")
- URL updates with filter parameter
- Can clear filter to see all results again

**Pass Criteria**:
- Only filtered document types shown
- Clear filter returns all results
- Filter persists across pagination

**Actual Result**: _______________

---

### Test 1.4: Result Click Navigation (Critical)

**Steps**:
1. Search for any term
2. Click on first result card
3. Verify reader opens

**Expected Result**:
- Navigates to /reader/:id
- Document content displays
- Search query highlighting visible (if implemented)
- Back button returns to search

**Pass Criteria**:
- Click navigates correctly
- Document opens without errors
- Can return to search results

**Actual Result**: _______________

---

### Test 1.5: Empty Search Handling (Critical)

**Test A - No Query**:
1. Go to /search
2. Click search without entering text

**Expected Result**:
- Error message: "Please enter a search query"
- No API call made
- Search box highlighted in red

**Test B - No Results**:
1. Search for "xyzabc123impossible"

**Expected Result**:
- Shows "No results found for 'xyzabc123impossible'"
- Suggests checking spelling or trying different terms
- No error in console

**Pass Criteria**:
- Proper error messages shown
- UI handles edge cases gracefully

**Actual Result**: _______________

---

### Test 1.6: Search History (Enhancement)

**Steps**:
1. Perform 3-4 different searches
2. Click in search box
3. Check for history dropdown

**Expected Result**:
- Recent searches shown below input
- Can click to re-run search
- Can clear history

**Pass Criteria**:
- History persists across page refresh
- Most recent searches shown first

**Actual Result**: _______________

---

### Test 1.7: Mobile Responsive (Important)

**Steps**:
1. Resize browser to mobile width (375px)
2. Verify search interface
3. Click floating filter button
4. Apply mobile filters

**Expected Result**:
- Search bar full width
- Results stack vertically
- Floating filter button visible bottom-right
- Filter modal slides up from bottom

**Pass Criteria**:
- All features accessible on mobile
- Touch targets ≥44px
- No horizontal scrolling

**Actual Result**: _______________

---

## 🔧 2. API Smoke Tests

### Test 2.1: Basic Search API

**Command**:
```bash
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{
    "query": "test",
    "page": 1,
    "limit": 20
  }'
```

**Expected Response**:
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "id": "uuid",
        "title": "Document title",
        "excerpt": "...highlighted excerpt...",
        "type": "txt",
        "score": 0.95,
        "pathways_count": 5
      }
    ],
    "total": 42,
    "page": 1,
    "limit": 20
  }
}
```

**Pass Criteria**:
- HTTP 200 status
- Valid JSON response
- Contains results array
- Response time <500ms

**Actual Result**: _______________

---

### Test 2.2: Search with Filters API

**Command**:
```bash
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{
    "query": "test",
    "filters": {
      "types": ["txt", "md"],
      "tags": ["notes"]
    },
    "page": 1,
    "limit": 20
  }'
```

**Expected Response**:
- Only TXT and MD documents
- All results have "notes" tag
- Same structure as basic search

**Pass Criteria**:
- Filters applied correctly
- Results match filter criteria

**Actual Result**: _______________

---

### Test 2.3: Pagination API

**Commands**:
```bash
# Page 1
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{"query": "the", "page": 1, "limit": 10}'

# Page 2
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{"query": "the", "page": 2, "limit": 10}'
```

**Expected Response**:
- Page 1: results 1-10
- Page 2: results 11-20
- No duplicate results between pages
- Total count same on both pages

**Pass Criteria**:
- Different results per page
- Correct offset applied

**Actual Result**: _______________

---

### Test 2.4: Empty Query Validation

**Command**:
```bash
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{
    "query": "",
    "page": 1,
    "limit": 20
  }'
```

**Expected Response**:
```json
{
  "success": false,
  "error": "Query is required",
  "code": "INVALID_QUERY"
}
```

**Pass Criteria**:
- HTTP 400 status
- Clear error message
- No server error

**Actual Result**: _______________

---

## 🧪 3. Frontend Component Tests

### Test 3.1: Run Existing Unit Tests

**Commands**:
```bash
cd src/neurogarden
npm test -- tests/unit/components/Search/
```

**Expected Behavior**:
- Tests run without crashing
- May have failures due to component differences

**Check For**:
- SearchBar.spec.js - Input handling tests
- SearchResults.spec.js - Result display tests
- SearchFilters.spec.js - Filter logic tests

**Pass Criteria**:
- Tests execute
- No runtime errors
- Meaningful test coverage

**Actual Result**: _______________

---

### Test 3.2: Manual Component Verification

**SearchBar Component**:
- [ ] Input accepts text
- [ ] Clear button removes text
- [ ] Enter key triggers search
- [ ] Search button works
- [ ] Loading state shows spinner

**SearchResults Component**:
- [ ] Displays result cards
- [ ] Shows empty state when no results
- [ ] Pagination controls work
- [ ] Result click navigates correctly
- [ ] Hover states work

**SearchFilters Component**:
- [ ] Filter checkboxes work
- [ ] Date range picker functional
- [ ] Tag selection works
- [ ] Clear all filters button works
- [ ] Filter count badge updates

**Actual Result**: _______________

---

## 🔍 4. Integration Test Checklist

### End-to-End Search Flow

**Scenario**: User searches, filters, and reads document

**Steps**:
1. [ ] Navigate to /search
2. [ ] Enter search query "machine learning"
3. [ ] Wait for results to load
4. [ ] Verify 10+ results shown
5. [ ] Apply document type filter (EPUB)
6. [ ] Verify filtered results
7. [ ] Click second result
8. [ ] Verify reader opens with document
9. [ ] Verify search term highlighted in text (if implemented)
10. [ ] Use browser back button
11. [ ] Verify return to search results
12. [ ] Verify search state preserved (query + filters)

**Pass Criteria**:
- All steps complete without errors
- State preserved across navigation
- Highlighting works (if implemented)

**Actual Result**: _______________

---

### Complex Filter Scenario

**Steps**:
1. [ ] Search for "notes"
2. [ ] Apply filters:
   - Document types: TXT, MD
   - Tags: research, articles
   - Date range: Last 30 days
3. [ ] Verify results match ALL filters
4. [ ] Go to page 2
5. [ ] Verify filters persist
6. [ ] Clear one filter (document type)
7. [ ] Verify results update
8. [ ] Clear all filters
9. [ ] Verify returns to unfiltered results

**Pass Criteria**:
- Multiple filters work together
- Filters persist across pagination
- Clear filters works correctly

**Actual Result**: _______________

---

## ⚡ 5. Performance Check

### Test 5.1: Search Response Time

**Tool**: Browser DevTools Network tab

**Procedure**:
1. Open DevTools → Network
2. Perform search
3. Find POST to /api/v1/search/text
4. Check timing

**Targets**:
- **Basic query**: <500ms
- **Complex query with filters**: <1000ms
- **Large result set (100+ items)**: <1500ms

**Record**:
- Query: _______________
- Time: _______________
- Pass/Fail: _______________

---

### Test 5.2: UI Responsiveness

**Metrics**:
- Search input response: Should feel instant (<50ms)
- Results render: <200ms after API response
- Pagination: <100ms page change
- Filter update: <500ms total (API + render)

**Test**:
1. Type in search box → Check input lag
2. Trigger search → Time from click to results
3. Change page → Time from click to new results

**Pass Criteria**:
- UI feels responsive
- No janky scrolling or layout shifts
- Smooth transitions

**Actual Result**: _______________

---

## 🐛 6. Error Handling Tests

### Test 6.1: API Timeout

**Simulate**: Disconnect from internet before search

**Expected**:
- Error message: "Search failed. Please check your connection."
- Retry button appears
- Previous results (if any) remain visible

**Actual Result**: _______________

---

### Test 6.2: Server Error (500)

**Simulate**: API returns 500 error

**Expected**:
- User-friendly error: "Something went wrong. Please try again."
- Error logged to console
- Search box remains functional
- Can retry search

**Actual Result**: _______________

---

### Test 6.3: Invalid Filter Combination

**Test**: Apply filters that return zero results

**Expected**:
- Shows "No results match your filters"
- Suggests removing some filters
- Shows active filter count
- Can clear filters easily

**Actual Result**: _______________

---

## 📱 7. Accessibility Tests

### Test 7.1: Keyboard Navigation

**Procedure**:
1. Tab through search interface
2. Verify focus indicators visible
3. Try keyboard shortcuts:
   - Enter in search box → triggers search
   - Escape in filters → closes filter panel
   - Arrow keys in results → navigate items (if implemented)

**Pass Criteria**:
- All interactive elements focusable
- Focus order logical
- Keyboard shortcuts work

**Actual Result**: _______________

---

### Test 7.2: Screen Reader Compatibility

**Tool**: NVDA (Windows) or VoiceOver (Mac)

**Test**:
1. Enable screen reader
2. Navigate to search page
3. Fill search box
4. Trigger search
5. Navigate results

**Pass Criteria**:
- Search input announced with label
- Results count announced
- Each result has descriptive text
- Filter states announced

**Actual Result**: _______________

---

## ✅ 8. Test Results Summary

### Critical Tests (Must Pass)

| Test | Status | Notes |
|------|--------|-------|
| Basic search | ⬜ Pass / ⬜ Fail | ________________ |
| Pagination | ⬜ Pass / ⬜ Fail | ________________ |
| Document type filter | ⬜ Pass / ⬜ Fail | ________________ |
| Result click navigation | ⬜ Pass / ⬜ Fail | ________________ |
| Empty search handling | ⬜ Pass / ⬜ Fail | ________________ |

### Important Tests

| Test | Status | Notes |
|------|--------|-------|
| API smoke tests | ⬜ Pass / ⬜ Fail | ________________ |
| Performance <500ms | ⬜ Pass / ⬜ Fail | ________________ |
| Mobile responsive | ⬜ Pass / ⬜ Fail | ________________ |
| Error handling | ⬜ Pass / ⬜ Fail | ________________ |

### Enhancement Tests

| Test | Status | Notes |
|------|--------|-------|
| Search history | ⬜ Pass / ⬜ Fail | ________________ |
| Complex filters | ⬜ Pass / ⬜ Fail | ________________ |
| Keyboard navigation | ⬜ Pass / ⬜ Fail | ________________ |
| Screen reader | ⬜ Pass / ⬜ Fail | ________________ |

---

## 🚨 Issues Found

### Critical Issues
_Document any critical issues that prevent core functionality:_

1. _______________________________________________
2. _______________________________________________

### Minor Issues
_Document non-blocking issues:_

1. _______________________________________________
2. _______________________________________________

---

## 📝 Testing Notes

**Environment**:
- OS: _______________
- Browser: _______________
- Node version: _______________
- API running: ⬜ Yes / ⬜ No

**Test Data**:
- Documents in system: _______________
- Document types: _______________
- Tags available: _______________

**Tester**: _______________
**Date**: _______________
**Duration**: _______________

---

## 🎯 Quick Pass/Fail Decision

**✅ PASS if**:
- All 5 critical tests pass
- API responds in <500ms
- No console errors during testing
- Mobile view works correctly
- Can complete end-to-end flow

**❌ FAIL if**:
- Any critical test fails
- API errors or timeouts
- Search results don't match query
- Pagination broken
- Can't open documents from results

**⚠️ CONDITIONAL PASS if**:
- Critical tests pass but enhancements missing
- Minor UI issues that don't affect functionality
- Performance slightly over target (<1000ms)

---

## 📚 Additional Resources

**Related Files**:
- Frontend: `/src/neurogarden/src/views/SearchView.vue`
- Store: `/src/neurogarden/src/stores/search.js`
- Components: `/src/neurogarden/src/components/Search/`
- API Client: `/src/neurogarden/src/services/api.js`
- Backend: `/src/cortex/api/routes/search.js` (if exists)

**Plane Issue**: SYNAP-57
**Priority**: Medium
**Module**: Frontend + Backend

---

## 🔄 Next Steps After Testing

**If Tests Pass**:
1. Mark SYNAP-57 as "Done" in Plane
2. Post success to #synapse-wins Slack
3. Update this document with test results
4. Move to next priority (SYNAP-58: Knowledge graph explorer)

**If Tests Fail**:
1. Document failures in "Issues Found" section
2. Create sub-issues in Plane for each critical failure
3. Post blocker alert to #synapse-alerts Slack
4. Prioritize fixes before moving forward

---

**End of Functional Test Guide**
