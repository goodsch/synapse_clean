# Task #25: Firecrawl Documentation Crawler Integration

## Coordination Agent: Multi-Agent Orchestrator
**Status**: In Progress
**Started**: 2025-10-04
**Priority**: Medium (Tier 2 Source)

## Objective
Port Firecrawl documentation crawler from second-brain-2.0 to Synapse's 15-layer neural processing pipeline with Neo4j knowledge graph integration.

## Reference Files
- **Source**: `/home/chris/dev/projects/claude/second-brain-2.0/src/ingestion/firecrawl.py` (171 lines)
- **Base Pattern**: `/home/chris/dev/projects/claude/synapse/src/cortex/ingestion/base.py` (490 lines)
- **API Pattern**: `/home/chris/dev/projects/claude/synapse/src/cortex/api/routes/karakeep.py` (644 lines)

## Subtask Breakdown

### 25.1: Upgrade Firecrawl Dependency ✅
**Agent**: Backend Developer
**Status**: Ready
**Files**: `src/cortex/requirements.txt`
**Action**: Change `firecrawl-py==0.0.4` to `firecrawl-py>=0.0.5`
**Estimated Time**: 5 minutes

### 25.2: Create Firecrawl Ingester
**Agent**: Backend Developer
**Status**: Ready
**Files**:
- `src/cortex/ingestion/firecrawl/firecrawl_ingester.py` (new)
- `src/cortex/ingestion/firecrawl/__init__.py` (new)
**Pattern**: Follow Reddit ingester structure
**Features**:
- Self-hosted + cloud API support
- Scrape single webpage
- Crawl documentation site
- Hierarchical chunking integration
- Quality scoring
**Estimated Time**: 2 hours

### 25.3: Create API Routes
**Agent**: Backend Developer
**Status**: Ready
**Files**: `src/cortex/api/routes/firecrawl.py` (new)
**Pattern**: Follow Karakeep routes (644 lines)
**Endpoints**:
- `POST /api/v1/ingest/firecrawl/site` - Crawl entire site
- `POST /api/v1/ingest/firecrawl/url` - Single URL
- `GET /api/v1/ingest/firecrawl/status/{id}` - Crawl status
- `GET /api/v1/ingest/firecrawl/health` - Connection health
**Estimated Time**: 1.5 hours

### 25.4: Neo4j Relationship Mapping
**Agent**: System Architect
**Status**: Ready
**Files**:
- `src/cortex/services/firecrawl_knowledge_graph.py` (new)
**Relationships**:
- Documentation pages → `part_of` (hierarchical)
- Site structure → `precedes` (sequential)
- Code examples → `exemplifies` (analogical)
- API references → `implemented_by` (implementation)
**Estimated Time**: 1 hour

### 25.5: Integration Tests
**Agent**: Tester
**Status**: Ready
**Files**:
- `tests/integration/test_firecrawl_ingestion.py` (new)
- `tests/fixtures/firecrawl_test_data.py` (new)
**Coverage**:
- Single URL scraping
- Site crawling with pagination
- Quality scoring validation
- Neo4j relationship creation
- Error handling (rate limits, timeouts)
**Target**: 80%+ coverage
**Estimated Time**: 2 hours

### 25.6: API Documentation
**Agent**: Documentation Engineer
**Status**: Ready
**Files**:
- `docs/ingestion/sources/firecrawl.md` (new)
- `docs/api/ingestion-endpoints.md` (update)
**Sections**:
- Setup guide (self-hosted + cloud)
- API endpoint examples
- Configuration options
- Rate limiting and best practices
**Estimated Time**: 1 hour

## Quality Gates
- [ ] All 6 subtasks completed
- [ ] Tests passing (80%+ coverage)
- [ ] No breaking changes to existing ingestion
- [ ] Documentation complete
- [ ] Performance targets met (<30s for 10-page docs)

## Coordination Notes
- Backend Developer handles 25.1-25.3 sequentially
- System Architect works in parallel on 25.4
- Tester starts 25.5 after 25.2-25.3 complete
- Documentation Engineer works in parallel on 25.6
- All agents use smart hooks for progress updates
