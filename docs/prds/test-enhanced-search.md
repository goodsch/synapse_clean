# PRD: Enhanced Search Functionality

**Project**: Synapse - NeuroGarden
**Author**: Workflow Optimization Team
**Date**: 2025-10-02
**Status**: Phase 1 Test

---

## Overview

Improve the search experience in NeuroGarden by adding fuzzy matching, result highlighting, and intelligent suggestions. This will help users find documents and concepts more easily, even with typos or partial information.

---

## Problem Statement

Current search in NeuroGarden requires exact keyword matching. Users struggle to find:
- Documents when they misremember titles
- Concepts with similar but non-exact terms
- Related content without explicit keywords

**Impact**: Users report 30-40% of searches return no results due to strict matching.

---

## Goals

1. **Improve search recall**: Find relevant results even with typos (up to 10 characters off)
2. **Enhance user experience**: Show why results matched (highlighting)
3. **Speed up discovery**: Suggest completions as user types
4. **Track effectiveness**: Measure search success rate

**Success Metrics**:
- Zero-result searches: 30-40% → <10%
- Average time to find document: 45s → <20s
- Search satisfaction score: 6.5/10 → 8.5/10

---

## Requirements

### 1. Fuzzy Search Algorithm
- Implement fuzzy matching using Fuse.js library
- Configure threshold for similarity (0.3 = 70% match required)
- Search across: document titles, tags, content snippets
- Return results ranked by relevance score

**Acceptance Criteria**:
- Searches with ≤10 character typos return relevant results
- Results ranked by relevance (score 0.0-1.0)
- Search completes in <500ms for 1000+ documents

### 2. Result Highlighting
- Highlight matched terms in search results
- Show context (50 characters before/after match)
- Support multi-word matches
- Use yellow background for highlights

**Acceptance Criteria**:
- All matched terms visually highlighted
- Context window shows match relevance
- Highlights work for fuzzy matches

### 3. Search Suggestions
- Show top 5 suggestions as user types
- Update suggestions after 300ms debounce
- Include: recent searches, popular terms, autocomplete
- Keyboard navigation (up/down arrows, enter to select)

**Acceptance Criteria**:
- Suggestions appear within 300ms
- Keyboard navigation functional
- Recent searches persist in localStorage

### 4. Search Analytics
- Log: query text, result count, selected result, timestamp
- Track zero-result searches for improvement
- Calculate search success rate (clicked result / total searches)
- Admin dashboard showing top queries and success rate

**Acceptance Criteria**:
- All searches logged to PostgreSQL
- Analytics API endpoint `/api/analytics/search`
- Dashboard shows last 30 days of data

---

## Technical Design

### Frontend (NeuroGarden)
```
src/neurogarden/src/
├── components/
│   ├── SearchBar.vue (existing - update with fuzzy search)
│   └── SearchResults.vue (existing - add highlighting)
├── services/
│   └── search-service.js (new - Fuse.js integration)
└── stores/
    └── search-store.js (new - Pinia store for search state)
```

**Dependencies**:
- `fuse.js` (fuzzy search)
- `mark.js` (highlighting)

### Backend (Cortex API)
```
src/cortex/
├── routes/
│   └── search.py (existing - enhance with fuzzy logic)
├── services/
│   └── search_service.py (update with new features)
└── models/
    └── search_log.py (new - analytics logging)
```

**Database**:
```sql
CREATE TABLE search_logs (
  id UUID PRIMARY KEY,
  query TEXT NOT NULL,
  result_count INT,
  selected_result_id UUID,
  user_id UUID,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Implementation Plan

### Phase 1: Fuzzy Search (Week 1)
1. Install Fuse.js in NeuroGarden
2. Create search service wrapper
3. Update SearchBar component
4. Add unit tests

### Phase 2: Highlighting (Week 1-2)
1. Install mark.js
2. Update SearchResults component
3. Add highlight styling
4. Test multi-word matches

### Phase 3: Suggestions (Week 2)
1. Implement suggestion logic
2. Add debounce handling
3. Wire up keyboard navigation
4. Store recent searches in localStorage

### Phase 4: Analytics (Week 2-3)
1. Create search_logs table
2. Add logging to search endpoint
3. Build analytics API
4. Create admin dashboard

---

## Testing Strategy

### Unit Tests
- Fuse.js configuration (threshold, keys)
- Highlighting logic (edge cases)
- Suggestion generation
- Analytics logging

### Integration Tests
- Full search flow (query → results → selection)
- Analytics data pipeline
- Cross-browser highlighting

### E2E Tests (Playwright)
- User searches with typos, sees results
- User sees highlighted terms
- User selects suggestion
- Admin views analytics

---

## Rollout Plan

1. **Development**: 2-3 weeks
2. **Beta Testing**: 1 week (10 internal users)
3. **Soft Launch**: Enable for 25% of users
4. **Full Launch**: Enable for all users if metrics positive

**Rollback**: Feature flag `ENABLE_FUZZY_SEARCH` can disable instantly

---

## Dependencies & Risks

### Dependencies
- Fuse.js library (stable, well-maintained)
- mark.js library (stable)
- PostgreSQL (already in use)

### Risks
| Risk | Mitigation |
|------|------------|
| Performance degradation with large datasets | Index fuzzy search, benchmark with 10K+ docs |
| Highlighting breaks on special characters | Escape HTML, add regex tests |
| Analytics storage grows too large | Retention policy (30 days), table partitioning |

---

## Open Questions

1. Should we include PDF content in fuzzy search? (Could be slow)
2. What's the max query length? (Prevent abuse)
3. Do we need search result pagination?
4. Should admins be able to see user-specific search patterns? (Privacy)

---

## Appendix

### Similar Systems
- GitHub search (fuzzy matching on repo names)
- Notion search (highlights in real-time)
- Slack search (suggestions + recent)

### Performance Targets
- Search latency: p50 <200ms, p95 <500ms, p99 <1s
- Suggestions latency: <300ms
- Zero downtime during deployment
