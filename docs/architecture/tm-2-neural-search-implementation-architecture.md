# TM-2 SearchBar.vue Neural Pipeline Integration - Implementation Architecture

**Task Master ID**: TM-2
**Epic**: SYNAP-122 - Hybrid Search Architecture
**Complexity**: Medium (26 subtasks, 4-6 hours estimated)
**Status**: Ready for implementation
**Architect**: system-architect (Claude Code)
**Date**: 2025-10-04

---

## Executive Summary

This architecture defines a **Medium Complexity** implementation strategy using the **agent-organizer pattern** with 6 specialized agents working in 5 coordinated phases to integrate SearchBar.vue with Synapse's 15-layer neural processing pipeline.

**Core Integration Points:**
- **Layer 4**: PostgreSQL full-text search (existing fuzzy_search_service.py)
- **Layer 5**: Qdrant semantic vectors (existing implementation)
- **Layers 11-13**: Neo4j knowledge graph with 11 relationship types
- **Frontend**: Fuse.js client-side instant search + debounced server integration
- **Caching**: Redis 5-minute TTL for performance

**Success Criteria:**
- Performance: <50ms client, <500ms server, 60 FPS UI
- Quality: >85% test coverage, WCAG 2.1 AA accessibility
- Functionality: 5 loading states, keyboard nav, match highlighting

---

## Agent Team Composition (6 Agents)

### Coordination Layer (1 agent)

**Agent 1: `agent-organizer`**
- **Role**: Tactical coordination and task distribution
- **Responsibilities**:
  - Distribute subtasks to specialists based on dependencies
  - Monitor progress across all 26 subtasks
  - Load balance workload across team
  - Resolve blockers and dependency conflicts
  - Call smart hooks for progress tracking
- **Tools**: Task Master MCP, smart hooks, TodoWrite
- **Duration**: Full session (parallel with all phases)

---

### Specialist Team (5 agents)

**Agent 2: `frontend-developer`** (Frontend focus)
- **Primary Tasks**: Subtasks 2-3, 7-10, 13-15 (12 subtasks)
- **Key Deliverables**:
  - Import SearchService, implement Fuse.js instant search
  - Debounced server search (300ms), result merging with deduplication
  - 5 loading states (idle/typing/searching/complete/error)
  - Match highlighting with `highlightMatches()`
  - Keyboard navigation (arrows, enter, escape)
  - ARIA labels and WCAG 2.1 AA accessibility
- **Tools**: Read/Edit (SearchBar.vue), search-service.js, TodoWrite
- **Coordination**: Depends on Agent 3 for backend API availability

**Agent 3: `backend-developer`** (Backend API focus)
- **Primary Tasks**: Subtasks 4-6, 11-12 (5 subtasks)
- **Key Deliverables**:
  - Create `/api/v1/search` endpoint with neural ranking
  - Integrate Layers 5, 11, 15 (Qdrant, Neo4j, Consolidation)
  - Neural ranking formula: `0.4*semantic + 0.3*pathway + 0.2*recency + 0.1*activation`
  - Parallel queries with `asyncio.gather` (Qdrant + Neo4j)
  - Redis caching (5-minute TTL)
- **Tools**: Read/Edit (fuzzy_search_service.py, search.py), TodoWrite
- **Coordination**: Enables Agent 2's debounced search integration

**Agent 4: `tester`** (Quality Assurance focus)
- **Primary Tasks**: Subtasks 16-19 (4 subtasks)
- **Key Deliverables**:
  - Unit tests for SearchBar.vue (30 tests: component, Fuse.js, loading states)
  - Integration tests for `/api/v1/search` (20 tests: layers, ranking, caching)
  - E2E tests with Playwright (15 tests: user workflow, accessibility)
  - Performance tests (<50ms client, <500ms server, 60 FPS UI)
- **Tools**: Jest, Bash (Playwright), TodoWrite
- **Coordination**: Depends on Agents 2 & 3 for implementation completion

**Agent 5: `performance-monitor`** (Performance optimization focus)
- **Primary Tasks**: Subtasks 20-22 (3 subtasks)
- **Key Deliverables**:
  - Add `performance.mark/measure` in SearchBar.vue
  - Profile with Chrome DevTools, identify bottlenecks
  - Optimize rendering (virtual scrolling if >100 results)
- **Tools**: Chrome DevTools, performance API, TodoWrite
- **Coordination**: Works with Agent 2 for frontend performance optimization

**Agent 6: `documentation-engineer`** (Documentation focus)
- **Primary Tasks**: Subtasks 23-25 (3 subtasks)
- **Key Deliverables**:
  - User guide: How to use SearchBar with neural ranking (1000 words)
  - Developer guide: Hybrid search architecture + integration (1500 words)
  - API reference: SearchService + `/api/v1/search` endpoint (800 words)
- **Tools**: Write (docs/), TodoWrite
- **Coordination**: Depends on Agents 2-4 for implementation details

---

## Implementation Phases (Dependency-Driven)

### Phase 1: Foundation (Parallel execution: Agents 2 & 3)
**Duration**: ~2 hours
**Subtasks**: 2-6 (5 tasks)
**Dependencies**: None (can start immediately)

**Frontend (Agent 2)**:
- Subtask 2: Import SearchService from search-service.js
- Subtask 3: Implement client-side Fuse.js instant search (<50ms target)

**Backend (Agent 3)**:
- Subtask 4: Create `/api/v1/search` endpoint with neural ranking
- Subtask 5: Integrate Layers 5, 11, 15
- Subtask 6: Implement neural ranking formula

**Agent Organizer Actions**:
```bash
# Start phase 1
.claude/hooks/smart-notify.sh work-started 'TM-2-PHASE-1' 'Foundation: Frontend Fuse.js + Backend API'

# Monitor progress (called by agents)
.claude/hooks/smart-notify.sh progress 'TM-2-PHASE-1' 2 5 'Frontend: Fuse.js implemented'
.claude/hooks/smart-notify.sh progress 'TM-2-PHASE-1' 5 5 'Backend: Neural ranking complete'

# Complete phase
.claude/hooks/smart-notify.sh completed 'TM-2-PHASE-1' 'Foundation' 'Fuse.js + Neural API ready'
```

---

### Phase 2: Integration (Sequential: Agent 2 depends on Agent 3)
**Duration**: ~1 hour
**Subtasks**: 7-10 (4 tasks)
**Dependencies**: Phase 1 completion (subtasks 3, 4)

**Frontend (Agent 2)**:
- Subtask 7: Add debounced server search (300ms delay)
- Subtask 8: Merge client + server results with deduplication
- Subtask 9: Implement 5 loading states (idle/typing/searching/complete/error)
- Subtask 10: Add error handling with client-only fallback

**Agent Organizer Actions**:
```bash
.claude/hooks/smart-notify.sh work-started 'TM-2-PHASE-2' 'Integration: Hybrid search + loading states'
.claude/hooks/smart-notify.sh completed 'TM-2-PHASE-2' 'Integration' 'Hybrid search operational'
```

---

### Phase 3: Enhancement (Parallel: Agents 2, 3, 5)
**Duration**: ~1 hour
**Subtasks**: 11-15, 20 (6 tasks)
**Dependencies**: Phase 2 completion

**Backend (Agent 3)**:
- Subtask 11: Optimize with parallel queries (`asyncio.gather`)
- Subtask 12: Add Redis caching (5-minute TTL)

**Frontend (Agent 2)**:
- Subtask 13: Implement match highlighting with `highlightMatches()`
- Subtask 14: Add keyboard navigation (arrow keys, enter, escape)
- Subtask 15: Add ARIA labels and screen reader support (WCAG 2.1 AA)

**Performance (Agent 5)**:
- Subtask 20: Add `performance.mark/measure` in SearchBar.vue

**Agent Organizer Actions**:
```bash
.claude/hooks/smart-notify.sh work-started 'TM-2-PHASE-3' 'Enhancement: UX + Performance'
.claude/hooks/smart-notify.sh completed 'TM-2-PHASE-3' 'Enhancement' 'UX features + performance tracking ready'
```

---

### Phase 4: Testing & Performance (Parallel: Agents 4, 5)
**Duration**: ~1.5 hours
**Subtasks**: 16-19, 21-22 (6 tasks)
**Dependencies**: Phase 3 completion

**Testing (Agent 4)**:
- Subtask 16: Unit tests for SearchBar.vue (30 tests)
- Subtask 17: Integration tests for `/api/v1/search` (20 tests)
- Subtask 18: E2E tests for user search workflow (15 Playwright tests)
- Subtask 19: Performance tests (<50ms client, <500ms server, 60 FPS UI)

**Performance (Agent 5)**:
- Subtask 21: Profile with Chrome DevTools, identify bottlenecks
- Subtask 22: Optimize rendering (virtual scrolling if >100 results)

**Agent Organizer Actions**:
```bash
.claude/hooks/smart-notify.sh work-started 'TM-2-PHASE-4' 'Testing & Performance Optimization'
.claude/hooks/smart-notify.sh completed 'TM-2-PHASE-4' 'Testing & Performance' 'All tests passing, performance targets met'
```

---

### Phase 5: Documentation & Completion (Sequential: Agent 6)
**Duration**: ~30 minutes
**Subtasks**: 23-25 (3 tasks)
**Dependencies**: Phase 4 completion

**Documentation (Agent 6)**:
- Subtask 23: User guide (1000 words)
- Subtask 24: Developer guide (1500 words)
- Subtask 25: API reference (800 words)

**Agent Organizer Actions**:
```bash
.claude/hooks/smart-notify.sh work-started 'TM-2-PHASE-5' 'Documentation'
.claude/hooks/smart-notify.sh completed 'TM-2-PHASE-5' 'Documentation' 'All docs complete'
.claude/hooks/smart-notify.sh completed 'TM-2' 'SearchBar Neural Integration' 'All 26 subtasks complete, targets met'
```

---

## Communication Protocol (Smart Hooks - Zero Token)

### Work Started Notification
```bash
# At session start (Agent Organizer)
.claude/hooks/smart-notify.sh work-started 'TM-2' 'SearchBar.vue Neural Pipeline Integration'
```

### Progress Tracking (Auto Rate-Limited)
```bash
# By each agent after completing subtask
.claude/hooks/smart-notify.sh progress 'TM-2' CURRENT TOTAL 'Subtask N complete'

# Example from Frontend Developer
.claude/hooks/smart-notify.sh progress 'TM-2' 3 26 'Fuse.js instant search implemented'
```

### Blocker Alerts (Always Sent)
```bash
# If agent encounters blocker
.claude/hooks/smart-notify.sh blocker 'TM-2' 'Subtask Title' 'Blocker description'
```

### Completion Notification
```bash
# Final completion (Agent Organizer)
.claude/hooks/smart-notify.sh completed 'TM-2' 'SearchBar Neural Integration' 'All 26 subtasks complete'
```

---

## Success Criteria Validation

### Performance Criteria
| Metric | Target | Validation Method |
|--------|--------|-------------------|
| Client search | <50ms | Performance API, Jest tests |
| Server search | <500ms | API response time logging |
| UI responsiveness | 60 FPS | Chrome DevTools FPS meter |
| Cache hit rate | >70% | Redis metrics, integration tests |

### Quality Criteria
| Metric | Target | Validation Method |
|--------|--------|-------------------|
| Test coverage | >85% | Jest coverage report |
| Accessibility | WCAG 2.1 AA | Playwright accessibility tests |
| Error handling | Client fallback | Integration tests |
| Documentation | Complete | All 3 docs written |

### Functionality Criteria
| Feature | Requirement | Validation Method |
|---------|-------------|-------------------|
| Instant results | Fuse.js working | Unit tests |
| Enhanced results | Neural ranking | Integration tests |
| Loading states | All 5 states | Component tests |
| Keyboard nav | Full support | E2E tests |

---

## File Changes Summary

### Frontend Files
- `src/neurogarden/src/components/Search/SearchBar.vue` (major edits)
- `src/neurogarden/src/services/search-service.js` (already exists, no changes)
- `src/neurogarden/src/stores/search.js` (minor updates for new metadata)

### Backend Files
- `src/cortex/services/fuzzy_search_service.py` (minor updates to ranking formula)
- `src/cortex/api/routes/search.py` (add `/api/v1/search` endpoint)

### Test Files (New)
- `tests/unit/components/Search/SearchBar.test.js` (30 tests)
- `tests/integration/searchbar-hybrid-search.test.js` (20 tests)
- `tests/e2e/searchbar-user-workflow.test.js` (15 tests)
- `tests/performance/searchbar-performance.test.js` (4 tests)

### Documentation Files (New)
- `docs/user-guide-searchbar-neural.md` (1000 words)
- `docs/developer-guide-hybrid-search.md` (1500 words)
- `docs/api-reference-search.md` (800 words)

---

## Estimated Timeline

| Phase | Duration | Subtasks | Agents |
|-------|----------|----------|--------|
| Phase 1: Foundation | 2 hours | 2-6 (5) | Frontend, Backend |
| Phase 2: Integration | 1 hour | 7-10 (4) | Frontend |
| Phase 3: Enhancement | 1 hour | 11-15, 20 (6) | Frontend, Backend, Performance |
| Phase 4: Testing | 1.5 hours | 16-19, 21-22 (6) | Tester, Performance |
| Phase 5: Documentation | 30 minutes | 23-25 (3) | Documentation |
| **Total** | **6 hours** | **26 subtasks** | **6 agents** |

**Buffer**: +1 hour for blockers, code review, refinement = **7 hours total**

---

## Next Steps (Ready to Execute)

1. **Agent Organizer** spawns with TodoWrite (26 subtasks)
2. **Agent Organizer** calls smart hooks for work started
3. **Agent Organizer** spawns Phase 1 agents (Frontend, Backend)
4. Agents execute subtasks using Read/Edit tools
5. Agents call smart hooks for progress tracking
6. **Agent Organizer** monitors dependencies, spawns subsequent phases
7. Final validation and completion notification

**Command to start**:
```bash
# In Claude Code session
# Read this architecture file first, then spawn agent-organizer
```

---

## Architecture Sign-Off

**Architect**: system-architect (Claude Code)
**Date**: 2025-10-04
**Task Master ID**: TM-2
**Epic**: SYNAP-122
**Status**: Ready for implementation
**Estimated Completion**: 6-7 hours (Medium Complexity)

This architecture follows Synapse project standards:
- ✅ Agent-organizer pattern for Medium Complexity
- ✅ Smart hooks for zero-token communication
- ✅ Read/Edit tools for code modifications
- ✅ Task Master for task tracking
- ✅ Batched operations in single messages
- ✅ Comprehensive testing (85%+ coverage)
- ✅ WCAG 2.1 AA accessibility compliance
- ✅ Performance targets (<50ms client, <500ms server)
